import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Chart, registerables } from 'chart.js';
import { VERIFY } from '../lib/sports';
import { fmtTime, fmtDate, liveMinute } from '../lib/time';
import { useTick } from '../lib/hooks';
import { useAuth } from '../lib/auth';
Chart.register(...registerables);

export const initials = n => String(n || '?').split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).slice(0, 3).map(w => w[0]).join('').toUpperCase();
export function Shield({ team, size = 40 }) {
  return team?.logo_url ? <img src={team.logo_url} alt={`${team.name} logo`} style={{ width: size, height: size, objectFit: 'contain', flex: 'none' }} />
    : <div className="shield" style={{ width: size, height: size * 1.12 }} title="Placeholder (no official logo uploaded)">{initials(team?.name)}</div>;
}
export const Avatar = ({ url, size = 56, name }) => <div className="avatar" style={{ width: size, height: size }}>{url ? <img src={url} alt={name || 'Player'} /> : <svg viewBox="0 0 24 24" width={size * .6} fill="currentColor"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" /></svg>}</div>;
// Verification labels are internal: only signed-in editors see them. Visitors never see status or role wording.
export const VBadge = ({ s }) => { const { isEditor } = useAuth(); return isEditor && s ? <span className={`badge ${s}`}>{VERIFY[s] || s}</span> : null; };
export const Missing = () => { const { isEditor } = useAuth(); return isEditor ? <span className="badge unverified">needs completing</span> : <span className="mu">–</span>; };
export const ratingClass = v => v >= 8 ? 'top' : v >= 7 ? 'good' : v >= 6 ? 'ok' : v >= 5 ? 'mid' : 'low';
export const RatingBadge = ({ v, size = '' }) => v == null ? null : <span className={`rt ${ratingClass(+v)} ${size}`} title="AI player rating (out of 10)">{(+v).toFixed(1)}</span>;
export const Form = ({ f = [] }) => <span className="frm">{f.map((x, i) => <i key={i} className={x}>{x}</i>)}</span>;
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export function Q({ s, children, empty }) {
  if (s.loading && !s.data) return <div className="mu">Loading…</div>;
  if (s.error) return <div className="err">{s.error}</div>;
  if (empty && (!s.data || (Array.isArray(s.data) && !s.data.length))) return <Empty>{empty}</Empty>;
  return typeof children === "function" ? children(s.data) : children;
}
export function Tabs({ tabs, value, onChange }) {
  return <div className="tabs">{tabs.map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>;
}
export function Modal({ children, onClose }) {
  return <div className="modal" onMouseDown={e => e.target === e.currentTarget && onClose?.()}><div className="box">{children}</div></div>;
}
export function Confirm({ message, onYes, onNo }) {
  return <Modal onClose={onNo}><h3>Please confirm</h3><p>{message}</p><div className="row"><button className="d" onClick={onYes}>Yes, continue</button><button className="s" onClick={onNo}>Cancel</button></div></Modal>;
}
export function ChartBox({ type = 'bar', data, options }) {
  const ref = useRef(), inst = useRef();
  useEffect(() => { inst.current?.destroy(); inst.current = new Chart(ref.current, { type, data, options: { responsive: true, maintainAspectRatio: false, ...options } }); return () => inst.current?.destroy(); }, [JSON.stringify(data), type]);
  return <div style={{ height: 240 }}><canvas ref={ref} /></div>;
}
export function MatchRow({ m }) {
  useTick(20000);
  const live = ['live', 'halftime'].includes(m.status), fin = m.status === 'finished', sc = live || fin;
  return <Link to={`/match/${m.id}`} className={'mrow' + (live ? ' live' : '')}>
    <div className="st">{live ? (m.status === 'halftime' ? 'HT' : <><span className="dot" />{liveMinute(m)}</>) : fin ? 'FT' : fmtTime(m.kickoff_at) || 'TBC'}{!live && !fin && m.status !== 'scheduled' && <small>{m.status}</small>}</div>
    <div><div className="tm"><Shield team={m.home} size={20} /><span>{m.home?.name}</span></div><div className="tm"><Shield team={m.away} size={20} /><span>{m.away?.name}</span></div></div>
    <div className="scs"><b className={live ? 'lv' : ''}>{sc ? m.home_score ?? 0 : ''}</b><b className={live ? 'lv' : ''}>{sc ? m.away_score ?? 0 : ''}</b></div></Link>;
}
export const MATCH_SEL = 'id,kickoff_at,status,minute,clock_started_at,clock_offset,home_score,away_score,venue,round,season_id,competition_id,home:teams!matches_home_team_id_fkey(id,name,slug,logo_url),away:teams!matches_away_team_id_fkey(id,name,slug,logo_url),competitions(name,slug,logo_url)';
