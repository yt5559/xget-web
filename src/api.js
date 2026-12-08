/**
 * Xget Link — JSON API (shared by the Workers entry and the standalone build).
 */

import {
  PLATFORM_CATALOG,
  PLATFORM_GROUPS,
  PLATFORM_LABELS,
  convertUrl,
  extractLinks,
  normalizeDomain,
  platformPrefix,
  reverseUrl
} from '../public/xget-core.js';

export const VERSION = '1.0.0';
export const MAX_LINKS = 200;
export const MAX_BODY_BYTES = 64 * 1024;

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
};

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2) + '\n', {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
      ...extraHeaders
    }
  });
}

function badRequest(message, code = 'bad-request') {
  return json({ ok: false, code, message }, 400);
}

async function readJson(request) {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) throw new Error('请求内容过大');
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new Error('请求内容过大');
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('请求体不是合法的 JSON');
  }
}

/** Convert one batch, returning both successes and per-line failures. */
function convertMany(payload, defaults) {
  const domain = payload.domain ?? defaults.domain ?? '';
  const platform = payload.platform ?? 'auto';

  let inputs = [];
  if (Array.isArray(payload.urls)) inputs = payload.urls.map(String);
  else if (typeof payload.url === 'string') inputs = [payload.url];
  else if (typeof payload.text === 'string') inputs = extractLinks(payload.text);

  inputs = inputs.map(item => item.trim()).filter(Boolean);
  if (!inputs.length) return { error: '请提供 url、urls 或 text 参数' };
  if (inputs.length > MAX_LINKS) return { error: '一次最多转换 ' + MAX_LINKS + ' 条链接' };

  const checked = normalizeDomain(domain);
  if (!checked.ok) return { error: checked.message, code: checked.code };

  const results = inputs.map(input => convertUrl(input, { domain: checked.origin, platform }));
  return {
    ok: true,
    domain: checked.origin,
    count: results.length,
    succeeded: results.filter(item => item.ok).length,
    results
  };
}

export async function handleApi(request, env, url) {
  const path = url.pathname.replace(/\/+$/, '') || '/api';

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (path === '/api/health' && request.method === 'GET') {
    return json({
      ok: true,
      name: 'xget-link',
      version: VERSION,
      platforms: Object.keys(PLATFORM_CATALOG).length
    });
  }

  if (path === '/api/config' && request.method === 'GET') {
    return json({
      ok: true,
      version: VERSION,
      defaultDomain: (env?.XGET_DOMAIN || '').trim(),
      siteTitle: (env?.SITE_TITLE || '').trim(),
      maxLinks: MAX_LINKS
    });
  }

  if (path === '/api/platforms' && request.method === 'GET') {
    return json({
      ok: true,
      groups: PLATFORM_GROUPS.map(group => ({
        id: group.id,
        name: group.name,
        platforms: group.keys.map(key => ({
          key,
          label: PLATFORM_LABELS[key] || key,
          prefix: platformPrefix(key),
          base: PLATFORM_CATALOG[key]
        }))
      }))
    });
  }

  if (path === '/api/convert' && request.method === 'POST') {
    let payload;
    try {
      payload = await readJson(request);
    } catch (error) {
      return badRequest(error.message);
    }
    if (!payload || typeof payload !== 'object') return badRequest('请求体必须是 JSON 对象');

    const outcome = convertMany(payload, { domain: env?.XGET_DOMAIN || '' });
    if (outcome.error) return badRequest(outcome.error, outcome.code || 'bad-request');
    return json(outcome);
  }

  if (path === '/api/reverse' && request.method === 'POST') {
    let payload;
    try {
      payload = await readJson(request);
    } catch (error) {
      return badRequest(error.message);
    }
    const domain = payload?.domain ?? env?.XGET_DOMAIN ?? '';
    const input = String(payload?.url ?? '').trim();
    if (!input) return badRequest('请提供 url 参数');
    const result = reverseUrl(input, domain);
    return json({ ok: result.ok, result }, result.ok ? 200 : 400);
  }

  return json({ ok: false, code: 'not-found', message: '未知接口：' + path }, 404);
}
