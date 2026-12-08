/**
 * My Personality Profile - GitHub storage API
 * Deploy as a Cloudflare Worker. Keep GITHUB_TOKEN, ADMIN_PASSWORD and
 * SESSION_SECRET in Worker secrets, never in the GitHub Pages frontend.
 */
const SYSTEM_IDS = new Set([
  'socionics', 'instinctual-variant', 'tritype-enneagram', 'psychosophy',
  'amatorics', 'sexoristics', 'rhetoristics', 'percy-jackson-cabin',
  'four-temperaments', 'delfa', 'big-five', 'moral-alignment', 'mbti',
  'life-path', 'zodiac', 'destiny-matrix', 'natal-chart', 'shio'
]);

const encoder = new TextEncoder();

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {})
  });
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = env.ALLOWED_ORIGIN || '';
  const headers = {
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400'
  };
  if (origin && allowed && origin === allowed) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function toBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(value) {
  const binary = atob(String(value || '').replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function base64Url(bytes) {
  return toBase64(new Uint8Array(bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function signToken(payload, secret) {
  const encoded = base64Url(encoder.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(encoded));
  return encoded + '.' + base64Url(signature);
}

function decodeBase64Url(value) {
  const normalized = String(value).replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return fromBase64(padded);
}

async function verifyToken(token, secret) {
  if (!token || !secret) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  let payload;
  try { payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0]))); } catch (_) { return false; }
  const expected = await signToken(payload, secret).catch(() => '');
  if (!expected || expected !== token) return false;
  return payload && payload.scope === 'admin' && Number(payload.exp) > Math.floor(Date.now() / 1000);
}

function slug(value) {
  return String(value || 'result').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'result';
}

function safeDatabasePath(value) {
  const path = String(value || '').replace(/^\.\//, '').replace(/^\//, '');
  if (!path.startsWith('database/') || path.includes('..') || path.includes('\\')) return '';
  return path;
}

function githubBase(env) {
  const owner = String(env.GITHUB_OWNER || '').trim();
  const repo = String(env.GITHUB_REPO || '').trim();
  if (!owner || !repo || !env.GITHUB_TOKEN || !env.GITHUB_BRANCH) throw new Error('Konfigurasi GitHub Worker belum lengkap.');
  return `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}

async function githubRequest(env, path, options) {
  const response = await fetch(githubBase(env) + path, {
    method: (options && options.method) || 'GET',
    headers: Object.assign({
      'Accept': 'application/vnd.github+json',
      'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'My-Personality-Profile-GitHub-Pages'
    }, (options && options.headers) || {}),
    body: options && options.body ? JSON.stringify(options.body) : undefined
  });
  const raw = await response.text();
  let payload = {};
  try { payload = raw ? JSON.parse(raw) : {}; } catch (_) { payload = { message: raw }; }
  if (!response.ok) {
    const error = new Error(payload.message || `GitHub API error (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

async function readManifest(env) {
  const branch = encodeURIComponent(env.GITHUB_BRANCH);
  try {
    const file = await githubRequest(env, `/contents/database/manifest.json?ref=${branch}`);
    const bytes = fromBase64(file.content || '');
    const content = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(content);
    if (!parsed.results || typeof parsed.results !== 'object') parsed.results = {};
    return parsed;
  } catch (error) {
    if (error.status === 404) return { version: 1, results: {} };
    throw error;
  }
}

async function createBlob(env, bytes) {
  const created = await githubRequest(env, '/git/blobs', {
    method: 'POST',
    body: { content: toBase64(bytes), encoding: 'base64' }
  });
  return created.sha;
}

async function commitFiles(env, changes, message) {
  const branch = encodeURIComponent(env.GITHUB_BRANCH);
  const ref = await githubRequest(env, `/git/ref/heads/${branch}`);
  const parentSha = ref.object && ref.object.sha;
  if (!parentSha) throw new Error('Branch GitHub tidak ditemukan. Pastikan repository sudah memiliki commit awal.');
  const parent = await githubRequest(env, `/git/commits/${parentSha}`);
  const baseTree = parent.tree && parent.tree.sha;
  if (!baseTree) throw new Error('Tree GitHub tidak dapat dibaca.');

  const entries = [];
  for (const [path, item] of changes.entries()) {
    if (item.delete) {
      entries.push({ path, mode: '100644', type: 'blob', sha: null });
    } else {
      const blobSha = await createBlob(env, item.bytes);
      entries.push({ path, mode: '100644', type: 'blob', sha: blobSha });
    }
  }

  const tree = await githubRequest(env, '/git/trees', {
    method: 'POST',
    body: { base_tree: baseTree, tree: entries }
  });
  const commit = await githubRequest(env, '/git/commits', {
    method: 'POST',
    body: { message, tree: tree.sha, parents: [parentSha] }
  });
  await githubRequest(env, `/git/refs/heads/${branch}`, {
    method: 'PATCH',
    body: { sha: commit.sha, force: false }
  });
  return commit.sha;
}

async function requireAdmin(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  return verifyToken(token, env.SESSION_SECRET);
}

async function handleLogin(request, env) {
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return json({ error: 'ADMIN_PASSWORD dan SESSION_SECRET belum diatur di Cloudflare Worker.' }, 500);
  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Request login tidak valid.' }, 400); }
  if (typeof body.password !== 'string' || body.password !== env.ADMIN_PASSWORD) return json({ error: 'Password tidak sesuai.' }, 401);
  const token = await signToken({ scope: 'admin', exp: Math.floor(Date.now() / 1000) + 6 * 60 * 60 }, env.SESSION_SECRET);
  return json({ ok: true, token, expiresIn: 21600 });
}

async function handleSave(request, env) {
  if (!(await requireAdmin(request, env))) return json({ error: 'Sesi admin tidak valid atau sudah berakhir. Silakan login kembali.' }, 401);
  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Data yang dikirim tidak valid.' }, 400); }
  const systemId = String(body.systemId || '');
  if (!SYSTEM_IDS.has(systemId)) return json({ error: 'Sistem personality tidak dikenal.' }, 400);

  const manifest = await readManifest(env);
  const previous = manifest.results[systemId] || null;
  const changes = new Map();

  if (body.delete === true) {
    if (!previous) return json({ error: 'Belum ada hasil yang dapat dihapus.' }, 404);
    const oldTextPath = `database/${systemId}/${slug(previous.result || systemId)}.txt`;
    changes.set(oldTextPath, { delete: true });
    const oldImagePath = safeDatabasePath(previous.image);
    if (oldImagePath) changes.set(oldImagePath, { delete: true });
    delete manifest.results[systemId];
    manifest.generatedAt = new Date().toISOString();
    changes.set('database/manifest.json', { bytes: encoder.encode(JSON.stringify(manifest, null, 2) + '\n') });
    const commitSha = await commitFiles(env, changes, `Delete ${systemId} personality result`);
    return json({ ok: true, deleted: true, commit: commitSha });
  }

  const result = String(body.result || '').trim().slice(0, 180);
  const description = String(body.description || '').trim().slice(0, 20000);
  const imageDataUrl = String(body.imageDataUrl || '');
  const removeImage = body.removeImage === true;
  if (!result && !description && !imageDataUrl && !previous?.image) {
    return json({ error: 'Isi hasil, deskripsi, atau unggah gambar sebelum menyimpan.' }, 400);
  }
  if (imageDataUrl.length > 4_000_000) return json({ error: 'Gambar terlalu besar. Pilih gambar yang lebih kecil.' }, 413);

  const filename = slug(result || systemId);
  const textPath = `database/${systemId}/${filename}.txt`;
  const textContent = `Result: ${result}\n\n${description}\n`;
  changes.set(textPath, { bytes: encoder.encode(textContent) });

  const oldTextPath = previous ? `database/${systemId}/${slug(previous.result || systemId)}.txt` : '';
  if (oldTextPath && oldTextPath !== textPath) changes.set(oldTextPath, { delete: true });

  let imagePath = '';
  if (!removeImage && imageDataUrl) {
    const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(imageDataUrl);
    if (!match) return json({ error: 'Format gambar tidak didukung. Unggah ulang gambar JPG.' }, 400);
    imagePath = `database/${systemId}/${filename}.jpg`;
    changes.set(imagePath, { bytes: fromBase64(match[1]) });
  } else if (!removeImage && previous && previous.image) {
    imagePath = safeDatabasePath(previous.image);
  }

  if (removeImage && previous && previous.image) {
    const oldImagePath = safeDatabasePath(previous.image);
    if (oldImagePath) changes.set(oldImagePath, { delete: true });
  } else if (imagePath && previous && previous.image) {
    const oldImagePath = safeDatabasePath(previous.image);
    if (oldImagePath && oldImagePath !== imagePath) changes.set(oldImagePath, { delete: true });
  }

  const record = {
    result,
    description,
    image: imagePath,
    updatedAt: new Date().toISOString()
  };
  manifest.version = 1;
  manifest.generatedAt = record.updatedAt;
  manifest.results[systemId] = record;
  changes.set('database/manifest.json', { bytes: encoder.encode(JSON.stringify(manifest, null, 2) + '\n') });

  const commitSha = await commitFiles(env, changes, `Update ${systemId} personality result`);
  return json({ ok: true, record, commit: commitSha });
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') {
      if (env.ALLOWED_ORIGIN && origin !== env.ALLOWED_ORIGIN) return json({ error: 'Origin tidak diizinkan.' }, 403, cors);
      return new Response(null, { status: 204, headers: cors });
    }
    if (env.ALLOWED_ORIGIN && origin && origin !== env.ALLOWED_ORIGIN) return json({ error: 'Origin tidak diizinkan.' }, 403, cors);

    const url = new URL(request.url);
    try {
      if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true, service: 'My Personality Profile GitHub API' }, 200, cors);
      if (request.method === 'POST' && url.pathname === '/api/login') return await handleLogin(request, env).then((r) => withCors(r, cors));
      if (request.method === 'POST' && url.pathname === '/api/save') return await handleSave(request, env).then((r) => withCors(r, cors));
      return json({ error: 'Endpoint tidak ditemukan.' }, 404, cors);
    } catch (error) {
      const status = error.status === 409 || error.status === 422 ? 409 : 500;
      return json({ error: error.message || 'Terjadi kesalahan pada Worker.' }, status, cors);
    }
  }
};

function withCors(response, cors) {
  const headers = new Headers(response.headers);
  Object.entries(cors).forEach(([key, value]) => headers.set(key, value));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
