import { useEffect, useRef, useState } from 'react';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q, Modal, Confirm, Shield, Empty } from '../components/ui';

const IMG = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const ext = f => (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');

function Cropper({ file, onDone, onCancel }) {
  const [url] = useState(() => URL.createObjectURL(file)); const [z, setZ] = useState(1), [x, setX] = useState(0), [y, setY] = useState(0); const img = useRef(), cv = useRef();
  const paint = (c, S) => { const i = img.current; if (!i?.naturalWidth) return; const ctx = c.getContext('2d'); c.width = c.height = S;
    const b = Math.max(S / i.naturalWidth, S / i.naturalHeight) * z, w = i.naturalWidth * b, h = i.naturalHeight * b; ctx.fillStyle = '#ccc'; ctx.fillRect(0, 0, S, S); ctx.drawImage(i, (S - w) / 2 + x * S / 2, (S - h) / 2 + y * S / 2, w, h); };
  useEffect(() => { paint(cv.current, 300); });
  const done = () => { const c = document.createElement('canvas'); paint(c, 600); c.toBlob(b => onDone(b), 'image/webp', 0.9); };
  return <Modal onClose={onCancel}><h3>Crop photograph</h3><img ref={img} src={url} alt="" style={{ display: 'none' }} onLoad={() => setZ(z + 0)} />
    <canvas ref={cv} style={{ width: 300, height: 300, borderRadius: 8 }} />
    <label>Zoom</label><input type="range" min="1" max="3" step="0.05" value={z} onChange={e => setZ(+e.target.value)} />
    <label>Horizontal</label><input type="range" min="-1" max="1" step="0.02" value={x} onChange={e => setX(+e.target.value)} />
    <label>Vertical</label><input type="range" min="-1" max="1" step="0.02" value={y} onChange={e => setY(+e.target.value)} />
    <div className="row" style={{ marginTop: 10 }}><button onClick={done}>Use this crop</button><button className="s" onClick={onCancel}>Cancel</button></div></Modal>;
}

export function Logos() {
  const [kind, setKind] = useState('team'); const [owner, setOwner] = useState(''); const [msg, setMsg] = useState(''); const [del, setDel] = useState(null);
  const [f, setF] = useState({ logo_type: 'club_logo', original_source_url: '', obtained_on: '', license_status: 'unknown', sponsor_name: '' }); const [file, setFile] = useState(null);
  const tbl = { team: 'teams', competition: 'competitions', governing_body: 'governing_bodies' }[kind], col = kind + '_id';
  const types = { team: ['club_logo', 'team_banner', 'sponsor_logo'], competition: ['competition_logo', 'sponsor_logo'], governing_body: ['association_logo'] }[kind];
  useEffect(() => { setOwner(''); setF(x => ({ ...x, logo_type: types[0] })); }, [kind]);
  const owners = useQuery(() => q(supabase.from(tbl).select('id,name,slug').order('name')), [kind]);
  const logos = useQuery(async () => owner ? q(supabase.from('team_logos').select('*').eq(col, owner).order('created_at', { ascending: false })) : [], [owner]);
  const run = async fn => { setMsg(''); try { await fn(); logos.reload(); } catch (e) { setMsg('Error: ' + (e.message || e)); } };
  const urlCol = (type) => type === 'sponsor_logo' ? null : (kind === 'team' && type === 'team_banner') ? 'banner_url' : 'logo_url';
  const upload = () => run(async () => {
    if (!file || !owner) throw new Error('Choose an owner and a file'); if (!IMG.includes(file.type)) throw new Error('Use PNG, JPG, WEBP or SVG'); if (file.size > 2 * 1024 * 1024) throw new Error('Max 2 MB');
    if (!f.original_source_url) throw new Error('Record the original source URL (where the logo came from)');
    const slug = owners.data.find(o => o.id === owner).slug, path = `${f.logo_type}/${slug}-${Date.now()}.${ext(file)}`;
    const up = await supabase.storage.from('logos').upload(path, file, { contentType: file.type }); if (up.error) throw up.error;
    const { data } = supabase.storage.from('logos').getPublicUrl(path);
    await q(supabase.from('team_logos').insert({ ...f, obtained_on: f.obtained_on || null, sponsor_name: f.sponsor_name || null, [col]: owner, storage_path: path, image_url: data.publicUrl, is_current: false, verification_status: 'unverified', source_name: 'Admin upload', source_url: f.original_source_url }));
    setFile(null); setMsg('Uploaded. Click "Set as current" to use it.'); });
  const setCurrent = l => run(async () => { await q(supabase.from('team_logos').update({ is_current: false }).eq(col, owner).eq('logo_type', l.logo_type)); await q(supabase.from('team_logos').update({ is_current: true }).eq('id', l.id));
    const uc = urlCol(l.logo_type); if (uc) await q(supabase.from(tbl).update({ [uc]: l.image_url }).eq('id', owner)); setMsg('Logo is now live'); });
  const remove = l => run(async () => { await supabase.storage.from('logos').remove([l.storage_path]); await q(supabase.from('team_logos').delete().eq('id', l.id));
    if (l.is_current) { const uc = urlCol(l.logo_type); if (uc) await q(supabase.from(tbl).update({ [uc]: null }).eq('id', owner)); } setMsg('Removed'); });
  return <div><h2>Logos, banners and sponsor assets</h2><p className="mu">Use official club or association sources. Record where each image came from and its permission status. Without a logo the site shows a neutral shield with initials.</p>
    <div className="card"><div className="f2"><div><label>Asset belongs to</label><select value={kind} onChange={e => setKind(e.target.value)}><option value="team">Team</option><option value="competition">Competition</option><option value="governing_body">National association / governing body</option></select></div>
      <div><label>Owner</label><select value={owner} onChange={e => setOwner(e.target.value)}><option value="">Select…</option>{(owners.data || []).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
      <div><label>Asset type</label><select value={f.logo_type} onChange={e => setF({ ...f, logo_type: e.target.value })}>{types.map(t => <option key={t}>{t}</option>)}</select></div>
      <div><label>Licence / permission</label><select value={f.license_status} onChange={e => setF({ ...f, license_status: e.target.value })}>{['unknown', 'permission_granted', 'licensed', 'public_domain', 'not_permitted'].map(t => <option key={t}>{t}</option>)}</select></div>
      <div><label>Original source URL *</label><input value={f.original_source_url} onChange={e => setF({ ...f, original_source_url: e.target.value })} placeholder="https://sulommw.com/…" /></div>
      <div><label>Date obtained</label><input type="date" value={f.obtained_on} onChange={e => setF({ ...f, obtained_on: e.target.value })} /></div>
      {f.logo_type === 'sponsor_logo' && <div><label>Sponsor name</label><input value={f.sponsor_name} onChange={e => setF({ ...f, sponsor_name: e.target.value })} /></div>}
      <div><label>Image file (PNG/JPG/WEBP/SVG, max 2 MB)</label><input type="file" accept={IMG.join()} onChange={e => setFile(e.target.files[0])} /></div></div>
      <button style={{ marginTop: 10 }} onClick={upload} disabled={!owner || !file}>Upload</button> {msg && <span className={msg.startsWith('Error') ? 'err' : 'mu'}> {msg}</span>}</div>
    {owner && <Q s={logos} empty="No uploaded assets for this owner yet.">{d => <div className="grid">{d.map(l => <div key={l.id} className="card"><img src={l.image_url} alt="" style={{ height: 70, maxWidth: '100%', objectFit: 'contain' }} /><div><b>{l.logo_type}</b> {l.is_current && <span className="badge official">current</span>}</div>
      <div className="mu">Licence: {l.license_status}<br />Source: <a href={l.original_source_url} target="_blank" rel="noopener noreferrer">{l.original_source_url}</a><br />Obtained: {l.obtained_on || 'unknown'}</div>
      <div className="row" style={{ marginTop: 6 }}>{!l.is_current && <button className="sm" onClick={() => setCurrent(l)}>Set as current</button>}<button className="d sm" onClick={() => setDel(l)}>Remove</button></div></div>)}</div>}</Q>}
    {del && <Confirm message="Remove this asset permanently?" onNo={() => setDel(null)} onYes={() => { remove(del); setDel(null); }} />}</div>;
}

export function Photos() {
  const [pid, setPid] = useState(''); const [term, setTerm] = useState(''); const [crop, setCrop] = useState(null); const [msg, setMsg] = useState(''); const [del, setDel] = useState(null); const [vt, setVt] = useState('');
  const found = useQuery(async () => term.length < 2 ? [] : q(supabase.from('players').select('id,full_name,is_minor,teams(name)').ilike('full_name', `%${term}%`).limit(8)), [term]);
  const media = useQuery(async () => { if (!pid) return null; const ph = await q(supabase.from('player_photos').select('*').eq('player_id', pid).order('created_at', { ascending: false })); const vd = await q(supabase.from('player_videos').select('*').eq('player_id', pid).order('created_at', { ascending: false }));
    for (const p of ph) p.url = (await supabase.storage.from('player-photos').createSignedUrl(p.storage_path, 3600)).data?.signedUrl;
    for (const v of vd) v.url = (await supabase.storage.from('player-videos').createSignedUrl(v.storage_path, 3600)).data?.signedUrl; return { ph, vd }; }, [pid]);
  const run = async fn => { setMsg(''); try { await fn(); media.reload(); } catch (e) { setMsg('Error: ' + (e.message || e)); } };
  const addPhoto = blob => run(async () => { setCrop(null); const path = `${pid}/${Date.now()}.webp`; const up = await supabase.storage.from('player-photos').upload(path, blob, { contentType: 'image/webp' }); if (up.error) throw up.error;
    await q(supabase.from('player_photos').insert({ player_id: pid, storage_path: path, is_primary: !(media.data?.ph || []).length, consent_status: 'pending', verification_status: 'admin_entered', source_name: 'Admin upload' })); setMsg('Uploaded. Set consent to "granted" to publish it.'); });
  const primary = p => run(async () => { await q(supabase.from('player_photos').update({ is_primary: false }).eq('player_id', pid)); await q(supabase.from('player_photos').update({ is_primary: true }).eq('id', p.id)); });
  const consent = (t, id, v) => run(async () => { await q(supabase.from(t).update({ consent_status: v }).eq('id', id)); });
  const remove = (t, bucket, p) => run(async () => { await supabase.storage.from(bucket).remove([p.storage_path]); await q(supabase.from(t).delete().eq('id', p.id)); });
  const addVideo = e => run(async () => { const f = e.target.files[0]; if (!f) return; if (!f.type.startsWith('video/')) throw new Error('Choose a video file'); if (f.size > 50 * 1024 * 1024) throw new Error('Max 50 MB (Supabase default limit)');
    const path = `${pid}/${Date.now()}.${ext(f)}`; const up = await supabase.storage.from('player-videos').upload(path, f, { contentType: f.type }); if (up.error) throw up.error;
    await q(supabase.from('player_videos').insert({ player_id: pid, title: vt || f.name, storage_path: path, consent_status: 'pending', verification_status: 'admin_entered', source_name: 'Admin upload' })); setVt(''); setMsg('Video uploaded'); });
  const sel = (found.data || []).find(x => x.id === pid);
  return <div><h2>Player photographs and videos</h2><p className="mu">Photos and videos stay private until consent is "granted". For players under 18 a matching guardian consent must exist (Admin → Guardian consents), otherwise the database refuses to publish.</p>
    <div className="card"><label>Find player</label><input value={term} onChange={e => setTerm(e.target.value)} placeholder="Type at least 2 letters" />
      <div className="row" style={{ marginTop: 6 }}>{(found.data || []).map(p => <button key={p.id} className={pid === p.id ? '' : 's'} onClick={() => setPid(p.id)}>{p.full_name}{p.is_minor ? ' (minor)' : ''} {p.teams?.name && `· ${p.teams.name}`}</button>)}</div></div>
    {pid && <><div className="card"><label>Upload photograph (you will crop it next)</label><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { const f = e.target.files[0]; if (f) setCrop(f); e.target.value = ''; }} />
      <label>Upload performance video (max 50 MB)</label><div className="row"><input style={{ maxWidth: 240 }} placeholder="Video title" value={vt} onChange={e => setVt(e.target.value)} /><input type="file" accept="video/*" onChange={addVideo} /></div>{msg && <div className={msg.startsWith('Error') ? 'err' : 'mu'} style={{ marginTop: 8 }}>{msg}</div>}</div>
      <Q s={media}>{m => m && <><h3>Photographs</h3>{!m.ph.length ? <Empty>No photographs. The public site shows a neutral avatar.</Empty> : <div className="grid">{m.ph.map(p => <div className="card" key={p.id}><img src={p.url} alt="" style={{ width: '100%', borderRadius: 8 }} /><div className="row"><span className="badge">{p.consent_status}</span>{p.is_primary && <span className="badge official">primary</span>}</div>
        <div className="row" style={{ marginTop: 6 }}>{!p.is_primary && <button className="sm s" onClick={() => primary(p)}>Make primary</button>}<select style={{ width: 'auto' }} value={p.consent_status} onChange={e => consent('player_photos', p.id, e.target.value)}>{['pending', 'granted', 'withheld'].map(c => <option key={c}>{c}</option>)}</select><button className="d sm" onClick={() => setDel(['player_photos', 'player-photos', p])}>Remove</button></div></div>)}</div>}
        <h3 style={{ marginTop: 14 }}>Videos</h3>{!m.vd.length ? <Empty>No videos.</Empty> : <div className="grid">{m.vd.map(v => <div className="card" key={v.id}><b>{v.title}</b><video src={v.url} controls style={{ width: '100%' }} /><div className="row"><select style={{ width: 'auto' }} value={v.consent_status} onChange={e => consent('player_videos', v.id, e.target.value)}>{['pending', 'granted', 'withheld'].map(c => <option key={c}>{c}</option>)}</select><button className="d sm" onClick={() => setDel(['player_videos', 'player-videos', v])}>Remove</button></div></div>)}</div>}</>}</Q></>}
    {crop && <Cropper file={crop} onDone={addPhoto} onCancel={() => setCrop(null)} />}
    {del && <Confirm message="Remove this file permanently?" onNo={() => setDel(null)} onYes={() => { remove(...del); setDel(null); }} />}</div>;
}
