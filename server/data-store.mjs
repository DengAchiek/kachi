import { mkdir as fsMkdir, readFile as fsReadFile, writeFile as fsWriteFile, appendFile as fsAppendFile, rename as fsRename, stat as fsStat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const configuredOrigin = process.env.KACHI_STORAGE_ORIGIN || '';
const storageToken = process.env.KACHI_INTERNAL_STORAGE_TOKEN || '';
if (Boolean(configuredOrigin) !== Boolean(storageToken)) {
  throw new Error('Configure both KACHI_STORAGE_ORIGIN and KACHI_INTERNAL_STORAGE_TOKEN to enable persistent Cloudflare storage.');
}

let storageOrigin = configuredOrigin;
export const usesRemoteDataStore = Boolean(storageOrigin && storageToken);

function relativeDataPath(filepath) {
  const resolved = path.resolve(filepath);
  const dataDir = path.resolve(process.env.KACHI_DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data'));
  const relative = path.relative(dataDir, resolved).split(path.sep).join('/');
  if (!relative || relative.startsWith('../') || relative === '..' || path.isAbsolute(relative)) {
    throw Object.assign(new Error('Invalid data path.'), { code: 'EINVAL' });
  }
  return relative;
}

export function setStorageOrigin(origin) {
  if (!usesRemoteDataStore || typeof origin !== 'string') return;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === 'https:' && parsed.origin === origin) storageOrigin = parsed.origin;
  } catch { /* Keep the configured fallback origin. */ }
}

async function requestRemote(filepath, operation, { method, body, exclusive = false } = {}) {
  if (!storageOrigin) throw new Error('Persistent Cloudflare storage has no request origin.');
  const url = new URL('/_internal/storage', storageOrigin);
  url.searchParams.set('path', relativeDataPath(filepath));
  url.searchParams.set('op', operation);
  const headers = { Authorization: `Bearer ${storageToken}` };
  if (exclusive) headers['X-Kachi-Exclusive'] = '1';
  if (body !== undefined) headers['Content-Type'] = 'application/octet-stream';
  const response = await fetch(url, { method, headers, body });
  if (!response.ok) {
    const error = new Error(response.status === 404 ? 'Data file not found.' : `Persistent storage request failed (${response.status}).`);
    if (response.status === 404) error.code = 'ENOENT';
    if (response.status === 409) error.code = 'EEXIST';
    throw error;
  }
  return response;
}

export function ensureDataDir(directory) {
  if (usesRemoteDataStore) return Promise.resolve();
  return fsMkdir(directory, { recursive: true });
}

export async function readDataFile(filepath, encoding) {
  const content = usesRemoteDataStore
    ? Buffer.from(await (await requestRemote(filepath, 'read', { method: 'GET' })).arrayBuffer())
    : await fsReadFile(filepath);
  return encoding ? content.toString(encoding) : content;
}

export async function writeDataFile(filepath, content, options = {}) {
  if (usesRemoteDataStore) {
    const body = Buffer.isBuffer(content) || content instanceof Uint8Array ? content : Buffer.from(String(content));
    await requestRemote(filepath, 'write', { method: 'PUT', body, exclusive: options.flag === 'wx' });
    return;
  }
  return fsWriteFile(filepath, content, options);
}

export async function appendDataFile(filepath, content) {
  if (usesRemoteDataStore) {
    const body = Buffer.isBuffer(content) || content instanceof Uint8Array ? content : Buffer.from(String(content));
    await requestRemote(filepath, 'append', { method: 'POST', body });
    return;
  }
  return fsAppendFile(filepath, content);
}

export async function renameDataFile(from, to) {
  if (usesRemoteDataStore) {
    await requestRemote(from, 'rename', {
      method: 'POST',
      body: Buffer.from(JSON.stringify({ to: relativeDataPath(to) })),
    });
    return;
  }
  return fsRename(from, to);
}

export async function statDataFile(filepath) {
  if (!usesRemoteDataStore) return fsStat(filepath);
  const response = await requestRemote(filepath, 'stat', { method: 'GET' });
  const result = await response.json();
  return { size: result.size, isFile: () => result.isFile === true };
}
