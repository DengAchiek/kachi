import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { createReadStream, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { stat as fsStat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { appendDataFile, ensureDataDir, readDataFile, renameDataFile, setStorageOrigin, statDataFile, usesRemoteDataStore, writeDataFile } from './data-store.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function loadEnv() {
  try {
    const content = readFileSync(path.join(ROOT, '.env'), 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match || match[1] in process.env) continue;
      const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
      process.env[match[1]] = value;
    }
  } catch { /* .env is optional */ }
}
loadEnv();

const DATA_DIR = path.resolve(process.env.KACHI_DATA_DIR || path.join(ROOT, 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const CATALOG_FILE = path.join(DATA_DIR, 'catalog-overrides.json');
const CATALOG_CONTENT_FILE = path.join(DATA_DIR, 'catalog-content.json');
const ACTIVITY_FILE = path.join(DATA_DIR, 'activity.jsonl');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const PASSWORD_RESETS_FILE = path.join(DATA_DIR, 'password-resets.json');
const ADMIN_INVITES_FILE = path.join(DATA_DIR, 'admin-invites.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'store-settings.json');
const PROMOTIONS_FILE = path.join(DATA_DIR, 'promotions.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit.jsonl');
const REVIEWS_FILE = path.join(DATA_DIR, 'reviews.json');
const DIST_DIR = path.join(ROOT, 'dist');
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const MAX_JSON_BYTES = 256 * 1024;
const MAX_ACTIVITY_ROWS = 30000;
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const SESSION_MS = 8 * 60 * 60 * 1000;
const PASSWORD_RESET_MS = 30 * 60 * 1000;
const ADMIN_INVITE_MS = 24 * 60 * 60 * 1000;
const sessions = new Map();
const rateLimits = new Map();
const scrypt = promisify(scryptCallback);
let accountWriteQueue = Promise.resolve();
let passwordResetWriteQueue = Promise.resolve();
let adminInviteWriteQueue = Promise.resolve();
let orderWriteQueue = Promise.resolve();
let reviewWriteQueue = Promise.resolve();
let catalogContentWriteQueue = Promise.resolve();
let paypalTokenCache = null;
const STAFF_ROLES = new Set(['admin', 'editor', 'analyst', 'fulfillment']);
const PAYPAL_CHECKOUT_CURRENCIES = new Set(['AUD', 'CAD', 'EUR', 'GBP', 'USD']);
const BUILTIN_CHILD_CATEGORY_SLUGS = new Set([
  'skincare', 'makeup-cosmetics', 'haircare', 'nail-care', 'fragrance', 'bath-body-care', 'beauty-tools-accessories', 'eyebrow-eyelash-beauty', 'professional-beauty-services', 'personal-hygiene-feminine-care',
  'mobile-phones-accessories', 'computers-laptops', 'audio-sound-systems', 'television-home-entertainment', 'photography-videography', 'gaming-electronics', 'home-appliances', 'smart-home-electronics', 'wearable-technology', 'power-charging-solutions', 'networking-internet-devices', 'office-electronics', 'security-surveillance-electronics', 'personal-care-electronics', 'electronic-components-diy',
  'cookware', 'kitchen-utensils', 'kitchen-appliances', 'bakeware', 'kitchen-storage-organisation', 'dinnerware-tableware', 'drinkware', 'cutlery-kitchen-knives', 'kitchen-cleaning-supplies', 'kitchen-textiles', 'food-preparation-tools', 'kitchen-fixtures-fittings', 'food-beverage-preparation', 'kitchen-safety', 'outdoor-bbq-kitchen',
  'luggage-suitcases', 'travel-accessories', 'travel-comfort-convenience', 'travel-toiletries-personal-care', 'travel-electronics-gadgets', 'travel-clothing-footwear', 'outdoor-adventure-travel', 'travel-safety-security', 'travel-health-wellness', 'baby-kids-travel-essentials', 'beach-holiday-travel', 'travel-planning-documentation', 'car-road-trip-travel',
  'pet-food-nutrition', 'pet-treats-chews', 'feeding-watering-supplies', 'pet-grooming-hygiene', 'litter-waste-management', 'pet-beds-crates-housing', 'collars-leashes-harnesses', 'pet-toys-enrichment', 'pet-health-wellness', 'pet-training-behaviour', 'pet-travel-outdoor-gear', 'pet-clothing-accessories', 'aquatics-reptiles-specialty-care', 'pet-services',
]);
const BUILTIN_CATEGORY_SLUGS = new Set(['beauty-personal-care', 'pet-essentials', 'home-kitchen', 'travel-organization', 'tech-everyday-accessories', ...BUILTIN_CHILD_CATEGORY_SLUGS]);
const BUILTIN_PRODUCT_SLUGS = new Set(['heatless-hair-curler-set', 'silicone-scalp-massager', 'makeup-organizer', 'facial-headband-wristband-set', 'adjustable-phone-stand', 'laptop-stand']);
const BUILTIN_SKUS = new Set(['KCH-001', 'KCH-002', 'KCH-003', 'KCH-004', 'KCH-014', 'KCH-015']);
const REMOVED_SAMPLE_SLUGS = new Set(['reusable-pet-hair-remover', 'dog-grooming-brush', 'portable-pet-water-bottle', 'silicone-pet-feeding-mat', 'manual-vegetable-chopper', 'oil-dispenser', 'reusable-cleaning-tool', 'travel-packing-cube-set', 'toiletry-organizer']);

await ensureDataDir(UPLOAD_DIR);
try { await readDataFile(CATALOG_FILE); } catch { await writeDataFile(CATALOG_FILE, '{}'); }
try { await readDataFile(CATALOG_CONTENT_FILE); } catch { await writeDataFile(CATALOG_CONTENT_FILE, '{"categories":[],"products":[]}'); }
try { await readDataFile(ACTIVITY_FILE); } catch { await writeDataFile(ACTIVITY_FILE, ''); }
try { await readDataFile(USERS_FILE); } catch { await writeDataFile(USERS_FILE, '[]'); }
try { await readDataFile(PASSWORD_RESETS_FILE); } catch { await writeDataFile(PASSWORD_RESETS_FILE, '[]'); }
try { await readDataFile(ADMIN_INVITES_FILE); } catch { await writeDataFile(ADMIN_INVITES_FILE, '[]'); }
try { await readDataFile(SETTINGS_FILE); } catch { await writeDataFile(SETTINGS_FILE, '{}'); }
try { await readDataFile(PROMOTIONS_FILE); } catch { await writeDataFile(PROMOTIONS_FILE, '[]'); }
try { await readDataFile(ORDERS_FILE); } catch { await writeDataFile(ORDERS_FILE, '[]'); }
try { await readDataFile(AUDIT_FILE); } catch { await writeDataFile(AUDIT_FILE, ''); }
try { await readDataFile(REVIEWS_FILE); } catch { await writeDataFile(REVIEWS_FILE, '[]'); }

function readCookies(req) {
  return Object.fromEntries((req.headers.cookie ?? '').split(';').map((part) => {
    const index = part.indexOf('=');
    if (index < 0) return ['', ''];
    const key = part.slice(0, index).trim();
    try { return [key, decodeURIComponent(part.slice(index + 1).trim())]; }
    catch { return [key, '']; }
  }).filter(([key]) => key));
}

function currentSession(req) {
  const token = readCookies(req).kachi_session;
  if (!token) return null;
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  session.expiresAt = Date.now() + SESSION_MS;
  return session;
}

function staffSession(req) {
  const session = currentSession(req);
  return STAFF_ROLES.has(session?.user?.role) ? session : null;
}

function adminSession(req) {
  const session = staffSession(req);
  return session?.user?.role === 'admin' ? session : null;
}

function hasRole(session, roles) {
  return Boolean(session && roles.includes(session.user.role));
}

function setSession(res, user) {
  if (sessions.size > 2000) {
    const now = Date.now();
    for (const [token, session] of sessions) if (now >= session.expiresAt) sessions.delete(token);
  }
  const token = randomBytes(32).toString('hex');
  const safeUser = { name: user.name, email: user.email, role: user.role };
  sessions.set(token, { expiresAt: Date.now() + SESSION_MS, user: safeUser });
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `kachi_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}${secure}`);
  return safeUser;
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', 'kachi_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
}

function consumeRateLimit(req, key, limit, windowMs) {
  const now = Date.now();
  if (rateLimits.size > 2000) {
    for (const [entryKey, entry] of rateLimits) if (now >= entry.expiresAt) rateLimits.delete(entryKey);
  }
  const address = (process.env.TRUST_PROXY === 'cloudflare' ? req.headers['cf-connecting-ip'] : undefined) ?? req.socket.remoteAddress ?? 'unknown';
  const bucketKey = `${key}:${address}`;
  const current = rateLimits.get(bucketKey);
  if (!current || now - current.startedAt >= windowMs) {
    rateLimits.set(bucketKey, { startedAt: now, expiresAt: now + windowMs, count: 1 });
    return false;
  }
  current.count += 1;
  if (current.count <= limit) return false;
  return true;
}

async function readUsers() {
  try {
    const users = JSON.parse(await readDataFile(USERS_FILE, 'utf8'));
    return Array.isArray(users) ? users : [];
  } catch { return []; }
}

async function writeUsers(users) {
  const temp = `${USERS_FILE}.${randomUUID()}.tmp`;
  await writeDataFile(temp, JSON.stringify(users, null, 2), { mode: 0o600 });
  await renameDataFile(temp, USERS_FILE);
}

async function readPasswordResets() {
  try {
    const resets = JSON.parse(await readDataFile(PASSWORD_RESETS_FILE, 'utf8'));
    return Array.isArray(resets) ? resets : [];
  } catch { return []; }
}

async function writePasswordResets(resets) {
  const temp = `${PASSWORD_RESETS_FILE}.${randomUUID()}.tmp`;
  await writeDataFile(temp, JSON.stringify(resets, null, 2), { mode: 0o600 });
  await renameDataFile(temp, PASSWORD_RESETS_FILE);
}

function passwordRecoveryConfig() {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.PASSWORD_RESET_FROM;
  const appUrl = process.env.PUBLIC_APP_URL;
  if (!apiKey || !from || !appUrl) return null;
  try {
    const url = new URL(appUrl);
    if (!['http:', 'https:'].includes(url.protocol) || (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')) return null;
    return { apiKey, from, appOrigin: url.origin };
  } catch { return null; }
}

function adminInviteAppOrigin(req) {
  const requestOrigin = requireSameOrigin(req);
  const configured = process.env.PUBLIC_APP_URL || process.env.PUBLIC_SITE_URL;
  if (!configured) return requestOrigin;
  try {
    const url = new URL(configured);
    if (!['http:', 'https:'].includes(url.protocol) || (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')) throw new Error('invalid public app URL');
    return url.origin;
  } catch {
    throw Object.assign(new Error('Set PUBLIC_APP_URL to the public HTTPS app address before generating a registration link.'), { status: 503 });
  }
}

async function sendPasswordResetEmail(email, resetUrl, config) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: config.from,
      to: [email],
      subject: 'Reset your KACHI account password',
      text: `Use this one-time link to reset your KACHI account password:\n\n${resetUrl}\n\nThe link expires in 30 minutes. If you did not request a reset, you can ignore this email.`,
    }),
  });
  return response.ok;
}

async function issuePasswordReset(userId) {
  const token = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const operation = passwordResetWriteQueue.then(async () => {
    const now = Date.now();
    const resets = (await readPasswordResets()).filter((entry) => entry.expiresAt > now && entry.userId !== userId);
    resets.push({ userId, tokenHash, expiresAt: now + PASSWORD_RESET_MS });
    await writePasswordResets(resets.slice(-1000));
  });
  passwordResetWriteQueue = operation.catch(() => undefined);
  await operation;
  return token;
}

async function consumePasswordReset(token, password) {
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const operation = passwordResetWriteQueue.then(async () => {
    const resets = await readPasswordResets();
    const match = resets.find((entry) => entry.tokenHash === tokenHash && entry.expiresAt > Date.now());
    if (!match) throw Object.assign(new Error('This reset link is invalid or expired. Request a new link.'), { status: 400 });
    const user = await resetAccountPassword(match.userId, password);
    await writePasswordResets(resets.filter((entry) => entry.userId !== match.userId));
    return user;
  });
  passwordResetWriteQueue = operation.catch(() => undefined);
  return operation;
}

async function readAdminInvites() {
  try {
    const invites = JSON.parse(await readDataFile(ADMIN_INVITES_FILE, 'utf8'));
    return Array.isArray(invites) ? invites : [];
  } catch { return []; }
}

async function writeAdminInvites(invites) {
  const temp = `${ADMIN_INVITES_FILE}.${randomUUID()}.tmp`;
  await writeDataFile(temp, JSON.stringify(invites, null, 2), { mode: 0o600 });
  await renameDataFile(temp, ADMIN_INVITES_FILE);
}

async function createAdminInvite() {
  const token = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const expiresAt = Date.now() + ADMIN_INVITE_MS;
  const operation = adminInviteWriteQueue.then(async () => {
    const now = Date.now();
    const invites = (await readAdminInvites()).filter((invite) => invite.expiresAt > now);
    invites.push({ tokenHash, expiresAt });
    await writeAdminInvites(invites.slice(-1000));
  });
  adminInviteWriteQueue = operation.catch(() => undefined);
  await operation;
  return { token, expiresAt };
}

async function isAdminInviteValid(token) {
  const tokenHash = createHash('sha256').update(token).digest('hex');
  return (await readAdminInvites()).some((invite) => invite.tokenHash === tokenHash && invite.expiresAt > Date.now());
}

async function redeemAdminInvite(token, fields) {
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const operation = adminInviteWriteQueue.then(async () => {
    const invites = await readAdminInvites();
    const invite = invites.find((entry) => entry.tokenHash === tokenHash && entry.expiresAt > Date.now());
      if (!invite) throw Object.assign(new Error('This admin registration link is invalid or expired. Ask an admin for a new link.'), { status: 400 });
    const user = await addAccount({ ...fields, role: 'admin' });
    await writeAdminInvites(invites.filter((entry) => entry.tokenHash !== tokenHash));
    return user;
  });
  adminInviteWriteQueue = operation.catch(() => undefined);
  return operation;
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt };
}

function validAccountFields(body, requireRole = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = requireRole ? body.role : 'customer';
  if (!name || name.length > 80) throw Object.assign(new Error('Enter a name up to 80 characters.'), { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw Object.assign(new Error('Enter a valid email address.'), { status: 400 });
  if (password.length < 8 || password.length > 128) throw Object.assign(new Error('Use a password between 8 and 128 characters.'), { status: 400 });
  if (!(requireRole ? ['customer', ...STAFF_ROLES] : ['customer']).includes(role)) throw Object.assign(new Error('Choose a valid account role.'), { status: 400 });
  return { name, email, password, role };
}

async function addAccount(fields) {
  const operation = accountWriteQueue.then(async () => {
    const users = await readUsers();
    if (users.some((user) => user.email.toLowerCase() === fields.email)) {
      throw Object.assign(new Error('An account with this email already exists.'), { status: 409 });
    }
    const salt = randomBytes(16);
    const hash = await scrypt(fields.password, salt, 64);
    const user = {
      id: randomUUID(), name: fields.name, email: fields.email, role: fields.role,
      salt: salt.toString('hex'), passwordHash: Buffer.from(hash).toString('hex'), createdAt: Date.now(),
    };
    await writeUsers([...users, user]);
    return user;
  });
  accountWriteQueue = operation.catch(() => undefined);
  return operation;
}

async function resetAccountPassword(id, password) {
  const operation = accountWriteQueue.then(async () => {
    const users = await readUsers();
    const index = users.findIndex((user) => user.id === id);
    if (index < 0) throw Object.assign(new Error('Account not found.'), { status: 404 });
    const salt = randomBytes(16);
    const hash = await scrypt(password, salt, 64);
    users[index] = { ...users[index], salt: salt.toString('hex'), passwordHash: Buffer.from(hash).toString('hex') };
    await writeUsers(users);
    return users[index];
  });
  accountWriteQueue = operation.catch(() => undefined);
  return operation;
}

async function passwordMatches(password, user) {
  if (typeof password !== 'string' || !user?.salt || !user?.passwordHash) return false;
  const derived = Buffer.from(await scrypt(password, Buffer.from(user.salt, 'hex'), 64));
  const stored = Buffer.from(user.passwordHash, 'hex');
  return derived.length === stored.length && timingSafeEqual(derived, stored);
}

function sendJson(res, status, value) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  });
  res.end(JSON.stringify(value));
}

function sendEmpty(res, status = 204) {
  res.writeHead(status, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end();
}

async function readBody(req, limit = MAX_JSON_BYTES) {
  const declaredLength = Number(req.headers['content-length'] ?? 0);
  if (declaredLength > limit) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > limit) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    parts.push(part);
  }
  return Buffer.concat(parts);
}

async function readJson(req) {
  const body = await readBody(req);
  if (!body.length) return {};
  try { return JSON.parse(body.toString('utf8')); }
  catch { throw Object.assign(new Error('Invalid JSON.'), { status: 400 }); }
}

async function readCatalog() {
  try {
    const value = JSON.parse(await readDataFile(CATALOG_FILE, 'utf8'));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}

async function writeCatalog(catalog) {
  const temp = `${CATALOG_FILE}.${randomUUID()}.tmp`;
  await writeDataFile(temp, JSON.stringify(catalog, null, 2));
  await renameDataFile(temp, CATALOG_FILE);
}

async function readCatalogContent() {
  const value = await readJsonFile(CATALOG_CONTENT_FILE, { categories: [], products: [] });
  return {
    categories: value && Array.isArray(value.categories) ? value.categories : [],
    products: value && Array.isArray(value.products) ? value.products : [],
  };
}

async function writeCatalogContent(content) {
  await writeJsonFile(CATALOG_CONTENT_FILE, content);
}

async function readEffectiveCatalog() {
  const [overrides, content] = await Promise.all([readCurrentCatalog(), readCatalogContent()]);
  const catalog = { ...overrides };
  for (const product of content.products) {
    if (!product || typeof product.slug !== 'string') continue;
    catalog[product.slug] = { ...product, ...(overrides[product.slug] ?? {}) };
  }
  return catalog;
}

async function readCurrentCatalog() {
  const [catalog, content] = await Promise.all([readCatalog(), readCatalogContent()]);
  const recreated = new Set(content.products.map((product) => product.slug));
  for (const slug of REMOVED_SAMPLE_SLUGS) if (!recreated.has(slug)) delete catalog[slug];
  return catalog;
}

async function readJsonFile(filepath, fallback) {
  try { return JSON.parse(await readDataFile(filepath, 'utf8')); }
  catch { return fallback; }
}

async function writeJsonFile(filepath, value) {
  const temp = `${filepath}.${randomUUID()}.tmp`;
  await writeDataFile(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
  await renameDataFile(temp, filepath);
}

function defaultStoreSettings() {
  return {
    currency: /^[A-Z]{3}$/.test(process.env.VITE_CURRENCY || '') ? process.env.VITE_CURRENCY : 'USD',
    announcement: process.env.VITE_ANNOUNCEMENT || 'Delivery estimates are shown per destination once shipping rates are configured.',
    contactEmail: process.env.VITE_CONTACT_EMAIL || 'support@example.com',
    taxRatePercent: 0,
    shipping: { configured: false, flatRate: 0, freeShippingMinimum: 0, zones: [] },
    returnsPolicy: 'Return eligibility follows the store returns policy, to be published before launch.',
    socialLinks: { instagram: '', pinterest: '', youtube: '' },
    homepage: {
      heroTitle: 'Live Smart. Choose Better.',
      heroSubtitle: 'Everyday essentials for your home, self-care routine, pets and travels.',
      heroImage: null,
      heroVideo: null,
      primaryLabel: 'Shop all finds',
      primaryUrl: '/shop',
      secondaryLabel: 'Browse collections',
      secondaryUrl: '#collections',
      featuredCategories: ['beauty-personal-care', 'pet-essentials', 'home-kitchen'],
    },
  };
}

async function readStoreSettings() {
  const saved = await readJsonFile(SETTINGS_FILE, {});
  const defaults = defaultStoreSettings();
  return {
    ...defaults,
    ...saved,
    shipping: { ...defaults.shipping, ...(saved.shipping ?? {}) },
    socialLinks: { ...defaults.socialLinks, ...(saved.socialLinks ?? {}) },
    homepage: { ...defaults.homepage, ...(saved.homepage ?? {}) },
  };
}

async function readPromotions() {
  const rows = await readJsonFile(PROMOTIONS_FILE, []);
  return Array.isArray(rows) ? rows : [];
}

async function readOrders() {
  const rows = await readJsonFile(ORDERS_FILE, []);
  return Array.isArray(rows) ? rows : [];
}

async function readReviews() {
  const rows = await readJsonFile(REVIEWS_FILE, []);
  return Array.isArray(rows) ? rows : [];
}

function publicReview(review) {
  return { id: review.id, productSlug: review.productSlug, rating: review.rating, comment: review.comment, createdAt: review.createdAt, verifiedPurchase: true };
}

async function withOrderLock(task) {
  const operation = orderWriteQueue.then(task);
  orderWriteQueue = operation.catch(() => undefined);
  return operation;
}

async function withAccountLock(task) {
  const operation = accountWriteQueue.then(task);
  accountWriteQueue = operation.catch(() => undefined);
  return operation;
}

async function withReviewLock(task) {
  const operation = reviewWriteQueue.then(task);
  reviewWriteQueue = operation.catch(() => undefined);
  return operation;
}

async function withCatalogContentLock(task) {
  const operation = catalogContentWriteQueue.then(task);
  catalogContentWriteQueue = operation.catch(() => undefined);
  return operation;
}

function paymentProviderConfig() {
  const mode = process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox';
  return {
    mode,
    baseUrl: mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com',
    clientId: process.env.PAYPAL_CLIENT_ID?.trim() ?? '',
    clientSecret: process.env.PAYPAL_CLIENT_SECRET?.trim() ?? '',
    webhookId: process.env.PAYPAL_WEBHOOK_ID?.trim() ?? '',
  };
}

function paypalReady() {
  const config = paymentProviderConfig();
  return Boolean(config.clientId && config.clientSecret);
}

async function paypalAccessToken() {
  const config = paymentProviderConfig();
  if (!config.clientId || !config.clientSecret) throw Object.assign(new Error('PayPal is not configured. Add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET to the server .env file.'), { status: 503 });
  if (paypalTokenCache && paypalTokenCache.expiresAt > Date.now() + 30_000) return paypalTokenCache.value;
  const response = await fetch(`${config.baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || typeof data.access_token !== 'string') {
    console.error('PayPal OAuth failed:', response.status, data.name ?? 'unknown error');
    throw Object.assign(new Error('PayPal could not authorize the payment. Check the server credentials.'), { status: 502 });
  }
  paypalTokenCache = { value: data.access_token, expiresAt: Date.now() + Number(data.expires_in ?? 300) * 1000 };
  return paypalTokenCache.value;
}

async function paypalRequest(endpoint, options = {}) {
  const config = paymentProviderConfig();
  const token = await paypalAccessToken();
  const response = await fetch(`${config.baseUrl}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error('PayPal API failed:', response.status, data.name ?? 'unknown error');
    throw Object.assign(new Error('PayPal could not complete this payment. Please try again or contact support.'), { status: 502 });
  }
  return data;
}

function requireSameOrigin(req) {
  const origin = req.headers.origin;
  const host = (process.env.TRUST_PROXY === 'cloudflare' ? req.headers['x-forwarded-host'] : undefined) ?? req.headers.host;
  if (!origin || !host) throw Object.assign(new Error('This checkout request could not be verified. Refresh and try again.'), { status: 403 });
  let parsed;
  try { parsed = new URL(origin); }
  catch { throw Object.assign(new Error('This checkout request could not be verified. Refresh and try again.'), { status: 403 }); }
  if (parsed.host.toLowerCase() !== String(host).toLowerCase() || !['http:', 'https:'].includes(parsed.protocol)) {
    throw Object.assign(new Error('This checkout request could not be verified. Refresh and try again.'), { status: 403 });
  }
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw Object.assign(new Error('Checkout requires a secure HTTPS connection.'), { status: 403 });
  }
  return parsed.origin;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function validateCheckoutAddress(value, requireAddress = true) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Object.assign(new Error('Enter a shipping address.'), { status: 400 });
  const address = {};
  const fields = { line1: 120, line2: 120, city: 80, region: 80, postalCode: 32, country: 2 };
  const requiredFields = new Set(requireAddress ? ['line1', 'city', 'postalCode', 'country'] : ['country']);
  for (const [field, max] of Object.entries(fields)) {
    const raw = typeof value[field] === 'string' ? value[field].trim() : '';
    if (field === 'line2' && !raw) { address[field] = ''; continue; }
    if (requiredFields.has(field) && !raw) throw Object.assign(new Error(`Enter your ${field === 'line1' ? 'street address' : field === 'postalCode' ? 'postal code' : field}.`), { status: 400 });
    if (raw.length > max) throw Object.assign(new Error(`${field} is too long.`), { status: 400 });
    address[field] = field === 'country' ? raw.toUpperCase() : raw;
  }
  if (!/^[A-Z]{2}$/.test(address.country)) throw Object.assign(new Error('Choose a valid two-letter country code.'), { status: 400 });
  return address;
}

function activePromotion(promotions, code, subtotal) {
  const normalized = typeof code === 'string' ? code.trim().toUpperCase() : '';
  if (!normalized) return null;
  const now = Date.now();
  const promotion = promotions.find((entry) => entry.code === normalized && entry.active && (!entry.startsAt || Date.parse(entry.startsAt) <= now) && (!entry.endsAt || Date.parse(entry.endsAt) > now));
  if (!promotion || subtotal < Number(promotion.minSubtotal ?? 0)) throw Object.assign(new Error('That discount code is invalid, inactive, or does not meet its minimum spend.'), { status: 400 });
  return promotion;
}

async function calculateCheckout(body, user, options = {}) {
  if (!Array.isArray(body?.lines) || body.lines.length < 1 || body.lines.length > 30) throw Object.assign(new Error('Your bag is empty or contains too many items.'), { status: 400 });
  const address = validateCheckoutAddress(body.address, options.requireAddress !== false);
  const [catalog, settings, promotions, orders] = await Promise.all([readEffectiveCatalog(), readStoreSettings(), readPromotions(), readOrders()]);
  if (!settings.shipping.configured && !settings.shipping.zones?.length) throw Object.assign(new Error('Shipping rates are not ready yet. Contact the store or check back later.'), { status: 409 });
  const reserved = new Map();
  const reservationCutoff = Date.now() - 30 * 60 * 1000;
  for (const order of orders) {
    if (order.status === 'pending_payment' && order.createdAt >= reservationCutoff) {
      for (const item of order.items ?? []) reserved.set(item.slug, (reserved.get(item.slug) ?? 0) + Number(item.quantity ?? 0));
    }
  }
  const seen = new Set();
  const requestedBySlug = new Map();
  const items = body.lines.map((line) => {
    const slug = typeof line?.slug === 'string' ? line.slug : '';
    const variant = typeof line?.variant === 'string' ? line.variant.trim() : '';
    const quantity = Number(line?.qty);
    if (!/^[a-z0-9-]{1,100}$/.test(slug) || !Number.isInteger(quantity) || quantity < 1 || quantity > 20 || !variant || variant.length > 120) {
      throw Object.assign(new Error('Your bag contains an invalid product or quantity. Refresh the page and try again.'), { status: 400 });
    }
    const lineKey = `${slug}:${variant}`;
    if (seen.has(lineKey)) throw Object.assign(new Error('Your bag contains duplicate lines. Refresh the page and try again.'), { status: 400 });
    seen.add(lineKey);
    const product = catalog[slug];
    if (!product || product.published !== true) throw Object.assign(new Error('One of the products in your bag is unavailable.'), { status: 400 });
    if (!Number.isFinite(Number(product.price)) || Number(product.price) <= 0) throw Object.assign(new Error(`${product.name || 'A product'} needs a verified price before it can be purchased.`), { status: 409 });
    const inventoryQty = Number(product.inventoryQty);
    const requested = (requestedBySlug.get(slug) ?? 0) + quantity;
    requestedBySlug.set(slug, requested);
    if (!Number.isInteger(inventoryQty) || inventoryQty < 0 || product.inStock !== true || inventoryQty - (reserved.get(slug) ?? 0) < requested) {
      throw Object.assign(new Error(`${product.name || 'A product'} is out of stock or has fewer units available than your bag contains.`), { status: 409 });
    }
    const variants = Array.isArray(product.variants) ? product.variants : ['Default'];
    if (!variants.includes(variant)) throw Object.assign(new Error(`The selected option for ${product.name || 'a product'} is no longer available.`), { status: 409 });
    const unitPrice = roundMoney(Number(product.price));
    return { slug, name: String(product.name ?? slug).slice(0, 120), sku: String(product.sku ?? '').slice(0, 80), variant, quantity, unitPrice, lineTotal: roundMoney(unitPrice * quantity) };
  });
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.lineTotal, 0));
  const promotion = activePromotion(promotions, body.promotionCode, subtotal);
  const discount = promotion ? roundMoney(Math.min(subtotal, promotion.kind === 'percent' ? subtotal * Number(promotion.value) / 100 : Number(promotion.value))) : 0;
  let shipping = Number(settings.shipping.flatRate ?? 0);
  if (settings.shipping.zones?.length) {
    const zone = settings.shipping.zones.find((entry) => entry.countries.includes(address.country));
    if (!zone) throw Object.assign(new Error(`We do not have a shipping rate configured for ${address.country}. Contact the store for help.`), { status: 409 });
    shipping = Number(zone.rate);
  }
  if (Number(settings.shipping.freeShippingMinimum) > 0 && subtotal - discount >= Number(settings.shipping.freeShippingMinimum)) shipping = 0;
  shipping = roundMoney(shipping);
  const tax = roundMoney((subtotal - discount + shipping) * Number(settings.taxRatePercent ?? 0) / 100);
  const total = roundMoney(subtotal - discount + shipping + tax);
  if (total <= 0) throw Object.assign(new Error('The order total must be greater than zero.'), { status: 400 });
  return { address, items, subtotal, discount, shipping, tax, total, currency: String(settings.currency || 'USD').toUpperCase(), promotionCode: promotion?.code ?? '', user };
}

function orderPublicFields(order) {
  const { paypalOrderId, paypalCaptureId, paypalRefundId, paypalEventIds, ...safe } = order;
  return safe;
}

async function applyPaidOrder(order) {
  if (order.inventoryApplied) return order;
  const [catalog, overrides] = await Promise.all([readEffectiveCatalog(), readCatalog()]);
  for (const item of order.items) {
    const product = catalog[item.slug];
    if (!product) continue;
    const inventoryQty = Math.max(0, Number(product.inventoryQty ?? 0) - Number(item.quantity));
    overrides[item.slug] = { ...(overrides[item.slug] ?? {}), inventoryQty, inStock: inventoryQty > 0 };
  }
  await writeCatalog(overrides);
  if (order.promotionCode) {
    const promotions = await readPromotions();
    const index = promotions.findIndex((promotion) => promotion.code === order.promotionCode);
    if (index >= 0) {
      promotions[index] = { ...promotions[index], uses: Number(promotions[index].uses ?? 0) + 1 };
      await writeJsonFile(PROMOTIONS_FILE, promotions);
    }
  }
  return { ...order, paymentStatus: 'paid', status: ['pending_payment', 'cancelled'].includes(order.status) ? 'processing' : order.status, inventoryApplied: true, updatedAt: Date.now() };
}

async function recordAudit(req, action, target, details = {}) {
  const session = staffSession(req);
  const row = { id: randomUUID(), at: Date.now(), actor: session?.user?.email ?? 'unknown', action, target, details };
  await appendDataFile(AUDIT_FILE, `${JSON.stringify(row)}\n`);
}

async function recordSystemAudit(actor, action, target, details = {}) {
  const row = { id: randomUUID(), at: Date.now(), actor, action, target, details };
  await appendDataFile(AUDIT_FILE, `${JSON.stringify(row)}\n`);
}

async function readAudit() {
  const content = await readDataFile(AUDIT_FILE, 'utf8');
  return content.split('\n').filter(Boolean).slice(-1000).flatMap((line) => {
    try { const row = JSON.parse(line); return row && typeof row.at === 'number' ? [row] : []; }
    catch { return []; }
  }).reverse();
}

function isUploadUrl(value) {
  return typeof value === 'string' && value.startsWith('/uploads/') && !value.includes('..');
}

function catalogSlug(value) {
  return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100).replace(/-+$/g, '');
}

function validStoreLink(value) {
  if (typeof value !== 'string' || value.length > 500) return false;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  if (/^#[a-z0-9_-]+$/i.test(value)) return true;
  try { return new URL(value).protocol === 'https:'; }
  catch { return false; }
}

function validateSettingsPatch(body, current) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Object.assign(new Error('Invalid store settings.'), { status: 400 });
  const next = structuredClone(current);
  for (const field of ['announcement', 'contactEmail', 'returnsPolicy']) {
    if (!(field in body)) continue;
    if (typeof body[field] !== 'string' || body[field].length > (field === 'returnsPolicy' ? 5000 : 300)) {
      throw Object.assign(new Error(`Invalid ${field}.`), { status: 400 });
    }
    next[field] = body[field].trim();
  }
  if ('contactEmail' in body && body.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.contactEmail)) {
    throw Object.assign(new Error('Enter a valid support email address.'), { status: 400 });
  }
  if ('currency' in body) {
    const currency = typeof body.currency === 'string' ? body.currency.toUpperCase() : '';
    if (!/^[A-Z]{3}$/.test(currency)) throw Object.assign(new Error('Currency must be a 3-letter code.'), { status: 400 });
    next.currency = currency;
  }
  for (const field of ['taxRatePercent']) {
    if (!(field in body)) continue;
    const value = Number(body[field]);
    if (!Number.isFinite(value) || value < 0 || value > 30) throw Object.assign(new Error('Tax rate must be between 0 and 30 percent.'), { status: 400 });
    next[field] = value;
  }
  if ('shipping' in body) {
    const shipping = body.shipping;
    if (!shipping || typeof shipping !== 'object' || Array.isArray(shipping)) throw Object.assign(new Error('Invalid shipping settings.'), { status: 400 });
    const flatRate = Number(shipping.flatRate ?? next.shipping.flatRate);
    const freeShippingMinimum = Number(shipping.freeShippingMinimum ?? next.shipping.freeShippingMinimum);
    if (!Number.isFinite(flatRate) || flatRate < 0 || flatRate > 100000 || !Number.isFinite(freeShippingMinimum) || freeShippingMinimum < 0 || freeShippingMinimum > 1000000) {
      throw Object.assign(new Error('Enter valid shipping amounts.'), { status: 400 });
    }
    let zones = next.shipping.zones;
    if ('zones' in shipping) {
      if (!Array.isArray(shipping.zones) || shipping.zones.length > 100) throw Object.assign(new Error('Shipping zones must be a list with at most 100 entries.'), { status: 400 });
      zones = shipping.zones.map((zone) => {
        const name = typeof zone?.name === 'string' ? zone.name.trim().slice(0, 80) : '';
        const countries = Array.isArray(zone?.countries) ? zone.countries.map((country) => String(country).toUpperCase()).filter((country) => /^[A-Z]{2}$/.test(country)).slice(0, 100) : [];
        const rate = Number(zone?.rate);
        if (!name || !countries.length || !Number.isFinite(rate) || rate < 0 || rate > 100000) throw Object.assign(new Error('Each shipping zone needs a name, country codes, and a valid rate.'), { status: 400 });
        return { name, countries: [...new Set(countries)], rate };
      });
    }
    const configured = 'configured' in shipping ? shipping.configured : next.shipping.configured;
    if (typeof configured !== 'boolean') throw Object.assign(new Error('Choose whether shipping rates are ready for checkout.'), { status: 400 });
    next.shipping = { configured, flatRate, freeShippingMinimum, zones };
  }
  if ('socialLinks' in body) {
    if (!body.socialLinks || typeof body.socialLinks !== 'object' || Array.isArray(body.socialLinks)) throw Object.assign(new Error('Invalid social links.'), { status: 400 });
    for (const key of ['instagram', 'pinterest', 'youtube']) {
      if (!(key in body.socialLinks)) continue;
      const value = body.socialLinks[key];
      if (typeof value !== 'string' || (value && !validStoreLink(value))) throw Object.assign(new Error(`Enter a valid ${key} URL.`), { status: 400 });
      next.socialLinks[key] = value;
    }
  }
  if ('homepage' in body) {
    if (!body.homepage || typeof body.homepage !== 'object' || Array.isArray(body.homepage)) throw Object.assign(new Error('Invalid homepage settings.'), { status: 400 });
    for (const field of ['heroTitle', 'heroSubtitle', 'primaryLabel', 'secondaryLabel']) {
      if (!(field in body.homepage)) continue;
      const max = field === 'heroSubtitle' ? 400 : 120;
      if (typeof body.homepage[field] !== 'string' || body.homepage[field].length > max) throw Object.assign(new Error(`Invalid homepage ${field}.`), { status: 400 });
      next.homepage[field] = body.homepage[field].trim();
    }
    for (const field of ['heroImage', 'heroVideo']) {
      if (!(field in body.homepage)) continue;
      if (body.homepage[field] === null || body.homepage[field] === '') next.homepage[field] = null;
      else if (isUploadUrl(body.homepage[field])) next.homepage[field] = body.homepage[field];
      else throw Object.assign(new Error(`Invalid homepage ${field}. Upload the media through store tools first.`), { status: 400 });
    }
    for (const field of ['primaryUrl', 'secondaryUrl']) {
      if (!(field in body.homepage)) continue;
      if (!validStoreLink(body.homepage[field])) throw Object.assign(new Error(`Invalid homepage ${field}.`), { status: 400 });
      next.homepage[field] = body.homepage[field];
    }
    if ('featuredCategories' in body.homepage) {
      if (!Array.isArray(body.homepage.featuredCategories) || body.homepage.featuredCategories.length > 20 || body.homepage.featuredCategories.some((slug) => typeof slug !== 'string' || !/^[a-z0-9-]{1,100}$/.test(slug))) {
        throw Object.assign(new Error('Choose valid featured categories.'), { status: 400 });
      }
      next.homepage.featuredCategories = [...new Set(body.homepage.featuredCategories)];
    }
  }
  return next;
}

function validatePromotions(body, existing) {
  if (!body || !Array.isArray(body.promotions) || body.promotions.length > 100) throw Object.assign(new Error('Promotions must be a list with at most 100 entries.'), { status: 400 });
  const oldById = new Map(existing.map((promotion) => [promotion.id, promotion]));
  const seenCodes = new Set();
  return body.promotions.map((promotion) => {
    const code = typeof promotion?.code === 'string' ? promotion.code.trim().toUpperCase() : '';
    const kind = promotion?.kind;
    const value = Number(promotion?.value);
    const minSubtotal = Number(promotion?.minSubtotal ?? 0);
    if (!/^[A-Z0-9-]{3,24}$/.test(code) || seenCodes.has(code)) throw Object.assign(new Error('Promotion codes must be unique and use 3–24 letters, numbers, or hyphens.'), { status: 400 });
    if (!['percent', 'fixed'].includes(kind) || !Number.isFinite(value) || value <= 0 || value > (kind === 'percent' ? 100 : 1000000)) throw Object.assign(new Error('Enter a valid promotion type and amount.'), { status: 400 });
    if (!Number.isFinite(minSubtotal) || minSubtotal < 0 || minSubtotal > 1000000) throw Object.assign(new Error('Enter a valid minimum subtotal.'), { status: 400 });
    const startsAt = promotion.startsAt ? Date.parse(promotion.startsAt) : null;
    const endsAt = promotion.endsAt ? Date.parse(promotion.endsAt) : null;
    if ((promotion.startsAt && !Number.isFinite(startsAt)) || (promotion.endsAt && !Number.isFinite(endsAt)) || (startsAt && endsAt && startsAt >= endsAt)) throw Object.assign(new Error('Promotion start and end dates are invalid.'), { status: 400 });
    seenCodes.add(code);
    const old = oldById.get(promotion.id);
    return {
      id: typeof promotion.id === 'string' && /^[a-z0-9-]{8,80}$/i.test(promotion.id) ? promotion.id : randomUUID(),
      code, kind, value, minSubtotal, startsAt: startsAt ? new Date(startsAt).toISOString() : '', endsAt: endsAt ? new Date(endsAt).toISOString() : '',
      active: promotion.active === true, description: typeof promotion.description === 'string' ? promotion.description.trim().slice(0, 240) : '',
      uses: old?.uses ?? 0,
    };
  });
}

function safePath(value) {
  if (typeof value !== 'string') return '/';
  try {
    const pathname = new URL(value, 'http://kachi.local').pathname;
    return pathname.startsWith('/') ? pathname.slice(0, 180) : '/';
  } catch { return '/'; }
}

function safeSessionHash(value) {
  if (typeof value !== 'string' || !/^[0-9a-f-]{36}$/i.test(value)) return null;
  return createHash('sha256').update(value).digest('hex');
}

async function recordActivity(row) {
  await appendDataFile(ACTIVITY_FILE, `${JSON.stringify(row)}\n`);
}

async function readActivity() {
  const content = await readDataFile(ACTIVITY_FILE, 'utf8');
  const rows = content.split('\n').filter(Boolean).slice(-MAX_ACTIVITY_ROWS);
  return rows.flatMap((line) => {
    try {
      const row = JSON.parse(line);
      return row && typeof row.at === 'number' && row.at >= Date.now() - RETENTION_MS ? [row] : [];
    } catch { return []; }
  });
}

async function pruneActivity() {
  try {
    const rows = await readActivity();
    const temp = `${ACTIVITY_FILE}.${randomUUID()}.tmp`;
    await writeDataFile(temp, rows.map((row) => JSON.stringify(row)).join('\n') + (rows.length ? '\n' : ''));
    await renameDataFile(temp, ACTIVITY_FILE);
  } catch (error) { console.error('Could not prune analytics history:', error.message); }
}
await pruneActivity();

function analyticsSummary(rows, days = 30) {
  const from = Date.now() - (days - 1) * 24 * 60 * 60 * 1000;
  const recent = rows.filter((row) => row.at >= from);
  const visits = recent.filter((row) => row.kind === 'visit');
  const addToBag = recent.filter((row) => row.kind === 'add_to_bag');
  const pageCounts = new Map();
  const productCounts = new Map();
  const dayCounts = new Map();
  for (const visit of visits) {
    pageCounts.set(visit.path, (pageCounts.get(visit.path) ?? 0) + 1);
    const day = new Date(visit.at).toISOString().slice(0, 10);
    dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
    if (visit.path.startsWith('/product/')) {
      const slug = visit.path.slice('/product/'.length);
      productCounts.set(slug, (productCounts.get(slug) ?? 0) + 1);
    }
  }
  for (const event of addToBag) {
    productCounts.set(event.slug, (productCounts.get(event.slug) ?? 0) + 1);
  }
  const today = new Date().toISOString().slice(0, 10);
  const daily = [];
  for (let offset = Math.min(days, 30) - 1; offset >= 0; offset--) {
    const day = new Date(Date.now() - offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    daily.push({ date: day, visits: dayCounts.get(day) ?? 0 });
  }
  const topPages = [...pageCounts].map(([pathValue, count]) => ({ path: pathValue, count })).sort((a, b) => b.count - a.count).slice(0, 8);
  const topProducts = [...productCounts].map(([slug, count]) => ({ slug, count })).sort((a, b) => b.count - a.count).slice(0, 8);
  return {
    summary: {
      rangeDays: days,
      sessions: new Set(recent.map((row) => row.sessionHash)).size,
      pageViews: visits.length,
      addsToBag: addToBag.length,
      visitsToday: visits.filter((row) => new Date(row.at).toISOString().slice(0, 10) === today).length,
    },
    daily,
    topPages,
    topProducts,
    recent: [...recent].sort((a, b) => b.at - a.at).slice(0, 12).map((row) => ({ kind: row.kind, path: row.path, slug: row.slug, at: row.at })),
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replaceAll('"', '""')}"`;
}

function secureEqual(left, right) {
  const a = Buffer.from(String(left ?? ''));
  const b = Buffer.from(String(right ?? ''));
  return a.length === b.length && timingSafeEqual(a, b);
}

const mimeExtensions = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
};

async function uploadMedia(req, res, url) {
  const session = staffSession(req);
  if (!hasRole(session, ['admin', 'editor'])) return sendJson(res, session ? 403 : 401, { error: 'You do not have permission to manage store media.' });
  const kind = url.searchParams.get('kind');
  const contentType = String(req.headers['content-type'] ?? '').split(';')[0].toLowerCase();
  const isImage = contentType.startsWith('image/') && ['image/jpeg', 'image/png', 'image/webp'].includes(contentType);
  const isVideo = contentType.startsWith('video/') && ['video/mp4', 'video/webm'].includes(contentType);
  if ((kind === 'image' && !isImage) || (kind === 'video' && !isVideo) || !['image', 'video'].includes(kind)) {
    return sendJson(res, 415, { error: 'Use JPG, PNG or WebP images, and MP4 or WebM videos.' });
  }
  const bytes = await readBody(req, MAX_UPLOAD_BYTES);
  if (!bytes.length) return sendJson(res, 400, { error: 'Choose a file to upload.' });
  const filename = `${randomUUID()}${mimeExtensions[contentType]}`;
  await writeDataFile(path.join(UPLOAD_DIR, filename), bytes, { flag: 'wx' });
  return sendJson(res, 201, { url: `/uploads/${filename}`, kind, size: bytes.length });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  if (req.method === 'GET' && pathname === '/api/checkout/config') {
    const config = paymentProviderConfig();
    const currency = (await readStoreSettings()).currency;
    const currencySupported = PAYPAL_CHECKOUT_CURRENCIES.has(currency);
    return sendJson(res, 200, { enabled: paypalReady() && currencySupported, credentialsConfigured: paypalReady(), currencySupported, mode: config.mode, webhookConfigured: Boolean(config.webhookId), currency });
  }
  if (req.method === 'POST' && pathname === '/api/webhooks/paypal') {
    const config = paymentProviderConfig();
    if (!config.webhookId) return sendJson(res, 503, { error: 'PayPal webhook verification is not configured.' });
    const event = await readJson(req);
    const verification = await paypalRequest('/v1/notifications/verify-webhook-signature', {
      method: 'POST',
      headers: {
        'PayPal-Auth-Algo': String(req.headers['paypal-auth-algo'] ?? ''),
        'PayPal-Cert-Url': String(req.headers['paypal-cert-url'] ?? ''),
        'PayPal-Transmission-Id': String(req.headers['paypal-transmission-id'] ?? ''),
        'PayPal-Transmission-Sig': String(req.headers['paypal-transmission-sig'] ?? ''),
        'PayPal-Transmission-Time': String(req.headers['paypal-transmission-time'] ?? ''),
      },
      body: JSON.stringify({
        auth_algo: req.headers['paypal-auth-algo'],
        cert_url: req.headers['paypal-cert-url'],
        transmission_id: req.headers['paypal-transmission-id'],
        transmission_sig: req.headers['paypal-transmission-sig'],
        transmission_time: req.headers['paypal-transmission-time'],
        webhook_id: config.webhookId,
        webhook_event: event,
      }),
    });
    if (verification.verification_status !== 'SUCCESS') return sendJson(res, 400, { error: 'PayPal webhook signature could not be verified.' });
    const eventId = typeof event.id === 'string' ? event.id : '';
    const eventType = typeof event.event_type === 'string' ? event.event_type : '';
    const resource = event.resource && typeof event.resource === 'object' ? event.resource : {};
    const providerOrderId = resource.supplementary_data?.related_ids?.order_id ?? resource.id;
    if (!eventId || typeof providerOrderId !== 'string') return sendJson(res, 400, { error: 'Invalid PayPal webhook event.' });
    await withOrderLock(async () => {
      const orders = await readOrders();
      const index = orders.findIndex((order) => order.paypalOrderId === providerOrderId);
      if (index < 0 || orders[index].paypalEventIds?.includes(eventId)) return;
      let order = { ...orders[index], paypalEventIds: [...(orders[index].paypalEventIds ?? []), eventId].slice(-30), updatedAt: Date.now() };
      if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
        order = await applyPaidOrder({ ...order, paypalCaptureId: resource.id });
      } else if (eventType === 'PAYMENT.CAPTURE.DENIED') {
        order.paymentStatus = 'failed';
      } else if (eventType === 'PAYMENT.CAPTURE.REFUNDED') {
        order.paymentStatus = 'refunded';
        order.status = 'refunded';
      }
      orders[index] = order;
      await writeJsonFile(ORDERS_FILE, orders);
      await recordSystemAudit('paypal', `payment.${eventType.toLowerCase()}`, order.id, { providerEventId: eventId });
    });
    return sendJson(res, 200, { received: true });
  }
  if (pathname === '/api/account/profile' && ['GET', 'PATCH'].includes(req.method)) {
    const session = currentSession(req);
    if (!session || session.user.role !== 'customer') return sendJson(res, 401, { error: 'Sign in to manage your customer profile.' });
    const profile = await withAccountLock(async () => {
      const users = await readUsers();
      const index = users.findIndex((user) => user.email === session.user.email);
      if (index < 0) return null;
      if (req.method === 'GET') return { name: users[index].name, address: users[index].defaultAddress ?? null };
      const body = await readJson(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw Object.assign(new Error('Enter valid profile details.'), { status: 400 });
      if (body.name !== undefined) {
        if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) throw Object.assign(new Error('Enter a name up to 80 characters.'), { status: 400 });
        users[index].name = body.name.trim();
        session.user.name = users[index].name;
      }
      if (body.address !== undefined) {
        users[index].defaultAddress = body.address === null ? null : validateCheckoutAddress(body.address, false);
      }
      await writeUsers(users);
      return { name: users[index].name, address: users[index].defaultAddress ?? null };
    });
    return profile ? sendJson(res, 200, { profile }) : sendJson(res, 404, { error: 'Customer account not found.' });
  }
  if (req.method === 'GET' && pathname === '/api/account/orders') {
    const session = currentSession(req);
    if (!session || session.user.role !== 'customer') return sendJson(res, 401, { error: 'Sign in to view your order history.' });
    const orders = (await readOrders()).filter((order) => order.customer?.email === session.user.email).sort((a, b) => b.createdAt - a.createdAt);
    return sendJson(res, 200, { orders: orders.map(orderPublicFields) });
  }
  if (req.method === 'GET' && pathname === '/api/reviews') {
    const slug = url.searchParams.get('slug') ?? '';
    if (!/^[a-z0-9-]{1,100}$/.test(slug)) return sendJson(res, 400, { error: 'Choose a valid product.' });
    const reviews = (await readReviews()).filter((review) => review.productSlug === slug && review.status === 'approved').sort((a, b) => b.createdAt - a.createdAt);
    const total = reviews.reduce((sum, review) => sum + review.rating, 0);
    return sendJson(res, 200, { reviews: reviews.map(publicReview), summary: { count: reviews.length, average: reviews.length ? Math.round(total / reviews.length * 10) / 10 : null } });
  }
  if (req.method === 'POST' && pathname === '/api/reviews') {
    const session = currentSession(req);
    if (!session || session.user.role !== 'customer') return sendJson(res, 401, { error: 'Sign in with a customer account to write a review.' });
    requireSameOrigin(req);
    const body = await readJson(req);
    const productSlug = typeof body.productSlug === 'string' ? body.productSlug : '';
    const rating = Number(body.rating);
    const comment = typeof body.comment === 'string' ? body.comment.trim() : '';
    if (!/^[a-z0-9-]{1,100}$/.test(productSlug) || !Number.isInteger(rating) || rating < 1 || rating > 5 || !comment || comment.length > 1000) {
      return sendJson(res, 400, { error: 'Choose a rating from 1 to 5 and enter a comment of up to 1,000 characters.' });
    }
    const orders = await readOrders();
    const isVerifiedBuyer = orders.some((order) => order.customer?.email === session.user.email && order.paymentStatus === 'paid' && order.items?.some((item) => item.slug === productSlug));
    if (!isVerifiedBuyer) return sendJson(res, 403, { error: 'Only customers with a confirmed purchase can review this product.' });
    const savedReview = await withReviewLock(async () => {
      const reviews = await readReviews();
      if (reviews.some((review) => review.customerEmail === session.user.email && review.productSlug === productSlug)) throw Object.assign(new Error('You have already reviewed this product.'), { status: 409 });
      const review = { id: randomUUID(), productSlug, customerEmail: session.user.email, rating, comment, status: 'pending', createdAt: Date.now() };
      await writeJsonFile(REVIEWS_FILE, [...reviews, review]);
      return review;
    });
    return sendJson(res, 201, { review: publicReview(savedReview), status: savedReview.status });
  }
  if (req.method === 'POST' && ['/api/checkout/quote', '/api/checkout/create-order'].includes(pathname)) {
    const session = currentSession(req);
    if (!session || session.user.role !== 'customer') return sendJson(res, 401, { error: 'Sign in or create a customer account before checkout.' });
    requireSameOrigin(req);
    if (consumeRateLimit(req, pathname.endsWith('create-order') ? 'checkout-create' : 'checkout-quote', pathname.endsWith('create-order') ? 10 : 40, 15 * 60 * 1000)) {
      return sendJson(res, 429, { error: 'Too many checkout attempts. Wait a moment and try again.' });
    }
    const body = await readJson(req);
    const quote = await calculateCheckout(body, session.user, { requireAddress: true });
    if (pathname.endsWith('/quote')) {
      return sendJson(res, 200, { subtotal: quote.subtotal, discount: quote.discount, shipping: quote.shipping, tax: quote.tax, total: quote.total, currency: quote.currency, promotionCode: quote.promotionCode, items: quote.items });
    }
    if (!PAYPAL_CHECKOUT_CURRENCIES.has(quote.currency)) return sendJson(res, 409, { error: `This store's PayPal checkout is configured for USD, EUR, GBP, CAD, or AUD. Change the store currency before accepting PayPal payments in ${quote.currency}.` });
    if (!paypalReady()) return sendJson(res, 503, { error: 'PayPal is selected but not connected yet. Add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET in the server .env file.' });
    const origin = requireSameOrigin(req);
    if (process.env.PAYPAL_MODE === 'live' && !process.env.PUBLIC_SITE_URL) {
      return sendJson(res, 503, { error: 'Set PUBLIC_SITE_URL to your HTTPS storefront domain before enabling live PayPal checkout.' });
    }
    const siteUrl = process.env.PUBLIC_SITE_URL ? new URL(process.env.PUBLIC_SITE_URL).origin : origin;
    if (process.env.PAYPAL_MODE === 'live' && !siteUrl.startsWith('https://')) return sendJson(res, 503, { error: 'Live PayPal checkout requires PUBLIC_SITE_URL to use HTTPS.' });
    const order = await withOrderLock(async () => {
      const checked = await calculateCheckout(body, session.user, { requireAddress: true });
      const id = randomUUID();
      const createdAt = Date.now();
      const next = {
        id,
        orderNumber: `KCH-${new Date(createdAt).toISOString().slice(0, 10).replaceAll('-', '')}-${id.slice(0, 6).toUpperCase()}`,
        customer: { name: session.user.name, email: session.user.email },
        address: checked.address,
        items: checked.items,
        subtotal: checked.subtotal,
        discount: checked.discount,
        shipping: checked.shipping,
        tax: checked.tax,
        total: checked.total,
        currency: checked.currency,
        promotionCode: checked.promotionCode,
        status: 'pending_payment',
        paymentStatus: 'pending',
        createdAt,
        updatedAt: createdAt,
        paypalEventIds: [],
        inventoryApplied: false,
      };
      const orders = await readOrders();
      await writeJsonFile(ORDERS_FILE, [...orders, next]);
      return next;
    });
    try {
      const payAmount = (value) => Number(value).toFixed(2);
      const payerName = String(session.user.name ?? '').trim().split(/\s+/);
      const approval = await paypalRequest('/v2/checkout/orders', {
        method: 'POST',
        headers: { 'PayPal-Request-Id': `create-${order.id.slice(0, 30)}` },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [{
            reference_id: order.id,
            custom_id: order.id,
            invoice_id: order.orderNumber,
            description: `KACHI order ${order.orderNumber}`,
            items: order.items.map((item) => ({
              name: item.name.slice(0, 127),
              description: item.variant.slice(0, 127),
              sku: item.sku || item.slug,
              quantity: String(item.quantity),
              unit_amount: { currency_code: order.currency, value: payAmount(item.unitPrice) },
              category: 'PHYSICAL_GOODS',
            })),
            amount: {
              currency_code: order.currency,
              value: payAmount(order.total),
              breakdown: {
                item_total: { currency_code: order.currency, value: payAmount(order.subtotal) },
                ...(order.discount ? { discount: { currency_code: order.currency, value: payAmount(order.discount) } } : {}),
                ...(order.shipping ? { shipping: { currency_code: order.currency, value: payAmount(order.shipping) } } : {}),
                ...(order.tax ? { tax_total: { currency_code: order.currency, value: payAmount(order.tax) } } : {}),
              },
            },
            shipping: {
              name: { full_name: order.customer.name.slice(0, 300) || 'KACHI customer' },
              address: {
                address_line_1: order.address.line1,
                ...(order.address.line2 ? { address_line_2: order.address.line2 } : {}),
                admin_area_2: order.address.city,
                ...(order.address.region ? { admin_area_1: order.address.region } : {}),
                postal_code: order.address.postalCode,
                country_code: order.address.country,
              },
            },
          }],
          payment_source: { paypal: { experience_context: {
            brand_name: 'KACHI',
            user_action: 'PAY_NOW',
            shipping_preference: 'SET_PROVIDED_ADDRESS',
            return_url: `${siteUrl}/checkout/complete?orderId=${encodeURIComponent(order.id)}`,
            cancel_url: `${siteUrl}/checkout/cancelled?orderId=${encodeURIComponent(order.id)}`,
          } } },
        }),
      });
      const approvalUrl = approval.links?.find((link) => link.rel === 'approve')?.href;
      if (!approvalUrl || typeof approval.id !== 'string') throw Object.assign(new Error('PayPal did not return an approval link. Try again or contact support.'), { status: 502 });
      const updated = await withOrderLock(async () => {
        const orders = await readOrders();
        const index = orders.findIndex((entry) => entry.id === order.id);
        if (index < 0) throw Object.assign(new Error('Order could not be saved.'), { status: 500 });
        orders[index] = { ...orders[index], paypalOrderId: approval.id, updatedAt: Date.now() };
        await writeJsonFile(ORDERS_FILE, orders);
        return orders[index];
      });
      return sendJson(res, 201, { order: orderPublicFields(updated), approvalUrl });
    } catch (error) {
      await withOrderLock(async () => writeJsonFile(ORDERS_FILE, (await readOrders()).filter((entry) => entry.id !== order.id)));
      throw error;
    }
  }
  if (req.method === 'POST' && pathname === '/api/checkout/capture') {
    const session = currentSession(req);
    if (!session || session.user.role !== 'customer') return sendJson(res, 401, { error: 'Sign in to complete checkout.' });
    requireSameOrigin(req);
    const body = await readJson(req);
    const localId = typeof body.orderId === 'string' ? body.orderId : '';
    const providerId = typeof body.paypalOrderId === 'string' ? body.paypalOrderId : '';
    if (!/^[a-z0-9-]{36}$/i.test(localId) || !providerId || providerId.length > 80) return sendJson(res, 400, { error: 'The PayPal return details are invalid.' });
    const existing = (await readOrders()).find((entry) => entry.id === localId);
    if (!existing || existing.customer?.email !== session.user.email || existing.paypalOrderId !== providerId) return sendJson(res, 404, { error: 'This order could not be found for your account.' });
    if (existing.paymentStatus === 'paid') return sendJson(res, 200, { order: orderPublicFields(existing) });
    if (existing.status !== 'pending_payment') return sendJson(res, 409, { error: 'This order is no longer awaiting payment. Start a new checkout from your bag.' });
    if (existing.createdAt < Date.now() - 30 * 60 * 1000) return sendJson(res, 410, { error: 'This checkout session expired. Return to your bag and start checkout again.' });
    const capture = await paypalRequest(`/v2/checkout/orders/${encodeURIComponent(providerId)}/capture`, {
      method: 'POST',
      headers: { 'PayPal-Request-Id': `capture-${providerId}` },
      body: '{}',
    });
    const captures = capture.purchase_units?.flatMap((unit) => unit.payments?.captures ?? []) ?? [];
    if (capture.status !== 'COMPLETED' || !captures.some((entry) => entry.status === 'COMPLETED')) {
      return sendJson(res, 409, { error: 'PayPal has not confirmed this payment. The order remains unpaid.' });
    }
    const saved = await withOrderLock(async () => {
      const orders = await readOrders();
      const index = orders.findIndex((entry) => entry.id === localId && entry.paypalOrderId === providerId);
      if (index < 0 || orders[index].customer?.email !== session.user.email) throw Object.assign(new Error('This order could not be found for your account.'), { status: 404 });
      if (orders[index].paymentStatus === 'paid') return orders[index];
      if (orders[index].status !== 'pending_payment') throw Object.assign(new Error('This order is no longer awaiting payment. Start a new checkout from your bag.'), { status: 409 });
      orders[index] = await applyPaidOrder({ ...orders[index], paypalCaptureId: captures.find((entry) => entry.status === 'COMPLETED')?.id });
      await writeJsonFile(ORDERS_FILE, orders);
      await recordSystemAudit('paypal', 'payment.captured', orders[index].id, { paypalOrderId: providerId });
      return orders[index];
    });
    return sendJson(res, 200, { order: orderPublicFields(saved) });
  }
  if (req.method === 'POST' && pathname === '/api/checkout/cancel') {
    const session = currentSession(req);
    if (!session || session.user.role !== 'customer') return sendJson(res, 401, { error: 'Sign in to update this checkout.' });
    requireSameOrigin(req);
    const body = await readJson(req);
    if (typeof body.orderId !== 'string' || !/^[a-z0-9-]{36}$/i.test(body.orderId)) return sendJson(res, 400, { error: 'The order reference is invalid.' });
    const order = await withOrderLock(async () => {
      const orders = await readOrders();
      const index = orders.findIndex((entry) => entry.id === body.orderId && entry.customer?.email === session.user.email);
      if (index < 0) return null;
      if (orders[index].paymentStatus === 'pending') {
        orders[index] = { ...orders[index], status: 'cancelled', updatedAt: Date.now() };
        await writeJsonFile(ORDERS_FILE, orders);
      }
      return orders[index];
    });
    return order ? sendJson(res, 200, { order: orderPublicFields(order) }) : sendJson(res, 404, { error: 'This order could not be found for your account.' });
  }
  if (req.method === 'GET' && pathname === '/api/catalog-overrides') {
    return sendJson(res, 200, await readCurrentCatalog());
  }
  if (req.method === 'GET' && pathname === '/api/catalog-content') {
    return sendJson(res, 200, await readCatalogContent());
  }
  if (req.method === 'GET' && pathname === '/api/storefront') {
    const promotions = await readPromotions();
    const now = Date.now();
    const activePromotions = promotions.filter((promotion) => promotion.active && (!promotion.startsAt || Date.parse(promotion.startsAt) <= now) && (!promotion.endsAt || Date.parse(promotion.endsAt) > now));
    return sendJson(res, 200, { settings: await readStoreSettings(), promotions: activePromotions });
  }
  if (req.method === 'POST' && pathname === '/api/analytics/visit') {
    const body = await readJson(req);
    const sessionHash = safeSessionHash(body.sessionId);
    if (!sessionHash) return sendJson(res, 400, { error: 'Invalid analytics session.' });
    await recordActivity({ kind: 'visit', sessionHash, path: safePath(body.path), at: Date.now() });
    return sendEmpty(res);
  }
  if (req.method === 'POST' && pathname === '/api/analytics/event') {
    const body = await readJson(req);
    const sessionHash = safeSessionHash(body.sessionId);
    if (!sessionHash || body.type !== 'add_to_bag' || typeof body.slug !== 'string' || !/^[a-z0-9-]{1,100}$/.test(body.slug)) {
      return sendJson(res, 400, { error: 'Invalid analytics event.' });
    }
    await recordActivity({ kind: 'add_to_bag', sessionHash, slug: body.slug, at: Date.now() });
    return sendEmpty(res);
  }
  if (req.method === 'GET' && pathname === '/api/auth/session') {
    const session = currentSession(req);
    return sendJson(res, 200, { authenticated: Boolean(session), user: session?.user ?? null });
  }
  if (req.method === 'POST' && pathname === '/api/auth/admin-invite/validate') {
    if (consumeRateLimit(req, 'admin-invite-validate', 30, 15 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many registration link checks. Try again later.' });
    const body = await readJson(req);
    const token = typeof body?.token === 'string' ? body.token : '';
    if (!/^[a-f0-9]{64}$/i.test(token) || !await isAdminInviteValid(token)) return sendJson(res, 400, { error: 'This admin registration link is invalid or expired. Ask an admin for a new link.' });
    return sendJson(res, 200, { valid: true });
  }
  if (req.method === 'POST' && pathname === '/api/auth/admin-invite/complete') {
    if (consumeRateLimit(req, 'admin-invite-complete', 8, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many registration attempts. Try again later.' });
    const body = await readJson(req);
    const token = typeof body?.token === 'string' ? body.token : '';
    if (!/^[a-f0-9]{64}$/i.test(token)) return sendJson(res, 400, { error: 'This admin registration link is invalid or expired. Ask an admin for a new link.' });
    const fields = validAccountFields({ name: body?.name, email: body?.email, password: body?.password, role: 'admin' }, true);
    if (!fields) return sendJson(res, 400, { error: 'Enter your name, email, and a password of at least 8 characters.' });
    try {
      const user = await redeemAdminInvite(token, fields);
      await recordSystemAudit('admin invitation', 'account.admin_invite.accept', user.email, { role: user.role });
      const safeUser = setSession(res, publicUser(user));
      return sendJson(res, 201, { authenticated: true, user: safeUser });
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500;
      return sendJson(res, status, { error: status === 409 ? error.message : status === 400 ? error.message : 'Could not create the admin account. Ask an admin for a new link.' });
    }
  }
  if (req.method === 'POST' && pathname === '/api/auth/register') {
    if (consumeRateLimit(req, 'register', 8, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many registration attempts. Try again later.' });
    const body = await readJson(req);
    const fields = validAccountFields(body);
    if (!fields) return sendJson(res, 400, { error: 'Enter your name, email, and password.' });
    fields.role = 'customer';
    const user = await addAccount(fields);
    const safeUser = setSession(res, publicUser(user));
    return sendJson(res, 201, { authenticated: true, user: safeUser });
  }
  if (req.method === 'POST' && pathname === '/api/auth/login') {
    if (consumeRateLimit(req, 'customer-login', 8, 15 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many sign-in attempts. Try again later.' });
    const body = await readJson(req);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const user = (await readUsers()).find((entry) => entry.email.toLowerCase() === email);
    if (!user || !await passwordMatches(body?.password, user)) return sendJson(res, 401, { error: 'The email or password is incorrect.' });
    const safeUser = setSession(res, publicUser(user));
    return sendJson(res, 200, { authenticated: true, user: safeUser });
  }
  if (req.method === 'POST' && pathname === '/api/auth/password-reset/request') {
    if (consumeRateLimit(req, 'password-reset-request', 5, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many reset requests. Try again later.' });
    const config = passwordRecoveryConfig();
    if (!config) return sendJson(res, 503, { error: 'Email password recovery is not configured. Contact the store administrator.' });
    const body = await readJson(req);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254) {
      const user = (await readUsers()).find((entry) => entry.email.toLowerCase() === email && STAFF_ROLES.has(entry.role));
      if (user) {
        const token = await issuePasswordReset(user.id);
        const resetUrl = new URL(`/admin?reset=${encodeURIComponent(token)}`, config.appOrigin).toString();
        try {
          if (!await sendPasswordResetEmail(user.email, resetUrl, config)) console.error('Password reset email delivery failed.');
        } catch { console.error('Password reset email delivery failed.'); }
      }
    }
    return sendJson(res, 200, { message: 'If an account exists for that email, a reset link has been sent.' });
  }
  if (req.method === 'POST' && pathname === '/api/auth/password-reset/complete') {
    if (consumeRateLimit(req, 'password-reset-complete', 10, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many reset attempts. Try again later.' });
    const body = await readJson(req);
    const token = typeof body?.token === 'string' ? body.token : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!/^[a-f0-9]{64}$/i.test(token)) return sendJson(res, 400, { error: 'This reset link is invalid or expired. Request a new link.' });
    if (password.length < 8 || password.length > 128) return sendJson(res, 400, { error: 'Use a password between 8 and 128 characters.' });
    try {
      const user = await consumePasswordReset(token, password);
      await recordSystemAudit('email recovery', 'account.password.recover', user.email, { role: user.role });
      for (const [sessionToken, active] of sessions) if (active.user.email === user.email) sessions.delete(sessionToken);
      return sendJson(res, 200, { updated: true });
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500;
      return sendJson(res, status, { error: status === 400 ? error.message : 'The password could not be reset. Request a new link or contact the store administrator.' });
    }
  }
  if (req.method === 'POST' && (pathname === '/api/auth/logout' || pathname === '/api/admin/logout')) {
    const token = readCookies(req).kachi_session;
    if (token) sessions.delete(token);
    clearSessionCookie(res);
    return sendJson(res, 200, { authenticated: false, user: null });
  }
  if (req.method === 'GET' && pathname === '/api/admin/session') {
    const session = staffSession(req);
    return sendJson(res, 200, { authenticated: Boolean(session), user: session?.user ?? null });
  }
  if (req.method === 'POST' && pathname === '/api/admin/login') {
    if (consumeRateLimit(req, 'admin-login', 8, 15 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many sign-in attempts. Try again later.' });
    const body = await readJson(req);
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;
    const bootstrapConfigured = Boolean(username && password);
    const bootstrapMatches = bootstrapConfigured && secureEqual(body?.username, username) && secureEqual(body?.password, password);
    const email = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const account = (await readUsers()).find((entry) => entry.email.toLowerCase() === email && STAFF_ROLES.has(entry.role));
    const accountMatches = account && await passwordMatches(body?.password, account);
    if (!bootstrapConfigured && !(await readUsers()).some((entry) => entry.role === 'admin')) {
      return sendJson(res, 503, { error: 'Set ADMIN_USERNAME and ADMIN_PASSWORD in .env to create the first admin account.' });
    }
    if (!bootstrapMatches && !accountMatches) return sendJson(res, 401, { error: 'The username/email or password is incorrect.' });
    const safeUser = bootstrapMatches
      ? { name: 'Store administrator', email: username, role: 'admin' }
      : publicUser(account);
    setSession(res, safeUser);
    return sendJson(res, 200, { authenticated: true, user: safeUser });
  }
  if (pathname.startsWith('/api/admin/')) {
    const session = staffSession(req);
    if (!session) return sendJson(res, 401, { error: 'Sign in to use the admin dashboard.' });
    if (pathname.startsWith('/api/admin/accounts') && !hasRole(session, ['admin'])) return sendJson(res, 403, { error: 'Only admins can manage accounts.' });
    if (['/api/admin/analytics', '/api/admin/analytics.csv'].includes(pathname) && !hasRole(session, ['admin', 'analyst'])) return sendJson(res, 403, { error: 'Your account cannot view analytics.' });
    if (pathname.startsWith('/api/admin/reviews') && !hasRole(session, ['admin', 'editor'])) return sendJson(res, 403, { error: 'Your account cannot moderate product reviews.' });
    if ((pathname === '/api/admin/products' || pathname.startsWith('/api/admin/products/')) && !hasRole(session, ['admin', 'editor'])) return sendJson(res, 403, { error: 'Your account cannot edit products.' });
    if (pathname.startsWith('/api/admin/categories') && !hasRole(session, ['admin', 'editor'])) return sendJson(res, 403, { error: 'Your account cannot edit categories.' });
    if (pathname === '/api/admin/upload' && !hasRole(session, ['admin', 'editor'])) return sendJson(res, 403, { error: 'Your account cannot upload media.' });
    if (pathname === '/api/admin/settings' && req.method !== 'GET' && !hasRole(session, ['admin', 'editor'])) return sendJson(res, 403, { error: 'Your account cannot edit store settings.' });
    if (pathname === '/api/admin/promotions' && req.method !== 'GET' && !hasRole(session, ['admin', 'editor'])) return sendJson(res, 403, { error: 'Your account cannot edit promotions.' });
    if (pathname.startsWith('/api/admin/orders') && !hasRole(session, ['admin', 'fulfillment'])) return sendJson(res, 403, { error: 'Your account cannot manage orders.' });
    if (pathname === '/api/admin/audit' && !hasRole(session, ['admin', 'analyst'])) return sendJson(res, 403, { error: 'Your account cannot view the audit history.' });
    if (req.method === 'GET' && pathname === '/api/admin/accounts') {
      const accounts = (await readUsers()).map(publicUser).sort((a, b) => b.createdAt - a.createdAt);
      return sendJson(res, 200, { accounts });
    }
    if (req.method === 'POST' && pathname === '/api/admin/accounts/invite') {
      if (consumeRateLimit(req, 'admin-invite-create', 10, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many admin invites. Try again later.' });
      const appOrigin = adminInviteAppOrigin(req);
      const invite = await createAdminInvite();
      const url = new URL(`/admin?register=${encodeURIComponent(invite.token)}`, appOrigin).toString();
      await recordAudit(req, 'account.admin_invite.create', 'temporary admin registration link', { expiresAt: invite.expiresAt });
      return sendJson(res, 201, { url, expiresAt: invite.expiresAt });
    }
    if (req.method === 'POST' && pathname === '/api/admin/accounts') {
      if (consumeRateLimit(req, 'admin-account-create', 30, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many accounts have been created. Try again later.' });
      const body = await readJson(req);
      const fields = validAccountFields(body, true);
      if (!fields) return sendJson(res, 400, { error: 'Enter a name, email, password, and account role.' });
      const user = await addAccount(fields);
      await recordAudit(req, 'account.create', user.email, { role: user.role });
      return sendJson(res, 201, { account: publicUser(user) });
    }
    const accountPasswordMatch = pathname.match(/^\/api\/admin\/accounts\/([a-z0-9-]{36})\/password$/i);
    if (accountPasswordMatch && req.method === 'POST') {
      if (consumeRateLimit(req, 'admin-password-reset', 10, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many password resets. Try again later.' });
      const body = await readJson(req);
      const password = typeof body?.password === 'string' ? body.password : '';
      if (password.length < 8 || password.length > 128) return sendJson(res, 400, { error: 'Use a password between 8 and 128 characters.' });
      const target = await resetAccountPassword(accountPasswordMatch[1], password);
      await recordAudit(req, 'account.password.reset', target.email, { role: target.role });
      for (const [token, active] of sessions) if (active.user.email === target.email) sessions.delete(token);
      const signedOut = target.email === session.user.email;
      if (signedOut) clearSessionCookie(res);
      return sendJson(res, 200, { updated: true, signedOut });
    }
    const accountMatch = pathname.match(/^\/api\/admin\/accounts\/([a-z0-9-]{36})$/i);
    if (accountMatch && req.method === 'PATCH') {
      const body = await readJson(req);
      if (!body || typeof body !== 'object' || Array.isArray(body) || !['customer', ...STAFF_ROLES].includes(body.role)) return sendJson(res, 400, { error: 'Choose a valid account role.' });
      const users = await readUsers();
      const index = users.findIndex((user) => user.id === accountMatch[1]);
      if (index < 0) return sendJson(res, 404, { error: 'Account not found.' });
      const previous = users[index];
      if (previous.email === session.user.email) return sendJson(res, 409, { error: 'You cannot change your own account role.' });
      if (previous.role === 'admin' && body.role !== 'admin' && !(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) && users.filter((user) => user.role === 'admin').length <= 1) {
        return sendJson(res, 409, { error: 'Keep at least one admin account or configure bootstrap admin credentials before changing this role.' });
      }
      users[index] = { ...previous, role: body.role };
      await writeUsers(users);
      for (const [token, active] of sessions) if (active.user.email === previous.email) sessions.delete(token);
      await recordAudit(req, 'account.role.update', previous.email, { from: previous.role, to: body.role });
      return sendJson(res, 200, { account: publicUser(users[index]) });
    }
    if (accountMatch && req.method === 'DELETE') {
      const users = await readUsers();
      const target = users.find((user) => user.id === accountMatch[1]);
      if (!target) return sendJson(res, 404, { error: 'Account not found.' });
      if (target.email === session.user.email) return sendJson(res, 409, { error: 'You cannot remove your own account.' });
      if (target.role === 'admin' && !(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD) && users.filter((user) => user.role === 'admin').length <= 1) {
        return sendJson(res, 409, { error: 'Keep at least one admin account or configure bootstrap admin credentials before removing this account.' });
      }
      await writeUsers(users.filter((user) => user.id !== target.id));
      for (const [token, active] of sessions) if (active.user.email === target.email) sessions.delete(token);
      await recordAudit(req, 'account.remove', target.email, { role: target.role });
      return sendJson(res, 200, { removed: true });
    }
    if (req.method === 'GET' && pathname === '/api/admin/settings') return sendJson(res, 200, await readStoreSettings());
    if (req.method === 'PATCH' && pathname === '/api/admin/settings') {
      const body = await readJson(req);
      const settings = validateSettingsPatch(body, await readStoreSettings());
      await writeJsonFile(SETTINGS_FILE, settings);
      await recordAudit(req, 'settings.update', 'store', { fields: Object.keys(body) });
      return sendJson(res, 200, settings);
    }
    if (req.method === 'GET' && pathname === '/api/admin/promotions') return sendJson(res, 200, { promotions: await readPromotions() });
    if (req.method === 'PUT' && pathname === '/api/admin/promotions') {
      const body = await readJson(req);
      const promotions = validatePromotions(body, await readPromotions());
      await writeJsonFile(PROMOTIONS_FILE, promotions);
      await recordAudit(req, 'promotions.update', 'promotions', { count: promotions.length });
      return sendJson(res, 200, { promotions });
    }
    if (req.method === 'GET' && pathname === '/api/admin/audit') return sendJson(res, 200, { events: await readAudit() });
    if (req.method === 'GET' && pathname === '/api/admin/reviews') {
      const reviews = (await readReviews()).sort((a, b) => b.createdAt - a.createdAt);
      return sendJson(res, 200, { reviews: reviews.map((review) => ({ ...publicReview(review), status: review.status })) });
    }
    const reviewMatch = pathname.match(/^\/api\/admin\/reviews\/([a-z0-9-]{36})$/i);
    if (req.method === 'PATCH' && reviewMatch) {
      if (!hasRole(session, ['admin', 'editor'])) return sendJson(res, 403, { error: 'Only admins and editors can approve product reviews.' });
      const body = await readJson(req);
      if (!['pending', 'approved', 'rejected'].includes(body.status)) return sendJson(res, 400, { error: 'Choose a valid review status.' });
      const review = await withReviewLock(async () => {
        const reviews = await readReviews();
        const index = reviews.findIndex((entry) => entry.id === reviewMatch[1]);
        if (index < 0) return null;
        reviews[index] = { ...reviews[index], status: body.status, reviewedAt: Date.now(), reviewedBy: session.user.email };
        await writeJsonFile(REVIEWS_FILE, reviews);
        await recordAudit(req, 'review.moderate', reviews[index].id, { productSlug: reviews[index].productSlug, status: body.status });
        return reviews[index];
      });
      return review ? sendJson(res, 200, { review: { ...publicReview(review), status: review.status } }) : sendJson(res, 404, { error: 'Review not found.' });
    }
    if (req.method === 'DELETE' && reviewMatch) {
      if (!hasRole(session, ['admin', 'editor'])) return sendJson(res, 403, { error: 'Only admins and editors can remove product reviews.' });
      const removed = await withReviewLock(async () => {
        const reviews = await readReviews();
        const review = reviews.find((entry) => entry.id === reviewMatch[1]);
        if (!review) return null;
        await writeJsonFile(REVIEWS_FILE, reviews.filter((entry) => entry.id !== review.id));
        await recordAudit(req, 'review.remove', review.id, { productSlug: review.productSlug });
        return review;
      });
      return removed ? sendJson(res, 200, { removed: true }) : sendJson(res, 404, { error: 'Review not found.' });
    }
    if (req.method === 'GET' && pathname === '/api/admin/orders') {
      const orders = await readOrders();
      return sendJson(res, 200, { orders: orders.sort((a, b) => b.createdAt - a.createdAt).map(orderPublicFields) });
    }
    const refundMatch = pathname.match(/^\/api\/admin\/orders\/([a-z0-9-]{8,80})\/refund$/i);
    if (req.method === 'POST' && refundMatch) {
      if (!hasRole(session, ['admin'])) return sendJson(res, 403, { error: 'Only an admin can issue a PayPal refund.' });
      const orders = await readOrders();
      const order = orders.find((entry) => entry.id === refundMatch[1]);
      if (!order) return sendJson(res, 404, { error: 'Order not found.' });
      if (order.paymentStatus !== 'paid' || !order.paypalCaptureId) return sendJson(res, 409, { error: 'This order has no confirmed PayPal payment to refund.' });
      const refund = await paypalRequest(`/v2/payments/captures/${encodeURIComponent(order.paypalCaptureId)}/refund`, {
        method: 'POST',
        headers: { 'PayPal-Request-Id': `refund-${order.paypalCaptureId}` },
        body: JSON.stringify({}),
      });
      if (!['COMPLETED', 'PENDING'].includes(refund.status)) return sendJson(res, 502, { error: 'PayPal did not confirm the refund. Review the PayPal account before retrying.' });
      const updated = await withOrderLock(async () => {
        const latest = await readOrders();
        const index = latest.findIndex((entry) => entry.id === order.id);
        if (index < 0) throw Object.assign(new Error('Order not found.'), { status: 404 });
        latest[index] = { ...latest[index], paymentStatus: refund.status === 'COMPLETED' ? 'refunded' : 'refund_pending', ...(refund.status === 'COMPLETED' ? { status: 'refunded' } : {}), paypalRefundId: refund.id, updatedAt: Date.now() };
        await writeJsonFile(ORDERS_FILE, latest);
        await recordAudit(req, 'order.refund', order.id, { providerStatus: refund.status });
        return latest[index];
      });
      return sendJson(res, 200, { order: orderPublicFields(updated), refundStatus: refund.status });
    }
    const orderMatch = pathname.match(/^\/api\/admin\/orders\/([a-z0-9-]{8,80})$/i);
    if (req.method === 'PATCH' && orderMatch) {
      const body = await readJson(req);
      const orders = await readOrders();
      const orderIndex = orders.findIndex((order) => order.id === orderMatch[1]);
      if (orderIndex < 0) return sendJson(res, 404, { error: 'Order not found.' });
      const order = { ...orders[orderIndex] };
      if ('status' in body) {
        const allowedStatuses = ['pending_payment', 'processing', 'packed', 'shipped', 'delivered', 'cancelled'];
        if (!allowedStatuses.includes(body.status)) return sendJson(res, 400, { error: 'Choose a valid order status.' });
        if (order.status === 'cancelled' && body.status !== 'cancelled') return sendJson(res, 409, { error: 'A cancelled checkout cannot be reopened. Start a new checkout from the customer bag.' });
        if (order.paymentStatus !== 'paid' && !['pending_payment', 'cancelled'].includes(body.status)) return sendJson(res, 409, { error: 'Only a PayPal-confirmed order can move into fulfillment.' });
        if (order.paymentStatus === 'paid' && ['pending_payment', 'cancelled'].includes(body.status)) return sendJson(res, 409, { error: 'Refund a paid order through PayPal before cancelling it.' });
        order.status = body.status;
      }
      if ('trackingNumber' in body) {
        if (typeof body.trackingNumber !== 'string' || body.trackingNumber.length > 120) return sendJson(res, 400, { error: 'Tracking number must be 120 characters or fewer.' });
        order.trackingNumber = body.trackingNumber.trim();
      }
      if ('paymentStatus' in body) return sendJson(res, 400, { error: 'Payment status is updated from PayPal only.' });
      order.updatedAt = Date.now();
      orders[orderIndex] = order;
      await writeJsonFile(ORDERS_FILE, orders);
      await recordAudit(req, 'order.update', order.id, { status: order.status, paymentStatus: order.paymentStatus });
      return sendJson(res, 200, { order });
    }
    if (req.method === 'GET' && pathname === '/api/admin/analytics') {
      const days = [7, 30, 90].includes(Number(url.searchParams.get('days'))) ? Number(url.searchParams.get('days')) : 30;
      const from = Date.now() - (days - 1) * 24 * 60 * 60 * 1000;
      const salesOrders = (await readOrders()).filter((order) => order.createdAt >= from);
      const revenue = new Map();
      for (const order of salesOrders) {
        if (order.paymentStatus !== 'paid') continue;
        revenue.set(order.currency, (revenue.get(order.currency) ?? 0) + Number(order.total));
      }
      const summary = analyticsSummary(await readActivity(), days);
      return sendJson(res, 200, {
        ...summary,
        sales: {
          orders: salesOrders.length,
          paidOrders: salesOrders.filter((order) => order.paymentStatus === 'paid').length,
          revenueByCurrency: [...revenue].map(([currency, total]) => ({ currency, total: roundMoney(total) })),
        },
      });
    }
    if (req.method === 'GET' && pathname === '/api/admin/analytics.csv') {
      const days = [7, 30, 90].includes(Number(url.searchParams.get('days'))) ? Number(url.searchParams.get('days')) : 30;
      const from = Date.now() - (days - 1) * 24 * 60 * 60 * 1000;
      const rows = (await readActivity()).filter((row) => row.at >= from);
      const csv = [
        ['timestamp', 'activity', 'path', 'product'].map(csvCell).join(','),
        ...rows.map((row) => [new Date(row.at).toISOString(), row.kind, row.path, row.slug].map(csvCell).join(',')),
      ].join('\r\n');
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="kachi-activity-${days}-days.csv"`, 'Cache-Control': 'no-store' });
      return res.end(csv);
    }
    if (req.method === 'POST' && pathname === '/api/admin/categories') {
      if (consumeRateLimit(req, 'catalog-category-create', 30, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many categories created. Try again later.' });
      const body = await readJson(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return sendJson(res, 400, { error: 'Enter valid category details.' });
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const blurb = typeof body.blurb === 'string' ? body.blurb.trim() : '';
      const slug = catalogSlug(body.slug || name);
      const color = body.color === undefined ? '#cdb892' : body.color;
      const primary = body.primary === undefined ? false : body.primary;
      const parentSlug = typeof body.parentSlug === 'string' ? body.parentSlug.trim() : '';
      if (!name || name.length > 80 || !slug || slug.length > 100 || (body.slug && !/^[a-z0-9-]{1,100}$/.test(body.slug)) || blurb.length > 240 || typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color) || typeof primary !== 'boolean') {
        return sendJson(res, 400, { error: 'Enter a category name, short description, and valid color.' });
      }
      const category = await withCatalogContentLock(async () => {
        const content = await readCatalogContent();
        if (BUILTIN_CATEGORY_SLUGS.has(slug) || content.categories.some((entry) => entry.slug === slug)) return null;
        if (parentSlug && (BUILTIN_CHILD_CATEGORY_SLUGS.has(parentSlug) || !(BUILTIN_CATEGORY_SLUGS.has(parentSlug) || content.categories.some((entry) => entry.slug === parentSlug && !entry.parentSlug)))) {
          throw Object.assign(new Error('Choose an existing main category as the parent.'), { status: 400 });
        }
        const created = { slug, name, blurb, color, primary, ...(parentSlug ? { parentSlug } : {}) };
        await writeCatalogContent({ ...content, categories: [...content.categories, created] });
        if (primary) {
          const settings = await readStoreSettings();
          const featuredCategories = [...new Set([...(settings.homepage?.featuredCategories ?? []), slug])];
          await writeJsonFile(SETTINGS_FILE, { ...settings, homepage: { ...settings.homepage, featuredCategories } });
        }
        return created;
      });
      if (!category) return sendJson(res, 409, { error: 'A category with that name already exists. Choose a different name.' });
      await recordAudit(req, 'category.create', category.slug, { name: category.name });
      return sendJson(res, 201, { category });
    }
    if (req.method === 'POST' && pathname === '/api/admin/products') {
      if (consumeRateLimit(req, 'catalog-product-create', 60, 60 * 60 * 1000)) return sendJson(res, 429, { error: 'Too many products created. Try again later.' });
      const body = await readJson(req);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return sendJson(res, 400, { error: 'Enter valid product details.' });
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const sku = typeof body.sku === 'string' ? body.sku.trim() : '';
      const categorySlug = typeof body.category === 'string' ? body.category.trim() : '';
      const short = typeof body.short === 'string' ? body.short.trim() : '';
      const description = typeof body.description === 'string' && body.description.trim() ? body.description.trim() : short;
      const price = Number(body.price);
      const inventoryQty = Number(body.inventoryQty);
      const slug = catalogSlug(name);
      const image = body.image === null || body.image === '' || body.image === undefined ? undefined : body.image;
      const video = body.video === null || body.video === '' || body.video === undefined ? undefined : body.video;
      const images = body.images === undefined ? [] : body.images;
      const variants = body.variants === undefined ? ['Default'] : body.variants;
      const features = body.features === undefined ? [] : body.features;
      const keywords = body.keywords === undefined ? [name.toLowerCase()] : body.keywords;
      const compareAt = body.compareAt === null || body.compareAt === '' || body.compareAt === undefined ? undefined : Number(body.compareAt);
      const seoTitle = typeof body.seoTitle === 'string' && body.seoTitle.trim() ? body.seoTitle.trim() : `${name} | KACHI`;
      const seoDescription = typeof body.seoDescription === 'string' && body.seoDescription.trim() ? body.seoDescription.trim() : short;
      const imageAlt = typeof body.imageAlt === 'string' ? body.imageAlt.trim() : `${name} product photo`;
      const inStock = body.inStock === undefined ? inventoryQty > 0 : body.inStock;
      const featured = body.featured === undefined ? false : body.featured;
      const published = body.published === undefined ? true : body.published;
      if (!name || name.length > 120 || !slug || !sku || sku.length > 80 || !/^[a-z0-9-]{1,100}$/.test(categorySlug) || !short || short.length > 400 || description.length > 8000 || !Number.isFinite(price) || price < 0 || price > 1000000 || !Number.isInteger(inventoryQty) || inventoryQty < 0 || inventoryQty > 1000000 || (compareAt !== undefined && (!Number.isFinite(compareAt) || compareAt < 0 || compareAt > 1000000)) || !Array.isArray(variants) || variants.length < 1 || variants.length > 50 || variants.some((value) => typeof value !== 'string' || value.length > 240) || variants.every((value) => !value.trim()) || !Array.isArray(features) || features.length > 50 || features.some((value) => typeof value !== 'string' || value.length > 240) || !Array.isArray(keywords) || keywords.length > 50 || keywords.some((value) => typeof value !== 'string' || value.length > 240) || !Array.isArray(images) || images.length > 8 || images.some((value) => !isUploadUrl(value)) || (image !== undefined && !isUploadUrl(image)) || (video !== undefined && !isUploadUrl(video)) || imageAlt.length > 240 || seoTitle.length > 160 || seoDescription.length > 320 || typeof inStock !== 'boolean' || typeof featured !== 'boolean' || typeof published !== 'boolean') {
        return sendJson(res, 400, { error: 'Check the product name, SKU, category, description, price, inventory, and uploaded media.' });
      }
      const result = await withCatalogContentLock(async () => {
        const content = await readCatalogContent();
        const catalog = await readCatalog();
        const categories = [...BUILTIN_CATEGORY_SLUGS, ...content.categories.map((entry) => entry.slug)];
        if (!categories.includes(categorySlug)) return { error: 'Choose an existing category before saving this product.', status: 400 };
        if (BUILTIN_PRODUCT_SLUGS.has(slug) || content.products.some((entry) => entry.slug === slug) || (Object.hasOwn(catalog, slug) && !REMOVED_SAMPLE_SLUGS.has(slug))) return { error: 'A product with that name already exists. Choose a different name.', status: 409 };
        const normalizedSku = sku.toLowerCase();
        if (BUILTIN_SKUS.has(sku.toUpperCase()) || content.products.some((entry) => String(entry.sku).toLowerCase() === normalizedSku)) return { error: 'That SKU is already in use. Enter a unique SKU.', status: 409 };
        const settings = await readStoreSettings();
        const product = {
          slug, name, category: categorySlug, short, description, features: features.map((value) => value.trim()).filter(Boolean),
          price: Math.round(price * 100) / 100, priceVerified: price > 0, ...(compareAt === undefined ? {} : { compareAt: Math.round(compareAt * 100) / 100 }),
          sku, variants: variants.map((value) => value.trim()).filter(Boolean), inStock, inventoryQty,
          specs: [], shipping: 'Delivery estimates by destination appear here once shipping rates are configured.', returns: settings.returnsPolicy,
          seoTitle, seoDescription, keywords: keywords.map((value) => value.trim()).filter(Boolean), featured, published,
          ...(image === undefined ? {} : { image }), images: [...new Set(images)], imageAlt: imageAlt || `${name} product photo`, ...(video === undefined ? {} : { video }),
        };
        if (REMOVED_SAMPLE_SLUGS.has(slug) && Object.hasOwn(catalog, slug)) {
          delete catalog[slug];
          await writeCatalog(catalog);
        }
        await writeCatalogContent({ ...content, products: [...content.products, product] });
        return { product };
      });
      if ('error' in result) return sendJson(res, result.status, { error: result.error });
      await recordAudit(req, 'product.create', result.product.slug, { name: result.product.name, category: result.product.category });
      return sendJson(res, 201, { product: result.product });
    }
    if (req.method === 'POST' && pathname === '/api/admin/upload') return uploadMedia(req, res, url);
    const productMatch = pathname.match(/^\/api\/admin\/products\/([a-z0-9-]{1,100})$/);
    if (req.method === 'PATCH' && productMatch) {
      if (REMOVED_SAMPLE_SLUGS.has(productMatch[1]) && !(await readCatalogContent()).products.some((product) => product.slug === productMatch[1])) {
        return sendJson(res, 404, { error: 'Product not found.' });
      }
      const body = await readJson(req);
      const catalog = await readCatalog();
      const current = catalog[productMatch[1]] && typeof catalog[productMatch[1]] === 'object' ? catalog[productMatch[1]] : {};
      const next = { ...current };
      if ('price' in body) {
        const price = Number(body.price);
        if (!Number.isFinite(price) || price < 0 || price > 1000000) return sendJson(res, 400, { error: 'Enter a valid price from 0 to 1,000,000.' });
        next.price = Math.round(price * 100) / 100;
      }
      for (const field of ['image', 'video']) {
        if (!(field in body)) continue;
        if (body[field] === null || body[field] === '') next[field] = null;
        else if (typeof body[field] === 'string' && body[field].startsWith('/uploads/') && !body[field].includes('..')) next[field] = body[field];
        else return sendJson(res, 400, { error: `Invalid ${field} URL.` });
      }
      if ('images' in body) {
        if (!Array.isArray(body.images) || body.images.length > 8 || body.images.some((image) => !isUploadUrl(image))) return sendJson(res, 400, { error: 'Product galleries can contain up to 8 uploaded images.' });
        next.images = [...new Set(body.images)];
      }
      if ('imageAlt' in body) {
        if (typeof body.imageAlt !== 'string' || body.imageAlt.length > 240) return sendJson(res, 400, { error: 'Image description must be 240 characters or fewer.' });
        next.imageAlt = body.imageAlt.trim();
      }
      const stringLimits = { name: 120, short: 400, description: 8000, sku: 80, seoTitle: 160, seoDescription: 320, shipping: 2000, returns: 3000 };
      for (const [field, maxLength] of Object.entries(stringLimits)) {
        if (!(field in body)) continue;
        if (typeof body[field] !== 'string' || body[field].length > maxLength || (field === 'name' && !body[field].trim())) return sendJson(res, 400, { error: `Enter a valid ${field}.` });
        next[field] = body[field].trim();
      }
      if ('category' in body) {
        if (typeof body.category !== 'string' || !/^[a-z0-9-]{1,100}$/.test(body.category)) return sendJson(res, 400, { error: 'Choose a valid category.' });
        next.category = body.category;
      }
      for (const field of ['inStock', 'published', 'featured']) {
        if (!(field in body)) continue;
        if (typeof body[field] !== 'boolean') return sendJson(res, 400, { error: `Invalid ${field} value.` });
        next[field] = body[field];
      }
      if ('inventoryQty' in body) {
        const quantity = Number(body.inventoryQty);
        if (!Number.isInteger(quantity) || quantity < 0 || quantity > 1000000) return sendJson(res, 400, { error: 'Inventory must be a whole number from 0 to 1,000,000.' });
        next.inventoryQty = quantity;
        if (!('inStock' in body)) next.inStock = quantity > 0;
      }
      if ('compareAt' in body) {
        if (body.compareAt === null || body.compareAt === '') delete next.compareAt;
        else {
          const compareAt = Number(body.compareAt);
          if (!Number.isFinite(compareAt) || compareAt < 0 || compareAt > 1000000) return sendJson(res, 400, { error: 'Enter a valid compare-at price.' });
          next.compareAt = Math.round(compareAt * 100) / 100;
        }
      }
      for (const field of ['features', 'variants', 'keywords']) {
        if (!(field in body)) continue;
        if (!Array.isArray(body[field]) || body[field].length > 50 || body[field].some((value) => typeof value !== 'string' || value.length > 240)) return sendJson(res, 400, { error: `Enter a valid list for ${field}.` });
        next[field] = body[field].map((value) => value.trim()).filter(Boolean);
      }
      catalog[productMatch[1]] = next;
      await writeCatalog(catalog);
      await recordAudit(req, 'product.update', productMatch[1], { fields: Object.keys(body) });
      return sendJson(res, 200, { slug: productMatch[1], product: next });
    }
  }
  return sendJson(res, 404, { error: 'API route not found.' });
}

const contentTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.ico': 'image/x-icon',
};

async function serveFile(req, res, filepath) {
  try {
    const isRemoteUpload = usesRemoteDataStore && filepath.startsWith(`${UPLOAD_DIR}${path.sep}`);
    const info = isRemoteUpload ? await statDataFile(filepath) : await fsStat(filepath);
    if (!info.isFile()) return false;
    const contentType = contentTypes[path.extname(filepath).toLowerCase()] ?? 'application/octet-stream';
    const headers = {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': path.basename(filepath) === 'index.html' ? 'no-cache' : 'public, max-age=3600',
    };
    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || info.size === 0) {
        res.writeHead(416, { ...headers, 'Content-Range': `bytes */${info.size}` });
        res.end();
        return true;
      }
      const suffixLength = match[1] ? null : Number(match[2]);
      const start = suffixLength === null ? Number(match[1]) : Math.max(0, info.size - suffixLength);
      const end = suffixLength === null
        ? (match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1)
        : info.size - 1;
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= info.size || start > end) {
        res.writeHead(416, { ...headers, 'Content-Range': `bytes */${info.size}` });
        res.end();
        return true;
      }
      res.writeHead(206, {
        ...headers,
        'Accept-Ranges': 'bytes',
        'Content-Range': `bytes ${start}-${end}/${info.size}`,
        'Content-Length': end - start + 1,
      });
      if (req.method === 'HEAD') res.end();
      else if (isRemoteUpload) {
        const content = await readDataFile(filepath);
        res.end(content.subarray(start, end + 1));
      } else createReadStream(filepath, { start, end }).pipe(res);
      return true;
    }
    res.writeHead(200, {
      ...headers,
      ...(contentType.startsWith('video/') ? { 'Accept-Ranges': 'bytes' } : {}),
      'Content-Length': info.size,
    });
    if (req.method === 'HEAD') res.end();
    else if (isRemoteUpload) res.end(await readDataFile(filepath));
    else createReadStream(filepath).pipe(res);
    return true;
  } catch { return false; }
}

const server = createServer(async (req, res) => {
  try {
    if (usesRemoteDataStore && process.env.TRUST_PROXY === 'cloudflare') {
      const forwardedHost = req.headers['x-forwarded-host'];
      if (typeof forwardedHost === 'string' && /^[a-z0-9.-]+(?::\d+)?$/i.test(forwardedHost)) {
        setStorageOrigin(`https://${forwardedHost}`);
      }
    }
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (url.pathname.startsWith('/uploads/')) {
      const filename = path.basename(decodeURIComponent(url.pathname.slice('/uploads/'.length)));
      if (!filename || filename.includes('..')) return sendJson(res, 400, { error: 'Invalid upload path.' });
      if (await serveFile(req, res, path.join(UPLOAD_DIR, filename))) return;
      return sendJson(res, 404, { error: 'Media file not found.' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Method not allowed.' });
    const decodedPath = decodeURIComponent(url.pathname);
    const candidate = path.resolve(DIST_DIR, `.${decodedPath}`);
    if (candidate.startsWith(`${DIST_DIR}${path.sep}`) && await serveFile(req, res, candidate)) return;
    if (await serveFile(req, res, path.join(DIST_DIR, 'index.html'))) return;
    return sendJson(res, 503, { error: 'Production build not found. Run npm run build first.' });
  } catch (error) {
    console.error('Request failed:', error);
    if (!res.headersSent) sendJson(res, error.status ?? 500, { error: error.status ? error.message : 'Server error.' });
    else res.destroy();
  }
});

const port = Number(process.env.API_PORT || (process.env.NODE_ENV === 'production' ? 4173 : 8787));
const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
server.listen(port, host, () => console.log(`KACHI server listening on port ${port}`));
let lastPruneDate = new Date().toISOString().slice(0, 10);
server.on('request', async () => {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== lastPruneDate) {
    lastPruneDate = today;
    await pruneActivity();
  }
});
