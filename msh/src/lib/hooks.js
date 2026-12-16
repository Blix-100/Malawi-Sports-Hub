import { useEffect, useState, useCallback } from 'react';
import { supabase } from './supabase';
export function useQuery(fn, deps = []) {
  const [s, set] = useState({ loading: true }); const [n, setN] = useState(0);
  useEffect(() => { let ok = true; set(x => ({ ...x, loading: true }));
    Promise.resolve().then(fn).then(data => ok && set({ data, loading: false })).catch(e => ok && set({ error: e.message || String(e), loading: false }));
    return () => { ok = false; }; }, [...deps, n]);
  return { ...s, reload: useCallback(() => setN(x => x + 1), []) };
}
export function useRealtime(table, onChange, filter) {
  useEffect(() => { if (!supabase) return;
    const ch = supabase.channel('rt-' + table + (filter || '') + Math.random()).on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, onChange).subscribe();
    return () => { supabase.removeChannel(ch); }; }, [table, filter]);
}
export function useTick(ms = 20000) { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set(x => x + 1), ms); return () => clearInterval(t); }, [ms]); }
