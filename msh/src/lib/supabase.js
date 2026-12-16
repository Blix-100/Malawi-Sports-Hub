import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL, key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key);
export const supabase = configured ? createClient(url, key) : null;
// Unwraps a supabase query, throwing on error.
export async function q(p) { const { data, error } = await p; if (error) throw new Error(error.message); return data; }
