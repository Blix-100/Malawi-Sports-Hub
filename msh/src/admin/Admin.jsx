import { NavLink, useParams, Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { useAuth } from '../lib/auth';
import { RESOURCES, MENU } from './resources';
import ResourceManager from './ResourceManager';
import { Logos, Photos } from './MediaManager';
import StatsEntry from './StatsEntry';
import LiveScores from './LiveScores';
import { Ratings, LeaderboardAdmin } from './Ratings';
import Users from './Users';
import ImportTool from './ImportTool';
import Reports from './Reports';
import MatchConsole from './MatchConsole';

function Overview() {
  const s = useQuery(async () => { const o = {}; for (const t of ['competitions', 'teams', 'players', 'matches', 'broadcasts', 'news', 'scout_observations']) { const { count } = await supabase.from(t).select('id', { count: 'exact', head: true }); o[t] = count || 0; } return o; });
  return <div><h2>Overview</h2><div className="grid">{Object.entries(s.data || {}).map(([k, v]) => <div className="card" key={k}><div className="mu">{k.replace('_', ' ')}</div><div style={{ fontSize: '1.8rem', fontWeight: 800 }}>{v}</div></div>)}</div>
    <div className="card"><h3>Getting started</h3><ol><li>Open <b>Team logos & assets</b> and upload official logos (record the source URL and permission).</li><li>Add players and squads, then upload photographs (consent required).</li><li>Run live games from <b>Match console</b> (kick off, goals with scorer and assist, cards, substitutions, half time, full time). Assign match reporters under <b>Reporter assignments</b>.</li><li>Create fixtures, enter results and statistics, then run <b>AI ratings</b>.</li><li>Add official FIFA+ match links under <b>Broadcasts</b> and check each link before publishing.</li><li>Use <b>Verify</b> on records you have confirmed against an official source.</li></ol></div></div>;
}
export default function Admin() {
  const { ready, user, isEditor, isAdmin, isReporter } = useAuth(); const page = useParams()['*'] || '';
  if (!ready) return <div className="mu">Loading…</div>;
  if (!user) return <div className="card">Please <Link to="/login">sign in</Link> to continue.</div>;
  if (!isEditor && !isReporter) return <div className="card"><b>Access denied.</b> Your account does not have access to this area.</div>;
  if (!isEditor) return <MatchConsole />;
  const menu = MENU.filter(([k]) => isAdmin || !['users', 'settings', 'audit_logs'].includes(k));
  const cfg = RESOURCES[page];
  const body = page === '' ? <Overview /> : page === 'logos' ? <Logos /> : page === 'photos' ? <Photos /> : page === 'stats' ? <StatsEntry /> : page === 'console' ? <MatchConsole /> : page === 'live' ? <LiveScores /> : page === 'ratings' ? <Ratings /> : page === 'leaderboards' ? <LeaderboardAdmin />
    : page === 'users' ? <Users /> : page === 'imports' ? <ImportTool /> : page === 'reports' ? <Reports /> : cfg && (!cfg.adminOnly || isAdmin) ? <ResourceManager key={page} cfg={cfg} /> : <div className="empty">Section not found.</div>;
  return <div className="admin"><aside className="card" style={{ alignSelf: 'start' }}>{menu.map(([k, l]) => <NavLink key={k} to={`/admin/${k}`} end className={({ isActive }) => isActive ? 'active' : ''}>{l}</NavLink>)}</aside><section style={{ minWidth: 0 }}>{body}</section></div>;
}
