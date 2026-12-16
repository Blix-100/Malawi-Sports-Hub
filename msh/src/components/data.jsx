// Shared data components: standings, leaderboards, broadcast cards.
import { Link } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery, useRealtime } from '../lib/hooks';
import { Q, Shield, Empty, RatingBadge, Form } from './ui';
import { fmtDT } from '../lib/time';
import { MIN_MINUTES } from '../lib/ratings';

// Live table: official standings plus a provisional table that counts matches in play right now.
export function Standings({ seasonId, limit, highlight, mini, relegationCount: configuredRelegationCount }) {
  const s = useQuery(async () => {
    const [rows, season, live, fin] = await Promise.all([
      q(supabase.from('league_standings').select('*,teams(name,slug,logo_url)').eq('season_id', seasonId)),
      q(supabase.from('competition_seasons').select('points_win,points_draw,points_loss,competitions(slug)').eq('id', seasonId).single()),
      q(supabase.from('matches').select('home_team_id,away_team_id,home_score,away_score').eq('season_id', seasonId).in('status', ['live', 'halftime'])),
      q(supabase.from('matches').select('home_team_id,away_team_id,home_score,away_score,kickoff_at').eq('season_id', seasonId).eq('status', 'finished').order('kickoff_at', { ascending: false }).limit(400))]);
    return { rows, season, live, fin }; }, [seasonId]);
  useRealtime('matches', () => s.reload(), `season_id=eq.${seasonId}`); useRealtime('league_standings', () => s.reload(), `season_id=eq.${seasonId}`);
  return <Q s={s} empty="No standings yet. The table builds itself from finished matches.">{({ rows, season, live, fin }) => {
    if (!rows.length) return <Empty>No standings yet. The table builds itself from finished matches.</Empty>;
    const cmp = (a, b) => b.points - a.points || b.gd - a.gd || b.gf - a.gf || a.teams.name.localeCompare(b.teams.name);
    const official = [...rows].sort(cmp), oldPos = Object.fromEntries(official.map((r, i) => [r.team_id, i + 1]));
    const t = Object.fromEntries(rows.map(r => [r.team_id, { ...r, live: false }]));
    live.forEach(m => { const h = t[m.home_team_id], a = t[m.away_team_id]; if (!h || !a) return; const hs = m.home_score ?? 0, as = m.away_score ?? 0;
      [[h, hs, as], [a, as, hs]].forEach(([x, f, g]) => { x.live = true; x.played++; x.gf += f; x.ga += g; x.gd = x.gf - x.ga; if (f > g) { x.won++; x.points += season.points_win; } else if (f === g) { x.drawn++; x.points += season.points_draw; } else { x.lost++; x.points += season.points_loss; } }); });
    const ordered = Object.values(t).sort(cmp), relegationCount = configuredRelegationCount ?? (season.competitions?.slug === 'nbs-bank-national-division-league' ? 4 : 3);
    const list = ordered.slice(0, limit || 999);
    const form = id => fin.filter(m => m.home_team_id === id || m.away_team_id === id).slice(0, 5).map(m => { const hm = m.home_team_id === id, f = hm ? m.home_score : m.away_score, g = hm ? m.away_score : m.home_score; return f > g ? 'W' : f === g ? 'D' : 'L'; }).reverse();
    return <div className="tw">{live.length > 0 && <div style={{ padding: '8px 14px' }}><span className="livetag"><span className="dot" style={{ background: '#fff', margin: 0 }} />LIVE TABLE</span> <span className="mu">includes matches in play</span></div>}
      <table><thead><tr><th>#</th><th>Team</th><th className="n">P</th>{!mini && <><th className="n">W</th><th className="n">D</th><th className="n">L</th></>}<th className="n">GD</th><th className="n">Pts</th>{!mini && <th>Form</th>}</tr></thead>
      <tbody>{list.map((r, i) => { const d = oldPos[r.team_id] - (i + 1), relegationZone = ordered.length > relegationCount && i >= ordered.length - relegationCount; return <tr key={r.id} className={(r.live ? 'lvrow ' : '') + (relegationZone ? 'relegation-row ' : '') + (r.team_id === highlight ? 'hl' : '')}><td>{i + 1}{r.live && d !== 0 && <span className={'mv ' + (d > 0 ? 'up' : 'dn')}>{d > 0 ? '▲' : '▼'}{Math.abs(d)}</span>}</td>
        <td><Link to={`/team/${r.teams.slug}`} className="row" style={{ textDecoration: 'none', color: 'inherit', flexWrap: 'nowrap', gap: 8 }}><Shield team={r.teams} size={20} />{r.teams.name}{r.live && <span className="dot" style={{ margin: 0 }} />}</Link></td>
        <td className="n">{r.played}</td>{!mini && <><td className="n">{r.won}</td><td className="n">{r.drawn}</td><td className="n">{r.lost}</td></>}<td className="n">{r.gd}</td><td className="n"><b>{r.points}</b></td>{!mini && <td><Form f={form(r.team_id)} /></td>}</tr>; })}</tbody></table></div>; }}</Q>;
}
export function CompetitionStandings({ slug, limit, mini }) {
  const s = useQuery(async () => (await q(supabase.from('competitions').select('id,name,slug,competition_seasons(id,label,is_current)').eq('slug', slug)))[0], [slug]);
  return <Q s={s}>{c => { if (!c) return <Empty>Competition not found.</Empty>; const cur = c.competition_seasons.find(x => x.is_current) || c.competition_seasons[0];
    return <div className="card flat"><div className="hd"><span>{c.name}</span><Link to={`/competition/${c.slug}?tab=table`}>Full table</Link></div>{cur ? <Standings seasonId={cur.id} limit={limit} mini={mini} relegationCount={c.slug === 'nbs-bank-national-division-league' ? 4 : 3} /> : <Empty>No season configured.</Empty>}</div>; }}</Q>;
}

// Aggregated verified stat totals (v_player_stat_totals) joined with players
export async function fetchLeaders(key, seasonIds, limit = 10) {
  let qy = supabase.from('v_player_stat_totals').select('player_id,season_id,total').eq('key', key).gt('total', 0).order('total', { ascending: false }).limit(200);
  if (seasonIds) qy = qy.in('season_id', seasonIds);
  const rows = await q(qy); if (!rows.length) return [];
  const by = {}; rows.forEach(r => { by[r.player_id] = (by[r.player_id] || 0) + Number(r.total); });
  const ids = Object.keys(by);
  const players = await q(supabase.from('players').select('id,full_name,slug,position,teams(name,slug)').in('id', ids));
  return players.map(p => ({ ...p, total: by[p.id] })).sort((a, b) => b.total - a.total).slice(0, limit);
}
export async function fetchPassAccuracy(seasonIds, limit = 10, minAttempts = 100) {
  let qy = supabase.from('v_player_stat_totals').select('player_id,key,total,season_id').in('key', ['passes_completed', 'passes_attempted']).limit(2000);
  if (seasonIds) qy = qy.in('season_id', seasonIds);
  const rows = await q(qy), a = {};
  rows.forEach(r => { (a[r.player_id] ||= { c: 0, t: 0 })[r.key === 'passes_completed' ? 'c' : 't'] += Number(r.total); });
  const ids = Object.keys(a).filter(id => a[id].t >= minAttempts); if (!ids.length) return [];
  const apps = await q(supabase.from('v_player_appearances').select('player_id,minutes').in('player_id', ids)), mins = {};
  apps.forEach(r => { mins[r.player_id] = (mins[r.player_id] || 0) + r.minutes; });
  const ok = ids.filter(id => (mins[id] || 0) >= MIN_MINUTES.football);
  if (!ok.length) return [];
  const players = await q(supabase.from('players').select('id,full_name,slug,position,teams(name,slug)').in('id', ok));
  return players.map(p => ({ ...p, total: +(100 * a[p.id].c / a[p.id].t).toFixed(1), suffix: '%' })).sort((x, y) => y.total - x.total).slice(0, limit);
}
export async function fetchAppearances(seasonIds, limit = 10) {
  let qy = supabase.from('v_player_appearances').select('player_id,appearances').order('appearances', { ascending: false }).limit(200);
  if (seasonIds) qy = qy.in('season_id', seasonIds);
  const rows = await q(qy), by = {}; rows.forEach(r => { by[r.player_id] = (by[r.player_id] || 0) + r.appearances; });
  const ids = Object.keys(by); if (!ids.length) return [];
  const players = await q(supabase.from('players').select('id,full_name,slug,position,teams(name,slug)').in('id', ids));
  return players.map(p => ({ ...p, total: by[p.id] })).sort((a, b) => b.total - a.total).slice(0, limit);
}
export function LeaderTable({ title, loader, deps = [], note }) {
  const s = useQuery(loader, deps);
  return <div className="card flat"><div className="hd">{title}</div><Q s={s} empty={note || 'No verified statistics yet.'}>{d => d.map((p, i) => <Link key={p.id} to={`/player/${p.slug}`} className="prow"><span className="rk">{i + 1}</span><span className="nm">{p.full_name}<div>{p.teams?.name}</div></span><b>{p.total}{p.suffix || ''}</b></Link>)}</Q></div>;
}
export function RatingsTable({ title = 'Top rated players', seasonIds, limit = 10 }) {
  const s = useQuery(async () => { let qy = supabase.from('player_ratings').select('rating,minutes,season_id,players(full_name,slug,position,teams(name))').eq('scope', 'season').eq('eligible', true).order('rating', { ascending: false }).limit(limit);
    if (seasonIds) qy = qy.in('season_id', seasonIds); return q(qy); }, [String(seasonIds), limit]);
  return <div className="card flat"><div className="hd"><span>{title} <span className="badge">AI rating</span></span></div><Q s={s} empty="Ratings appear once verified match statistics are in.">{d => d.map((r, i) => <Link key={i} to={`/player/${r.players.slug}`} className="prow"><span className="rk">{i + 1}</span><span className="nm">{r.players.full_name}<div>{[r.players.position, r.players.teams?.name].filter(Boolean).join(' · ')}</div></span><RatingBadge v={r.rating} /></Link>)}</Q></div>;
}

export function BroadcastCard({ b }) {
  const embed = b.display_mode === 'embed' && b.embed_url;
  return <div className="card">
    <div className="row"><span className={`badge ${b.status === 'live' ? 'live' : ''}`}>{b.status.replace('_', ' ')}</span><span className="badge">{b.kind}</span>{b.sports?.name && <span className="badge">{b.sports.name}</span>}</div>
    <h3 style={{ marginTop: 8 }}>{b.title}</h3>
    <div className="mu">{[b.home_team && b.away_team && `${b.home_team} v ${b.away_team}`, b.competitions?.name, fmtDT(b.kickoff_at), b.venue].filter(Boolean).join(' · ')}</div>
    {b.thumbnail_url && !embed && <img src={b.thumbnail_url} alt="" style={{ width: '100%', borderRadius: 8, margin: '8px 0' }} />}
    {embed && <iframe className="embed" title={b.title} src={b.embed_url} allowFullScreen referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" style={{ margin: '8px 0' }} />}
    <a className="btn" href={b.official_url} target="_blank" rel="noopener noreferrer">Watch on {b.provider}</a>
    <div className="mu" style={{ marginTop: 6 }}>Availability and region/subscription rules are set by {b.provider}. </div></div>;
}
