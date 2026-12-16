// Checks that an external link resolves, and whether the target forbids framing. Does not bypass anything.
import { handler, json, requireEditor, HttpError } from '../_shared/auth.ts';
const PRIVATE = /^(localhost|127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|.*\.(internal|local|lan)$|\[)/i;

Deno.serve(handler(async (req) => {
  const { admin } = await requireEditor(req);
  const { url, table, id } = await req.json();
  let u: URL; try { u = new URL(url); } catch { throw new HttpError(400, 'Invalid URL'); }
  if (u.protocol !== 'https:' || PRIVATE.test(u.hostname)) throw new HttpError(400, 'Only public https URLs are allowed');
  let res: Response | null = null, error: string | null = null;
  for (const method of ['HEAD', 'GET']) {
    try { res = await fetch(u, { method, redirect: 'follow', signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'MalawiSportsHub-LinkCheck/1.0' } }); if (res.status < 400) break; }
    catch (e) { error = (e as Error).message; }
  }
  const xfo = res?.headers.get('x-frame-options') ?? null, csp = res?.headers.get('content-security-policy') ?? '';
  const frameAncestors = /frame-ancestors/i.test(csp);
  const out = { ok: !!res && res.status < 400, status: res?.status ?? null, final_url: res?.url ?? null, x_frame_options: xfo, frame_ancestors_restricted: frameAncestors,
    embeddable_hint: !!res && res.status < 400 && !xfo && !frameAncestors, error };
  if (id && ['broadcasts', 'data_sources'].includes(table)) {
    const patch: Record<string, unknown> = { link_http_status: out.status, link_checked_at: new Date().toISOString() };
    if (table === 'broadcasts') patch.embeddable_hint = out.embeddable_hint;
    await admin.from(table).update(patch).eq('id', id);
  }
  return json(out);
}));
