import assert from 'node:assert/strict';
import test from 'node:test';

import worker from '../src/index.js';

const env = { XGET_DOMAIN: 'xget.example.com' };

const call = (path, init) =>
  worker.fetch(new Request('https://link.example.com' + path, init), env);

test('GET /api/config exposes the default domain', async () => {
  const response = await call('/api/config');
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.defaultDomain, 'xget.example.com');
  assert.equal(data.ok, true);
});

test('GET /api/platforms lists every platform with its prefix', async () => {
  const response = await call('/api/platforms');
  const data = await response.json();
  const flat = data.groups.flatMap(group => group.platforms);
  assert.equal(flat.length, 84);
  assert.ok(flat.some(item => item.key === 'cr-docker' && item.prefix === '/cr/docker'));
});

test('POST /api/convert converts a single url', async () => {
  const response = await call('/api/convert', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      domain: 'https://xget.example.com',
      url: 'https://github.com/xixu-me/Xget/releases/download/v2.0.0/xget-v2.0.0.tar.gz'
    })
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.succeeded, 1);
  assert.equal(
    data.results[0].output,
    'https://xget.example.com/gh/xixu-me/Xget/releases/download/v2.0.0/xget-v2.0.0.tar.gz'
  );
});

test('POST /api/convert accepts text and urls arrays', async () => {
  const fromText = await call('/api/convert', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      text: 'https://huggingface.co/a/b/resolve/main/c.bin\nhttps://registry.npmjs.org/a/-/a-1.0.0.tgz'
    })
  });
  const textData = await fromText.json();
  assert.equal(textData.count, 2);
  assert.equal(textData.succeeded, 2);

  const fromArray = await call('/api/convert', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ urls: ['https://example.com/x.zip'], domain: 'xget.example.com' })
  });
  const arrayData = await fromArray.json();
  assert.equal(arrayData.succeeded, 0);
  assert.equal(arrayData.results[0].code, 'unknown-platform');
});

test('POST /api/convert rejects bad payloads', async () => {
  const empty = await call('/api/convert', { method: 'POST', body: '{}' });
  assert.equal(empty.status, 400);

  const broken = await call('/api/convert', { method: 'POST', body: 'not json' });
  assert.equal(broken.status, 400);

  const noDomain = await call('/api/convert', {
    method: 'POST',
    body: JSON.stringify({ url: 'https://github.com/o/r' })
  });
  // env provides a default domain, so the request without an explicit domain succeeds
  assert.equal(noDomain.status, 200);
});

test('CORS preflight and unknown routes', async () => {
  const preflight = await call('/api/convert', { method: 'OPTIONS' });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');

  const missing = await call('/api/nope');
  assert.equal(missing.status, 404);
});

test('non-api requests fall back to static assets', async () => {
  const assetsEnv = {
    ASSETS: {
      fetch: async () => new Response('<html>ok</html>', { headers: { 'content-type': 'text/html' } })
    }
  };
  const response = await worker.fetch(new Request('https://link.example.com/'), assetsEnv);
  assert.equal(await response.text(), '<html>ok</html>');
});
