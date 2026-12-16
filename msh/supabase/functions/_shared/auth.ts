import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
export const cors = { 'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
export const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
export class HttpError extends Error { constructor(public status: number, m = '') { super(m); } }
export function handler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
    try { return await fn(req); } catch (e) { return json({ error: (e as Error).message || 'error' }, (e as HttpError).status || 500); }
  };
}
// Verifies the caller's JWT and that they are an editor/admin. Returns a service-role client for writes.
export async function requireEditor(req: Request) {
  const url = Deno.env.get('SUPABASE_URL')!;
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) throw new HttpError(401, 'Sign in required');
  const { data: ok } = await userClient.rpc('is_editor');
  if (!ok) throw new HttpError(403, 'Editor role required');
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  return { admin, user };
}
export async function rateLimit(admin: ReturnType<typeof createClient>, userId: string, bucket: string, max: number, minutes: number) {
  const since = new Date(Date.now() - minutes * 60000).toISOString();
  const { count } = await admin.from('api_rate_limits').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('bucket', bucket).gte('created_at', since);
  if ((count ?? 0) >= max) throw new HttpError(429, `Rate limit: max ${max} per ${minutes} minutes`);
  await admin.from('api_rate_limits').insert({ user_id: userId, bucket });
}
