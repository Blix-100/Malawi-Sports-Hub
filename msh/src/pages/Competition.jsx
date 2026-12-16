import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q, Shield, Tabs, Empty, VBadge, MatchRow, MATCH_SEL } from '../components/ui';
import { Standings, LeaderTable, RatingsTable, fetchLeaders, fetchPassAccuracy } from '../components/data';
import { LEADER_KEYS } from '../lib/sports';
import { fmtDate } from '../lib/time';

export default function Competition() {
  const { slug } = useParams(); const [searchParams] = useSearchParams(); const [tab, setTab] = useState(() => searchParams.get('tab') === 'table' ? 'table' : 'overview'); const [sid, setSid] = useState(null);
  const c = useQuery(async () => (await q(supabase.from('competitions').select('*,sports(slug,name),governing_bodies(name,website),competition_seasons(id,label,is_current)').eq('slug', slug)))[0], [slug]);
  return <Q s={c}>{comp => {
    if (!comp) return <Empty>Competition not found.</Empty>;
    const seasons = [...comp.competition_seasons].sort((a, b) => b.label.localeCompare(a.label)); const season = seasons.find(x => x.id === sid) || seasons.find(x => x.is_current) || seasons[0];
    return <><div className="hero"><div className="row" style={{ flexWrap: 'nowrap' }}>{comp.logo_url && <img src={comp.logo_url} alt={`${comp.name} logo`} style={{ width: 64, height: 64, objectFit: 'contain', flex: 'none' }} />}<div><h1>{comp.name}</h1><div className="mu">{comp.sports.name} · {[comp.tier && `Tier ${comp.tier}`, comp.region, comp.gender !== 'unspecified' && comp.gender].filter(Boolean).join(' · ')} <VBadge s={comp.verification_status} /></div></div></div>
      {seasons.length > 1 && <select style={{ width: 'auto' }} value={season.id} onChange={e => setSid(e.target.value)}>{seasons.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select>}</div>
      <Tabs value={tab} onChange={setTab} tabs={[['overview', 'Overview'], ['table', 'Table'], ['fixtures', 'Fixtures'], ['results', 'Results'], ['teams', 'Teams'], ['stats', 'Player statistics'], ['awards', 'Awards'], ['news', 'News']]} />
      {!season && tab !== 'overview' && tab !== 'news' ? <Empty>No season has been created yet.</Empty> : <Body tab={tab} comp={comp} season={season} />}</>;
  }}</Q>;
}
function Body({ tab, comp, season }) {
  const sport = comp.sports.slug, sids = season ? [season.id] : [];
  const teams = useQuery(async () => season ? q(supabase.from('competition_teams').select('teams(name,slug,logo_url,city,stadium)').eq('season_id', season.id)) : [], [season?.id]);
  const fx = useQuery(() => q(supabase.from('matches').select(MATCH_SEL).eq('season_id', season?.id).in('status', ['scheduled', 'postponed', 'live', 'halftime']).order('kickoff_at')), [season?.id, tab]);
  const rs = useQuery(() => q(supabase.from('matches').select(MATCH_SEL).eq('season_id', season?.id).eq('status', 'finished').order('kickoff_at', { ascending: false })), [season?.id, tab]);
  const news = useQuery(() => q(supabase.from('news').select('slug,title,published_at,summary').eq('competition_id', comp.id).eq('status', 'published').order('published_at', { ascending: false })), [comp.id]);
  if (tab === 'overview') return <div className="card">{comp.description && <p>{comp.description}</p>}<p className="mu">Governing body: {comp.governing_bodies?.name || 'to be completed'}. {comp.official_url && <>Official source: <a href={comp.official_url} target="_blank" rel="noopener noreferrer">{comp.official_url}</a></>}</p></div>;
  if (tab === 'table') return <div className="card"><Standings seasonId={season.id} relegationCount={comp.slug === 'nbs-bank-national-division-league' ? 4 : 3} /></div>;
  if (tab === 'fixtures') return <Q s={fx} empty="No fixtures entered.">{d => <div className="card">{d.map(m => <MatchRow key={m.id} m={m} />)}</div>}</Q>;
  if (tab === 'results') return <Q s={rs} empty="No results yet.">{d => <div className="card">{d.map(m => <MatchRow key={m.id} m={m} />)}</div>}</Q>;
  if (tab === 'teams') return <Q s={teams} empty="No teams linked to this season.">{d => <div className="grid">{d.map(r => <Link key={r.teams.slug} to={`/team/${r.teams.slug}`} className="card row" style={{ textDecoration: 'none', color: 'inherit' }}><Shield team={r.teams} /><div>{r.teams.name}<div className="mu">{r.teams.stadium || r.teams.city || ''}</div></div></Link>)}</div>}</Q>;
  if (tab === 'stats' || tab === 'awards') {
    const keys = tab === 'awards' ? LEADER_KEYS[sport].slice(0, 2) : LEADER_KEYS[sport];
    return <div className="grid">{keys.map(([k, t]) => <LeaderTable key={k} title={tab === 'awards' ? t.replace('Most', 'Top') : t} loader={() => fetchLeaders(k, sids, 10)} deps={[season.id]} />)}
      {sport === 'football' && tab === 'stats' && <LeaderTable title="Highest passing accuracy (min. 100 passes, 180 min)" loader={() => fetchPassAccuracy(sids)} deps={[season.id]} />}
      <RatingsTable title={tab === 'awards' ? 'Highest-rated player' : 'Highest AI ratings'} seasonIds={sids} limit={tab === 'awards' ? 3 : 10} /></div>;
  }
  return <Q s={news} empty="No news for this competition.">{d => d.map(n => <Link key={n.slug} to={`/news/${n.slug}`} className="card" style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}><h3>{n.title}</h3><div className="mu">{fmtDate(n.published_at)}</div>{n.summary}</Link>)}</Q>;
}
