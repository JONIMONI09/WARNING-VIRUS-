/**
 * Solaris Arena 3D — Account-Free Background Sync Relay (Cloudflare Worker).
 *
 * Purpose:
 * - Lets players sync scores, profiles, and social actions WITHOUT a GitHub account.
 * - Triggers GitHub `repository_dispatch` (`sa3d_sync`) in the background instead of creating public Issues.
 * - Responds directly to the browser with structured JSON.
 *
 * Required Worker Secret (NEVER commit to Git or client code):
 * - GITHUB_TOKEN: Scoped fine-grained token or GitHub App installation token with `contents: write`
 *   on `JONIMONI09/solaris-arena-3d` only.
 */

const ALLOWED_ORIGINS = new Set([
  'https://jonimoni09.github.io',
]);

const REPO_SLUG = 'JONIMONI09/solaris-arena-3d';
const MAX_PAYLOAD_BYTES = 8192;
const HEX_SET = new Set('0123456789ABCDEF');

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : 'https://jonimoni09.github.io';
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
    'Vary': 'Origin',
  };
}

function isValidUserId(raw) {
  if (typeof raw !== 'string' || raw.length !== 13 || !raw.startsWith('SA3D-')) return false;
  for (let i = 5; i < 13; i++) {
    if (!HEX_SET.has(raw[i])) return false;
  }
  return true;
}

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(origin),
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, origin);
    }

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return jsonResponse({ ok: false, error: 'Origin not allowed.' }, 403, origin);
    }

    if (!env || typeof env.GITHUB_TOKEN !== 'string' || !env.GITHUB_TOKEN) {
      return jsonResponse({ ok: false, error: 'Relay token not configured on server.' }, 503, origin);
    }

    let rawText = '';
    try {
      rawText = await request.text();
    } catch {
      return jsonResponse({ ok: false, error: 'Unable to read request body.' }, 400, origin);
    }

    if (!rawText || rawText.length > MAX_PAYLOAD_BYTES) {
      return jsonResponse({ ok: false, error: 'Payload empty or exceeds 8 KB limit.' }, 413, origin);
    }

    let payload;
    try {
      payload = JSON.parse(rawText);
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON body.' }, 400, origin);
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return jsonResponse({ ok: false, error: 'Payload must be a JSON object.' }, 400, origin);
    }

    if (!isValidUserId(payload.userId)) {
      return jsonResponse({ ok: false, error: 'Invalid SA3D userId format.' }, 400, origin);
    }

    // Forward strictly to repository_dispatch (zero public GitHub Issues created!)
    const dispatchUrl = `https://api.github.com/repos/${REPO_SLUG}/dispatches`;
    const ghResp = await fetch(dispatchUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'solaris-arena-sync-relay',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        event_type: 'sa3d_sync',
        client_payload: {
          record: payload,
          receivedAt: new Date().toISOString(),
        },
      }),
    });

    if (ghResp.status !== 204) {
      return jsonResponse({ ok: false, error: `GitHub dispatch failed (HTTP ${ghResp.status}).` }, 502, origin);
    }

    return jsonResponse({
      ok: true,
      status: 'queued',
      message: 'Submission accepted in background without creating a public GitHub Issue.',
    }, 202, origin);
  },
};
