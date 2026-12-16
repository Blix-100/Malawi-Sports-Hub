import { useState } from 'react';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { Q, Modal, Confirm, VBadge, Empty } from '../components/ui';
import { fmtDT, toInput, fromInput } from '../lib/time';
import { toCSV, download } from '../lib/csv';

const label = (f, r) => f.fmt ? f.fmt(r) : r[f.lab || 'name'];
function clean(cfg, form, opts) {
  const p = {};
  for (const f of cfg.fields) {
    let v = form[f.key];
    if (f.type === 'bool') v = !!v;
    else if (v === '' || v === undefined) v = null;
    else if (f.type === 'number') v = Number(v);
    else if (f.type === 'datetime') v = fromInput(v);
    else if (f.type === 'tags') v = typeof v === 'string' ? v.split(',').map(x => x.trim()).filter(Boolean) : v;
    else if (f.type === 'json') { try { v = typeof v === 'string' ? JSON.parse(v) : v; } catch { throw new Error(`${f.label}: invalid JSON`); } }
    if (f.required && (v === null || v === '')) throw new Error(`${f.label} is required`);
    p[f.key] = v;
  }
  if (cfg.prov) for (const k of ['source_name', 'source_url', 'verification_status']) p[k] = form[k] || null;
  if (cfg.prov && form.verification_status === 'official' && !form.last_verified_at) p.last_verified_at = new Date().toISOString();
  return cfg.beforeSave ? cfg.beforeSave(p, opts) : p;
}
export default function ResourceManager({ cfg }) {
  const { isAdmin } = useAuth(); const pk = cfg.pk || 'id';
  const [edit, setEdit] = useState(null), [del, setDel] = useState(null), [msg, setMsg] = useState(''), [search, setSearch] = useState(''), [vf, setVf] = useState('');
  const list = useQuery(() => q(supabase.from(cfg.table).select(cfg.select || '*').order(cfg.order || pk, { ascending: cfg.asc ?? false }).limit(1000)), [cfg.table]);
  const opts = useQuery(async () => { const o = {}; for (const f of cfg.fields.filter(x => x.type === 'fk')) {
    const rows = await q(supabase.from(f.table).select(f.select || `id,${f.lab || 'name'}`).limit(3000));
    o[f.key] = rows.map(r => ({ id: r.id, label: label(f, r) || r.id, competition_id: r.competition_id })).sort((a, b) => String(a.label).localeCompare(String(b.label))); } return o; }, [cfg.table]);
  const o = opts.data || {};
  const act = async (fn, ok) => { setMsg(''); try { await fn(); setMsg(ok || 'Saved'); list.reload(); } catch (e) { setMsg('Error: ' + (e.message || e)); } };
  const save = () => act(async () => {
    const p = clean(cfg, edit.form, o);
    if (!edit.row) { if (cfg.makeSlug && !p.slug) p.slug = cfg.makeSlug(p, o); if (cfg.prov) { p.verification_status ||= 'admin_entered'; p.source_name ||= 'Admin entry'; } await q(supabase.from(cfg.table).insert(p)); }
    else await q(supabase.from(cfg.table).update(p).eq(pk, edit.row[pk]));
    setEdit(null); }, 'Saved');
  const open = (row) => { const form = { ...(row || {}) }; for (const f of cfg.fields) { if (f.type === 'datetime') form[f.key] = toInput(row?.[f.key]); if (f.type === 'json') form[f.key] = row?.[f.key] != null ? JSON.stringify(row[f.key]) : ''; if (f.type === 'tags') form[f.key] = (row?.[f.key] || []).join(', '); if (f.key === 'status' && !row) form.status = f.options[0]; }
    if (!row) for (const f of cfg.fields) if (f.type === 'select' && !form[f.key]) form[f.key] = f.options[0]; setEdit({ row, form }); };
  const rows = (list.data || []).filter(r => (!search || JSON.stringify(r).toLowerCase().includes(search.toLowerCase())) && (!vf || r.verification_status === vf));
  const cell = (c, r) => typeof c[2] === 'function' ? c[2](r) : c[2] === 'dt' ? fmtDT(r[c[0]]) : String(r[c[0]] ?? '');
  const check = (r) => act(async () => { const { data, error } = await supabase.functions.invoke('check-link', { body: { url: r[cfg.checkLink], table: cfg.table, id: r.id } }); if (error) throw error; setMsg(data.ok ? `Link OK (HTTP ${data.status}). ${cfg.table === 'broadcasts' ? (data.embeddable_hint ? 'Provider does not block framing, but confirm embedding is permitted.' : 'Provider restricts framing: use external link.') : ''}` : `Link problem: ${data.error || 'HTTP ' + data.status}`); }, '');
  return <div>
    <div className="row sp"><h2>{cfg.title}</h2><div className="row">
      {!cfg.readOnly && !cfg.noCreate && <button onClick={() => open(null)}>+ Add</button>}
      <button className="s" onClick={() => download(`${cfg.table}.csv`, toCSV(rows.map(({ ...r }) => r)))}>Export CSV</button></div></div>
    <div className="row" style={{ margin: '8px 0' }}><input style={{ maxWidth: 260 }} placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} />
      {cfg.prov && <select style={{ width: 'auto' }} value={vf} onChange={e => setVf(e.target.value)}><option value="">All verification</option>{['official', 'admin_entered', 'unverified', 'demo'].map(v => <option key={v}>{v}</option>)}</select>}<span className="mu">{rows.length} records</span></div>
    {msg && <div className={msg.startsWith('Error') || msg.startsWith('Link problem') ? 'err' : 'mu'} style={{ marginBottom: 8 }}>{msg}</div>}
    <Q s={list} empty="No records yet.">{() => <div className="card tw"><table><thead><tr>{cfg.columns.map(c => <th key={c[0]}>{c[1]}</th>)}{cfg.prov && <th>Status</th>}<th /></tr></thead><tbody>
      {rows.map(r => <tr key={r[pk] ?? r.id}>{cfg.columns.map(c => <td key={c[0]}>{cell(c, r)}</td>)}{cfg.prov && <td><VBadge s={r.verification_status} />{cfg.active && r.is_active === false && <span className="badge">inactive</span>}</td>}
        <td><div className="row" style={{ flexWrap: 'nowrap' }}>
          {!cfg.readOnly && <button className="s sm" onClick={() => open(r)}>Edit</button>}
          {cfg.prov && r.verification_status !== 'official' && !cfg.readOnly && <button className="s sm" onClick={() => act(() => q(supabase.from(cfg.table).update({ verification_status: 'official', last_verified_at: new Date().toISOString() }).eq(pk, r[pk])), 'Marked officially verified')}>Verify</button>}
          {cfg.active && <button className="s sm" onClick={() => act(() => q(supabase.from(cfg.table).update({ is_active: !(r.is_active ?? true) }).eq(pk, r[pk])))}>{r.is_active === false ? 'Activate' : 'Deactivate'}</button>}
          {cfg.checkLink && r[cfg.checkLink] && <button className="s sm" onClick={() => check(r)}>Check link</button>}
          {!cfg.readOnly && isAdmin && <button className="d sm" onClick={() => setDel(r)}>Delete</button>}</div></td></tr>)}</tbody></table></div>}</Q>
    {edit && <Modal onClose={() => setEdit(null)}><h3>{edit.row ? 'Edit' : 'Add'} · {cfg.title}</h3>{cfg.help && <p className="mu">{cfg.help}</p>}
      <div className="f2">{cfg.fields.filter(f => !f.showIf || f.showIf(edit.form)).map(f => { const v = edit.form[f.key] ?? ''; const set = x => setEdit({ ...edit, form: { ...edit.form, [f.key]: x } });
        const full = f.type === 'textarea' || f.type === 'json'; const dis = edit.row && f.pkEditable;
        return <div key={f.key} style={full ? { gridColumn: '1/-1' } : {}}>{f.type === 'bool' ? <label><input type="checkbox" checked={!!edit.form[f.key]} onChange={e => set(e.target.checked)} /> {f.label}</label> : <>
          <label>{f.label}{f.required && ' *'}</label>
          {f.type === 'textarea' || f.type === 'json' ? <textarea rows={f.rows || 3} value={v} onChange={e => set(e.target.value)} />
            : f.type === 'select' ? <select value={v} onChange={e => set(e.target.value)}>{f.options.map(x => <option key={x}>{x}</option>)}</select>
            : f.type === 'fk' ? <select value={v} disabled={dis} onChange={e => set(e.target.value)}><option value="">–</option>{(o[f.key] || []).map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
            : <input type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'datetime' ? 'datetime-local' : f.type === 'url' ? 'url' : 'text'} step="any" value={v} disabled={dis} onChange={e => set(e.target.value)} />}</>}</div>; })}</div>
      {cfg.prov && <details style={{ marginTop: 10 }}><summary>Source and verification</summary><div className="f2">
        <div><label>Source name</label><input value={edit.form.source_name || ''} onChange={e => setEdit({ ...edit, form: { ...edit.form, source_name: e.target.value } })} /></div>
        <div><label>Source URL</label><input value={edit.form.source_url || ''} onChange={e => setEdit({ ...edit, form: { ...edit.form, source_url: e.target.value } })} /></div>
        <div><label>Verification status</label><select value={edit.form.verification_status || 'admin_entered'} onChange={e => setEdit({ ...edit, form: { ...edit.form, verification_status: e.target.value } })}>{['official', 'admin_entered', 'unverified', 'demo'].map(v => <option key={v}>{v}</option>)}</select></div></div></details>}
      <div className="row" style={{ marginTop: 14 }}><button onClick={save}>Save</button><button className="s" onClick={() => setEdit(null)}>Cancel</button></div></Modal>}
    {del && <Confirm message={`Delete this record from ${cfg.title}? This cannot be undone and is written to the audit log.`} onNo={() => setDel(null)} onYes={() => { const r = del; setDel(null); act(() => q(supabase.from(cfg.table).delete().eq(pk, r[pk])), 'Deleted'); }} />}
  </div>;
}
