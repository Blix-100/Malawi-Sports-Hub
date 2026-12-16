import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { supabase, configured } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { GoalNotifier, prefs, fireGoal } from '../lib/goals';
import { fmtDT } from '../lib/time';
import { Icon } from './Icons';

function Switch({ label, on, set }) { return <label className="sw" style={{ margin: 0, color: 'var(--tx)', fontSize: '.88rem' }}>{label}<input type="checkbox" checked={on} onChange={e => set(e.target.checked)} /></label>; }
function AlertMenu() {
  const { user } = useAuth(); const [open, setOpen] = useState(false); const [p, setP] = useState(prefs.get());
  const msgs = useQuery(async () => user ? (await supabase.from('notifications').select('*').or(`user_id.is.null,user_id.eq.${user.id}`).order('created_at', { ascending: false }).limit(8)).data || [] : [], [user?.id]);
  const upd = x => { const n = { ...p, ...x }; setP(n); prefs.set(n); };
  const browser = async v => { if (v && 'Notification' in window && Notification.permission !== 'granted') { if ((await Notification.requestPermission()) !== 'granted') return; } upd({ browser: v }); };
  return <span style={{ position: 'relative' }}><button className="icon-btn" aria-label="Goal alerts" onClick={() => setOpen(!open)}><Icon name={p.on ? 'bell' : 'bellOff'} /></button>
    {open && <div className="menu"><b>Goal alerts</b><Switch label="Alert me when a goal is scored" on={p.on} set={v => upd({ on: v })} /><Switch label="Play sound" on={p.sound} set={v => upd({ sound: v })} />
      <Switch label="Browser notifications" on={p.browser} set={browser} />
      <button className="s sm" style={{ marginTop: 10 }} onClick={() => fireGoal({ line: 'Home 1 - 0 Away', team: 'Home', scorer: 'Test alert', minute: 23 })}>Send test alert</button>
      {(msgs.data || []).length > 0 && <><div style={{ marginTop: 12 }}><b>Messages</b></div>{msgs.data.map(n => <div key={n.id} style={{ marginTop: 8 }}><div style={{ fontWeight: 600 }}>{n.title}</div><div className="mu">{n.body}</div><div className="mu">{fmtDT(n.created_at)}</div></div>)}</>}</div>}</span>;
}
const NAV = [['/', 'Scores', 'ball'], ['/competitions', 'Tables', 'trophy'], ['/watch', 'Watch', 'tv'], ['/leaderboards', 'Ratings', 'star'], ['/news', 'News', 'news']];
const TOP = [['/', 'Scores'], ['/sport/football', 'Football'], ['/sport/netball', 'Netball'], ['/sport/basketball', 'Basketball'], ['/sport/beach-soccer', 'Beach Soccer'], ['/watch', 'Watch'], ['/leaderboards', 'Ratings'], ['/news', 'News'], ['/scouts', 'Scouts']];
export default function Layout() {
  const { user, isEditor, isReporter } = useAuth(); const { theme, toggle } = useTheme(); const nav = useNavigate(); const { pathname } = useLocation();
  return <>
    <div className="flag" />
    <header className="top"><div className="in"><Link to="/" className="brand"><img className="brand-logo" src="/msh-logo.png" alt="" /><span>Malawi Sports Hub<small>YOUR HOME OF MALAWIAN SPORTS</small></span></Link>
      <nav className="topnav">{TOP.map(([to, l]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'active' : ''}>{l}</NavLink>)}</nav><span className="sp1" />
      <button className="icon-btn" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
      <AlertMenu />
      {(isEditor || isReporter) && <Link className="icon-btn" to={isEditor ? '/admin' : '/admin/console'} aria-label="Dashboard" title="Dashboard"><Icon name="sliders" /></Link>}
      {user ? <button className="icon-btn" aria-label="Sign out" title="Sign out" onClick={async () => { await supabase.auth.signOut(); nav('/'); }}><Icon name="logout" /></button> : configured && <Link className="pill" to="/login">Sign in</Link>}</div></header>
    <GoalNotifier />
    <main className={pathname === '/' ? 'home-main' : ''}>{!configured && <div className="err" style={{ marginBottom: 14 }}>Supabase is not configured. Copy <code>.env.example</code> to <code>.env</code>, add your project URL and anon key, then restart.</div>}<Outlet /></main>
    <footer>Malawi Sports Hub</footer>
    <nav className="botnav">{NAV.map(([to, l, i]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'active' : ''}><Icon name={i} size={22} />{l}</NavLink>)}</nav>
  </>;
}
