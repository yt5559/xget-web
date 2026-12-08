#!/usr/bin/env node
/**
 * Serve the generated single-file Worker locally to check it before pasting
 * it into the Cloudflare dashboard.
 *
 *   node scripts/build-standalone.mjs
 *   node scripts/preview-standalone.mjs      # http://127.0.0.1:8788
 *
 * Any ASSETS binding is absent on purpose: the bundle serves its own page.
 */

import { createServer } from 'node:http';

import worker from '../dist/worker.single.js';

const port = Number(process.env.PORT || 8788);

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
    const response = await worker.fetch(request, { XGET_DOMAIN: process.env.XGET_DOMAIN || '' });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(String(error?.stack || error));
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('Standalone bundle preview: http://127.0.0.1:' + port);
});
