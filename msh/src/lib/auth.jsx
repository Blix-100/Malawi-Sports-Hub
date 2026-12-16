import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';
const Ctx = createContext({});
export const useAuth = () => useContext(Ctx);
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null), [roles, setRoles] = useState([]), [ready, setReady] = useState(false);
  useEffect(() => { if (!supabase) { setReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe(); }, []);
  useEffect(() => { if (!session) { setRoles([]); return; }
    supabase.from('user_roles').select('roles(name)').eq('user_id', session.user.id).then(({ data }) => setRoles((data || []).map(r => r.roles.name))); }, [session]);
  const has = r => roles.includes(r);
  return <Ctx.Provider value={{ session, user: session?.user, roles, ready, isAdmin: has('admin'), isEditor: has('admin') || has('editor'), isScout: has('scout'), isReporter: has('reporter') }}>{children}</Ctx.Provider>;
}
