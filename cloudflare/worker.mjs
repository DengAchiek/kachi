import { DurableObject } from 'cloudflare:workers';

const CONTAINER_PORT = 4173;
const INACTIVITY_TIMEOUT_MS = 2 * 60 * 60 * 1000;
const STORAGE_CHUNK_BYTES = 512 * 1024;
const MAX_STORAGE_FILE_BYTES = 52 * 1024 * 1024;

function validStoragePath(value) {
  return typeof value === 'string' && value.length <= 240 && (
    /^[a-z0-9-]+\.(?:json|jsonl)(?:\.[a-f0-9-]+\.tmp)?$/i.test(value) ||
    /^uploads\/[a-z0-9-]+\.(?:jpg|jpeg|png|webp|mp4|webm)$/i.test(value)
  );
}

function toBytes(value) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return new Uint8Array(value ?? []);
}

function joinBytes(left, right) {
  const result = new Uint8Array(left.byteLength + right.byteLength);
  result.set(left, 0);
  result.set(right, left.byteLength);
  return result;
}

function requiredStorageIsConfigured(env) {
  return Boolean(env.KACHI_INTERNAL_STORAGE_TOKEN && env.ADMIN_USERNAME && env.ADMIN_PASSWORD);
}

export class KachiStoreContainer extends DurableObject {
  starting;

  constructor(ctx, env) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS kachi_file_chunks (
        path TEXT NOT NULL,
        revision TEXT NOT NULL,
        chunk_index INTEGER NOT NULL,
        data BLOB NOT NULL,
        PRIMARY KEY (path, revision, chunk_index)
      )
    `);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS kachi_file_heads (
        path TEXT PRIMARY KEY,
        revision TEXT NOT NULL,
        size INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
    if (ctx.container.running) {
      void ctx.blockConcurrencyWhile(() => ctx.container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS));
    }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/_internal/storage') return this.handleStorageRequest(request, url);
    if (!requiredStorageIsConfigured(this.env)) {
      return Response.json({ error: 'Cloudflare storage and admin secrets are not configured.' }, { status: 503 });
    }

    this.starting ??= this.startAndWaitForPort(url.origin).finally(() => {
      this.starting = undefined;
    });
    await this.starting;

    const originalHost = url.host;
    url.protocol = 'http:';
    url.host = 'container';
    const forwarded = new Request(url, request);
    forwarded.headers.delete('host');
    forwarded.headers.set('x-forwarded-host', originalHost);
    return this.ctx.container.getTcpPort(CONTAINER_PORT).fetch(forwarded);
  }

  fileHead(filePath) {
    return this.ctx.storage.sql.exec(
      'SELECT revision, size FROM kachi_file_heads WHERE path = ?',
      filePath,
    ).toArray()[0];
  }

  readFileBytes(filePath, revision, size) {
    const result = new Uint8Array(size);
    const chunkCount = Math.ceil(size / STORAGE_CHUNK_BYTES);
    for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex++) {
      const row = this.ctx.storage.sql.exec(
        'SELECT data FROM kachi_file_chunks WHERE path = ? AND revision = ? AND chunk_index = ?',
        filePath,
        revision,
        chunkIndex,
      ).toArray()[0];
      if (!row) throw new Error('Persistent storage is missing a file chunk.');
      result.set(toBytes(row.data), chunkIndex * STORAGE_CHUNK_BYTES);
    }
    return result;
  }

  saveFileBytes(filePath, bytes, exclusive = false) {
    const oldHead = this.fileHead(filePath);
    if (exclusive && oldHead) return false;
    const revision = crypto.randomUUID();
    try {
      for (let offset = 0, chunkIndex = 0; offset < bytes.byteLength; offset += STORAGE_CHUNK_BYTES, chunkIndex++) {
        this.ctx.storage.sql.exec(
          'INSERT INTO kachi_file_chunks (path, revision, chunk_index, data) VALUES (?, ?, ?, ?)',
          filePath,
          revision,
          chunkIndex,
          bytes.slice(offset, Math.min(offset + STORAGE_CHUNK_BYTES, bytes.byteLength)),
        );
      }
      this.ctx.storage.transactionSync(() => {
        const current = this.fileHead(filePath);
        if (exclusive && current) throw new Error('File already exists.');
        this.ctx.storage.sql.exec(
          `INSERT INTO kachi_file_heads (path, revision, size, updated_at) VALUES (?, ?, ?, ?)
           ON CONFLICT(path) DO UPDATE SET revision = excluded.revision, size = excluded.size, updated_at = excluded.updated_at`,
          filePath,
          revision,
          bytes.byteLength,
          Date.now(),
        );
        if (current) {
          this.ctx.storage.sql.exec(
            'DELETE FROM kachi_file_chunks WHERE path = ? AND revision = ?',
            filePath,
            current.revision,
          );
        }
      });
      return true;
    } catch (error) {
      this.ctx.storage.sql.exec(
        'DELETE FROM kachi_file_chunks WHERE path = ? AND revision = ?',
        filePath,
        revision,
      );
      if (exclusive && this.fileHead(filePath)) return false;
      throw error;
    }
  }

  appendFileBytes(filePath, addition) {
    const head = this.fileHead(filePath);
    const currentSize = Number(head?.size || 0);
    if (currentSize + addition.byteLength > MAX_STORAGE_FILE_BYTES) return false;
    const revision = head?.revision || crypto.randomUUID();
    this.ctx.storage.transactionSync(() => {
      let offset = 0;
      let chunkIndex = Math.floor(currentSize / STORAGE_CHUNK_BYTES);
      const tailSize = currentSize % STORAGE_CHUNK_BYTES;
      if (tailSize && addition.byteLength) {
        const index = chunkIndex;
        const row = this.ctx.storage.sql.exec(
          'SELECT data FROM kachi_file_chunks WHERE path = ? AND revision = ? AND chunk_index = ?',
          filePath,
          revision,
          index,
        ).toArray()[0];
        if (!row) throw new Error('Persistent storage is missing the final file chunk.');
        const tail = toBytes(row.data);
        const take = Math.min(STORAGE_CHUNK_BYTES - tailSize, addition.byteLength);
        const grown = joinBytes(tail, addition.slice(0, take));
        this.ctx.storage.sql.exec(
          'UPDATE kachi_file_chunks SET data = ? WHERE path = ? AND revision = ? AND chunk_index = ?',
          grown,
          filePath,
          revision,
          index,
        );
        offset = take;
        chunkIndex++;
      }
      while (offset < addition.byteLength) {
        const chunk = addition.slice(offset, Math.min(offset + STORAGE_CHUNK_BYTES, addition.byteLength));
        this.ctx.storage.sql.exec(
          'INSERT INTO kachi_file_chunks (path, revision, chunk_index, data) VALUES (?, ?, ?, ?)',
          filePath,
          revision,
          chunkIndex,
          chunk,
        );
        offset += chunk.byteLength;
        chunkIndex++;
      }
      if (head) {
        this.ctx.storage.sql.exec(
          'UPDATE kachi_file_heads SET size = ?, updated_at = ? WHERE path = ?',
          currentSize + addition.byteLength,
          Date.now(),
          filePath,
        );
      } else {
        this.ctx.storage.sql.exec(
          'INSERT INTO kachi_file_heads (path, revision, size, updated_at) VALUES (?, ?, ?, ?)',
          filePath,
          revision,
          addition.byteLength,
          Date.now(),
        );
      }
    });
    return true;
  }

  async handleStorageRequest(request, url) {
    const token = request.headers.get('authorization');
    if (!this.env.KACHI_INTERNAL_STORAGE_TOKEN || token !== `Bearer ${this.env.KACHI_INTERNAL_STORAGE_TOKEN}`) {
      return new Response(null, { status: 404 });
    }
    const filePath = url.searchParams.get('path') || '';
    if (!validStoragePath(filePath)) return Response.json({ error: 'Invalid storage path.' }, { status: 400 });
    const operation = url.searchParams.get('op');

    if (operation === 'stat' && request.method === 'GET') {
      const head = this.fileHead(filePath);
      if (!head) return new Response(null, { status: 404 });
      return Response.json({ size: Number(head.size), isFile: true });
    }
    if (operation === 'read' && request.method === 'GET') {
      const head = this.fileHead(filePath);
      if (!head) return new Response(null, { status: 404 });
      return new Response(this.readFileBytes(filePath, head.revision, Number(head.size)), {
        headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' },
      });
    }
    if (operation === 'write' && request.method === 'PUT') {
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (bytes.byteLength > MAX_STORAGE_FILE_BYTES) return new Response(null, { status: 413 });
      const saved = this.saveFileBytes(filePath, bytes, request.headers.get('x-kachi-exclusive') === '1');
      return saved ? new Response(null, { status: 204 }) : new Response(null, { status: 409 });
    }
    if (operation === 'append' && request.method === 'POST') {
      const addition = new Uint8Array(await request.arrayBuffer());
      if (!this.appendFileBytes(filePath, addition)) return new Response(null, { status: 413 });
      return new Response(null, { status: 204 });
    }
    if (operation === 'rename' && request.method === 'POST') {
      const body = await request.json().catch(() => ({}));
      const destination = body?.to;
      if (!validStoragePath(destination)) return Response.json({ error: 'Invalid destination path.' }, { status: 400 });
      if (!this.fileHead(filePath)) return new Response(null, { status: 404 });
      this.ctx.storage.transactionSync(() => {
        const destinationHead = this.fileHead(destination);
        if (destinationHead) {
          this.ctx.storage.sql.exec('DELETE FROM kachi_file_chunks WHERE path = ?', destination);
          this.ctx.storage.sql.exec('DELETE FROM kachi_file_heads WHERE path = ?', destination);
        }
        this.ctx.storage.sql.exec('UPDATE kachi_file_heads SET path = ?, updated_at = ? WHERE path = ?', destination, Date.now(), filePath);
        this.ctx.storage.sql.exec('UPDATE kachi_file_chunks SET path = ? WHERE path = ?', destination, filePath);
      });
      return new Response(null, { status: 204 });
    }
    return new Response(null, { status: 405 });
  }

  async startAndWaitForPort(storageOrigin) {
    const container = this.ctx.container;
    if (!container.running) {
      container.start({
        image: container.images.base,
        instance: 'basic',
        enableInternet: true,
        env: {
          NODE_ENV: 'production',
          TRUST_PROXY: 'cloudflare',
          HOST: '0.0.0.0',
          API_PORT: String(CONTAINER_PORT),
          KACHI_DATA_DIR: '/app/data',
          KACHI_STORAGE_ORIGIN: storageOrigin,
          KACHI_INTERNAL_STORAGE_TOKEN: this.env.KACHI_INTERNAL_STORAGE_TOKEN,
          ADMIN_USERNAME: this.env.ADMIN_USERNAME,
          ADMIN_PASSWORD: this.env.ADMIN_PASSWORD,
          PAYPAL_MODE: this.env.PAYPAL_MODE || 'sandbox',
          PAYPAL_CLIENT_ID: this.env.PAYPAL_CLIENT_ID || '',
          PAYPAL_CLIENT_SECRET: this.env.PAYPAL_CLIENT_SECRET || '',
          PAYPAL_WEBHOOK_ID: this.env.PAYPAL_WEBHOOK_ID || '',
          PUBLIC_SITE_URL: this.env.PUBLIC_SITE_URL || '',
          VITE_CURRENCY: this.env.VITE_CURRENCY || 'USD',
          VITE_CONTACT_EMAIL: this.env.VITE_CONTACT_EMAIL || 'support@example.com',
          VITE_ANNOUNCEMENT: this.env.VITE_ANNOUNCEMENT || '',
        },
      });
    }
    await container.setInactivityTimeout(INACTIVITY_TIMEOUT_MS);

    const port = container.getTcpPort(CONTAINER_PORT);
    let lastError;
    for (let attempt = 0; attempt < 60; attempt++) {
      try {
        const response = await port.fetch('http://container/api/checkout/config', {
          signal: AbortSignal.timeout(1000),
        });
        await response.body?.cancel();
        if (response.ok) return;
        throw new Error(`Backend readiness check returned ${response.status}`);
      } catch (error) {
        lastError = error;
        await scheduler.wait(500);
      }
    }
    throw new Error('KACHI backend container did not become ready.', { cause: lastError });
  }
}

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    const isBackendRequest =
      pathname === '/api' || pathname.startsWith('/api/') ||
      pathname === '/uploads' || pathname.startsWith('/uploads/');
    if (isBackendRequest || pathname === '/_internal/storage') return env.KACHI_STORE.getByName('production-store').fetch(request);
    return env.ASSETS.fetch(request);
  },
};
