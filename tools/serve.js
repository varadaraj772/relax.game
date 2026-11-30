'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const HOST = '127.0.0.1';
const PORT = 4173;
const ROOT = fs.realpathSync(path.resolve(__dirname, '../public'));
const MIME_TYPES = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8'
};

function isWithinRoot(target) {
  const relative = path.relative(ROOT, target);
  return relative === '' || (relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function resolveRequestPath(requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  } catch (_) {
    return { status: 400 };
  }

  if (pathname.includes('\0') || pathname.includes('\\')) {
    return { status: 403 };
  }

  const relative = pathname.replace(/^\/+/, '');
  const target = path.resolve(ROOT, relative);
  if (!isWithinRoot(target)) return { status: 403 };
  return { target };
}

function send(res, status, message, extraHeaders = {}) {
  const body = Buffer.from(`${message}\n`);
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(body);
}

async function handleRequest(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    return;
  }

  const resolved = resolveRequestPath(req.url || '/');
  if (resolved.status) {
    send(res, resolved.status, resolved.status === 403 ? 'Forbidden' : 'Bad request');
    return;
  }

  try {
    let target = resolved.target;
    const stat = await fs.promises.stat(target);
    if (stat.isDirectory()) target = path.join(target, 'index.html');
    else if (!stat.isFile()) throw Object.assign(new Error('Not a file'), { code: 'ENOENT' });

    // realpath also prevents a symlink inside the site from escaping ROOT.
    const realTarget = await fs.promises.realpath(target);
    if (!isWithinRoot(realTarget)) {
      send(res, 403, 'Forbidden');
      return;
    }

    const body = await fs.promises.readFile(realTarget);
    const headers = {
      'Content-Type': MIME_TYPES[path.extname(realTarget).toLowerCase()] || 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    };
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (error) {
    const status = error.code === 'ENOENT' || error.code === 'ENOTDIR' ? 404 : 500;
    send(res, status, status === 404 ? 'Not found' : 'Server error');
  }
}

function createServer() {
  return http.createServer((req, res) => {
    handleRequest(req, res).catch(() => {
      if (!res.headersSent) send(res, 500, 'Server error');
      else res.destroy();
    });
  });
}

if (require.main === module) {
  const server = createServer();
  server.on('error', (error) => {
    console.error(`Could not start the server: ${error.message}`);
    process.exitCode = 1;
  });
  server.listen(PORT, HOST, () => {
    console.log(`Newton's Calm is available at http://${HOST}:${PORT}`);
  });
}

module.exports = { createServer, MIME_TYPES, resolveRequestPath };
