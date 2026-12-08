#!/usr/bin/env node
/**
 * Local preview for Xget Link — no wrangler needed.
 *
 * Runs the actual Worker from src/index.js against ./public, so /api/* behaves
 * exactly like production.
 *
 * Usage:
 *   node scripts/preview.mjs            # http://127.0.0.1:8787
 *   PORT=3000 XGET_DOMAIN=xget.example.com node scripts/preview.mjs
 */

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

import worker from '../src/index.js';

const root = fileURLToPath(new URL('../public', import.meta.url));
const port = Number(process.env.PORT || 8787);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8'
};

async function serveAsset(request) {
  const url = new URL(request.url);
  const relative = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  let filePath = join(root, relative || 'index.html');

  if (!filePath.startsWith(root)) {
    return new Response('Forbidden', { status: 403 });
  }

  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = join(filePath, 'index.html');
  } catch {
    return new Response('Not found', { status: 404 });
  }

  try {
    const body = await readFile(filePath);
    return new Response(body, {
      headers: { 'content-type': MIME[extname(filePath)] || 'application/octet-stream' }
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

const env = {
  XGET_DOMAIN: process.env.XGET_DOMAIN || '',
  ASSETS: { fetch: serveAsset }
};

const server = createServer(async (req, res) => {
  const origin = 'http://' + (req.headers.host || '127.0.0.1:' + port);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);

  const request = new Request(origin + req.url, {
    method: req.method,
    headers: req.headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined
  });

  try {
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(String(error?.stack || error));
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('Xget Link preview: http://127.0.0.1:' + port);
  if (env.XGET_DOMAIN) console.log('Default domain: ' + env.XGET_DOMAIN);
});
