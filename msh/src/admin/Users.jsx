import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { Q, Empty } from '../components/ui';

export default function Users() {
  const { isAdmin, user } = useAuth();
  const roles = useQuery(() => q(supabase.from('roles').select('id,name')));
  const s = useQuery(async () => { const u = await q(supabase.from('users').select('*').order('created_at', { ascending: false })); const ur = await q(supabase.from('user_roles').select('user_id,roles(id,name)')); return u.map(x => ({ ...x, roles: ur.filter(r => r.user_id === x.id).map(r => r.roles) })); });
  if (!isAdmin) return <Empty>Only administrators manage users.</Empty>;
  const add = async (uid, rid) => { if (!rid) return; await supabase.from('user_roles').insert({ user_id: uid, role_id: rid }); s.reload(); };
  const rm = async (uid, rid) => { if (uid === user.id && roles.data.find(r => r.id === rid)?.name === 'admin' && !confirm('Remove your own admin role?')) return; await supabase.from('user_roles').delete().eq('user_id', uid).eq('role_id', rid); s.reload(); };
  const active = async (u) => { await supabase.from('users').update({ is_active: !u.is_active }).eq('id', u.id); s.reload(); };
  return <div><h2>Users and roles</h2><Q s={s} empty="No users.">{d => <div className="card tw"><table><thead><tr><th>User</th><th>Roles</th><th>Add role</th><th /></tr></thead><tbody>{d.map(u => <tr key={u.id}><td>{u.display_name}<div className="mu">{u.email}</div></td>
    <td>{u.roles.map(r => <span key={r.id} className="badge" style={{ marginRight: 4 }}>{r.name} <a href="#" onClick={e => { e.preventDefault(); rm(u.id, r.id); }}>×</a></span>)}</td>
    <td><select style={{ width: 120 }} value="" onChange={e => add(u.id, e.target.value)}><option value="">Add…</option>{(roles.data || []).filter(r => !u.roles.some(x => x.id === r.id)).map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></td>
    <td><button className="s sm" onClick={() => active(u)}>{u.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>)}</tbody></table></div>}</Q></div>;
}
