/**
 * Xget Link — Cloudflare Worker entry (Workers Assets + JSON API).
 *
 * GET /                  -> static UI from ./public (assets binding)
 * /api/*                 -> see src/api.js
 *
 * Deploy: npx wrangler deploy
 */

import { handleApi, json } from './api.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env, url);
      } catch (error) {
        return json(
          { ok: false, code: 'internal-error', message: String(error?.message || error) },
          500
        );
      }
    }

    if (env?.ASSETS) return env.ASSETS.fetch(request);
    return new Response('Not found', { status: 404 });
  }
};
