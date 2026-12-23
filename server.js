import http from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile, stat, realpath } from 'node:fs/promises';
import { dirname, extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const username = process.env.RECAP_USERNAME || 'us';
const password = process.env.RECAP_PASSWORD;
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
if (!password || password.length < 16 || password === 'replace-with-a-long-unique-password' || username.includes(':')) {
  console.error('Set a unique RECAP_PASSWORD of at least 16 characters in .env before starting.');
  process.exit(1);
}
const digest = text => createHash('sha256').update(text).digest();
const expected = digest(username + ':' + password);
const authenticate = request => {
  const input = request.headers.authorization || '';
  if (!input.startsWith('Basic ')) return false;
  try {
    return timingSafeEqual(digest(Buffer.from(input.slice(6), 'base64').toString('utf8')), expected);
  } catch { return false; }
};

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif'
};
const routes = new Map([
  ['/', 'site/index.html'], ['/app.js', 'site/app.js'], ['/style.css', 'site/style.css'],
]);
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
async function photoPath(pathname) {
  const name = decodeURIComponent(pathname.slice('/photos/'.length));
  if (!/^[a-zA-Z0-9 _.-]+$/.test(name) || name.startsWith('.') || !['.jpg','.jpeg','.png','.webp','.gif','.avif'].includes(extname(name).toLowerCase())) return null;
  const base = await realpath(join(root, 'content/photos'));
  const file = await realpath(join(base, name));
  return file.startsWith(base + sep) ? file : null;
}
function send(res, status, body, contentType = 'text/plain; charset=utf-8', extra = {}) {
  res.writeHead(status, { ...headers, 'Content-Type': contentType, ...extra });
  res.end(body);
}
const server = http.createServer(async (req, res) => {
  if (!authenticate(req)) {
    send(res, 401, 'This recap is private.', 'text/plain; charset=utf-8', {
      'WWW-Authenticate': 'Basic realm="Private recap", charset="UTF-8"',
    });
    return;
  }
  if (!['GET','HEAD'].includes(req.method)) {
    send(res, 405, 'Method not allowed', undefined, { Allow: 'GET, HEAD' }); return;
  }
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    let file;
    if (path === '/recap.json') {
      file = join(root, 'content/recap.json');
      try { await stat(file); } catch { file = join(root, 'content/recap.example.json'); }
    } else if (routes.has(path)) {
      file = join(root, routes.get(path));
    } else if (path.startsWith('/photos/')) {
      file = await photoPath(path);
    }
    if (!file || !(await stat(file)).isFile()) { send(res, 404, 'Not found'); return; }
    const body = await readFile(file);
    send(res, 200, req.method === 'HEAD' ? undefined : body, types[extname(file).toLowerCase()] || 'application/octet-stream', { 'Content-Length': body.length });
  } catch {
    send(res, 404, 'Not found');
  }
});
server.listen(port, host, () => console.log(`Our Wrapped is running at http://${host}:${port} — use HTTPS before exposing it outside your PC.`));
