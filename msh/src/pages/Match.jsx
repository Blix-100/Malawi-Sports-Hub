import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery, useRealtime } from '../lib/hooks';
import { Q, Shield, Empty, Tabs, RatingBadge, MATCH_SEL } from '../components/ui';
import { Standings } from '../components/data';
import { EvIcon, Icon } from '../components/Icons';
import { fmtDT, liveMinute } from '../lib/time';
import { useTick } from '../lib/hooks';

function Bar({ label, a, b, pct }) { const A = Number(a) || 0, B = Number(b) || 0, t = A + B || 1; return <div className="cmp"><div className="l"><span>{A}{pct ? '%' : ''}</span><span className="mu">{label}</span><span>{B}{pct ? '%' : ''}</span></div><div className="bars"><div><i className={A >= B ? 'w' : ''} style={{ width: A / t * 100 + '%' }} /></div><div><i className={B >= A ? 'w' : ''} style={{ width: B / t * 100 + '%' }} /></div></div></div>; }
export default function Match() {
  const { id } = useParams(); const [tab, setTab] = useState('summary'); useTick(20000);
  const m = useQuery(async () => (await q(supabase.from('matches').select(MATCH_SEL).eq('id', id)))[0], [id]);
  const ev = useQuery(() => q(supabase.from('match_events').select('*,players!match_events_player_id_fkey(full_name,slug),assist:players!match_events_assist_player_id_fkey(full_name),out:players!match_events_player_out_id_fkey(full_name),teams(name)').eq('match_id', id).order('minute')), [id]);
  const ps = useQuery(() => q(supabase.from('player_match_statistics').select('minutes,position,stats,team_id,players(id,full_name,slug)').eq('match_id', id)), [id]);
  const rt = useQuery(() => q(supabase.from('player_ratings').select('player_id,rating').eq('match_id', id).eq('scope', 'match').eq('eligible', true)), [id]);
  const ts = useQuery(() => q(supabase.from('team_match_statistics').select('*').eq('match_id', id)), [id]);
  useRealtime('matches', () => m.reload(), `id=eq.${id}`); useRealtime('match_events', () => ev.reload(), `match_id=eq.${id}`);
  return <Q s={m}>{x => { if (!x) return <Empty>Match not found.</Empty>;
    const live = ['live', 'halftime'].includes(x.status), sc = live || x.status === 'finished', R = Object.fromEntries((rt.data || []).map(r => [r.player_id, r.rating])), best = Math.max(0, ...Object.values(R));
    const T = id => (ts.data || []).find(t => t.team_id === id) || {};
    return <><div className="mhead"><div className="mu">{x.competitions?.name}{x.round && ` · ${x.round}`}</div>
      <div className="bg"><Link to={`/team/${x.home.slug}`} className="tmx"><Shield team={x.home} size={56} />{x.home.name}</Link>
        <div><div className={'big' + (live ? ' lv' : '')}>{sc ? `${x.home_score ?? 0} - ${x.away_score ?? 0}` : 'v'}</div><div className={live ? 'livetag' : 'mu'}>{live ? <><span className="dot" style={{ background: '#fff' }} />{x.status === 'halftime' ? 'HALF TIME' : `LIVE ${liveMinute(x)}`}</> : x.status === 'finished' ? 'FULL TIME' : fmtDT(x.kickoff_at)}</div></div>
        <Link to={`/team/${x.away.slug}`} className="tmx"><Shield team={x.away} size={56} />{x.away.name}</Link></div>
      <div className="mu" style={{ marginTop: 8 }}>{fmtDT(x.kickoff_at)}{x.venue && ` · ${x.venue}`}</div></div>
      <Tabs value={tab} onChange={setTab} tabs={[['summary', 'Summary'], ['stats', 'Stats'], ['players', 'Players & ratings'], ['table', 'Table']]} />
      {tab === 'summary' && <div className="card flat"><div className="hd">Match events</div><Q s={ev} empty="No events recorded yet.">{d => d.map(e => <div className="ev" key={e.id}><b>{e.minute}&apos;</b><span><EvIcon type={e.event_type} /></span><span>{e.event_type === 'substitution' ? <>{e.players?.full_name} <span className="mu">on for {e.out?.full_name}</span></> : e.players?.full_name || e.event_type.replace('_', ' ')}{e.event_type === 'own_goal' && ' (og)'}{e.event_type === 'penalty_goal' && ' (pen)'}{e.assist && <span className="mu"> · assist {e.assist.full_name}</span>} <span className="mu">{e.teams?.name}</span></span></div>)}</Q></div>}
      {tab === 'stats' && <div className="card flat"><div className="hd">Team statistics</div><Q s={ts} empty="No team statistics yet.">{() => <><Bar label="Possession" a={T(x.home.id).possession} b={T(x.away.id).possession} pct /><Bar label="Shots" a={T(x.home.id).shots} b={T(x.away.id).shots} /><Bar label="Shots on target" a={T(x.home.id).shots_on_target} b={T(x.away.id).shots_on_target} /></>}</Q></div>}
      {tab === 'players' && <div className="card flat"><div className="hd"><span>Player ratings <span className="badge">AI rating</span></span></div><Q s={ps} empty="No player statistics yet.">{d => [x.home, x.away].map(t => <div key={t.id}><div className="lgh"><Shield team={t} size={16} />{t.name}</div>{d.filter(r => r.team_id === t.id).sort((a, b) => (R[b.players.id] || 0) - (R[a.players.id] || 0)).map((r, i) => <Link key={i} to={`/player/${r.players.slug}`} className="prow"><RatingBadge v={R[r.players.id]} size="sm" /><span className="nm">{r.players.full_name} {R[r.players.id] === best && best > 0 && <Icon name="star" size={14} color="var(--y)" />}<div>{r.position} · {r.minutes} min · {Object.entries(r.stats || {}).filter(([, v]) => +v).map(([k, v]) => `${k.replace('_', ' ')} ${v}`).join(', ')}</div></span></Link>)}</div>)}</Q></div>}
      {tab === 'table' && (x.season_id ? <div className="card flat"><Standings seasonId={x.season_id} highlight={x.home.id} relegationCount={x.competitions?.slug === 'nbs-bank-national-division-league' ? 4 : 3} /></div> : <Empty>No table for this match.</Empty>)}</>; }}</Q>;
}
