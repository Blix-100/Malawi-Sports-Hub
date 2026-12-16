import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q, Shield, Avatar, Tabs, Empty, VBadge, Missing, MatchRow, MATCH_SEL, ChartBox } from '../components/ui';
import { Standings } from '../components/data';
import { fmtDate, mwk } from '../lib/time';

export default function Team() {
  const { slug } = useParams(); const [tab, setTab] = useState('info');
  const t = useQuery(async () => (await q(supabase.from('teams').select('*,sports(name,slug)').eq('slug', slug)))[0], [slug]);
  return <Q s={t}>{team => team ? <Body team={team} tab={tab} setTab={setTab} /> : <Empty>Team not found.</Empty>}</Q>;
}
function Body({ team, tab, setTab }) {
  const ct = useQuery(() => q(supabase.from('competition_teams').select('season_id,competition_seasons(id,label,is_current,competitions(name,slug))').eq('team_id', team.id)), [team.id]);
  const squad = useQuery(() => q(supabase.from('squads').select('shirt_number,position,is_captain,players(full_name,slug,position)').eq('team_id', team.id)), [team.id]);
  const roster = useQuery(() => q(supabase.from('players').select('full_name,slug,position,shirt_number').eq('team_id', team.id).order('full_name')), [team.id]);
  const staff = useQuery(() => q(supabase.from('coaches').select('*').eq('team_id', team.id).eq('is_active', true)), [team.id]);
  const ms = useQuery(() => q(supabase.from('matches').select(MATCH_SEL).or(`home_team_id.eq.${team.id},away_team_id.eq.${team.id}`).order('kickoff_at', { ascending: false }).limit(60)), [team.id]);
  const tr = useQuery(() => q(supabase.from('transfers').select('*,players(full_name,slug),from:teams!transfers_from_team_id_fkey(name),to:teams!transfers_to_team_id_fkey(name)').or(`from_team_id.eq.${team.id},to_team_id.eq.${team.id}`).order('transfer_date', { ascending: false })), [team.id]);
  const news = useQuery(() => q(supabase.from('news').select('slug,title,published_at').eq('team_id', team.id).eq('status', 'published').order('published_at', { ascending: false })), [team.id]);
  const stand = useQuery(() => q(supabase.from('league_standings').select('*,competition_seasons(label,competitions(name))').eq('team_id', team.id)), [team.id]);
  const F = (v) => v || <Missing />;
  const soc = Object.entries(team.social || {}).filter(([, v]) => v);
  const fixtures = (ms.data || []).filter(m => !['finished'].includes(m.status)).reverse(), results = (ms.data || []).filter(m => m.status === 'finished');
  const players = squad.data?.length ? squad.data.map(s => ({ ...s.players, shirt_number: s.shirt_number, position: s.position || s.players.position, is_captain: s.is_captain })) : roster.data || [];
  return <>
    <div className="hero card"><Shield team={team} size={72} /><div style={{ flex: 1 }}><h1>{team.name}</h1><div className="mu">{team.sports.name}{team.gender !== 'unspecified' && ' · ' + team.gender}{team.is_national_team && ' · National team'} <VBadge s={team.verification_status} /></div>
      <div className="row mu">{(ct.data || []).map(r => <Link key={r.season_id} to={`/competition/${r.competition_seasons.competitions.slug}`}>{r.competition_seasons.competitions.name} {r.competition_seasons.label}</Link>)}</div></div></div>
    <Tabs value={tab} onChange={setTab} tabs={[['info', 'Club info'], ['squad', 'Squad'], ['fixtures', 'Fixtures'], ['results', 'Results'], ['stats', 'Statistics'], ['position', 'Position'], ['transfers', 'Transfers'], ['news', 'News']]} />
    {tab === 'info' && <div className="g2"><div className="card"><h3>Club information</h3><table><tbody>
      <tr><th>Location</th><td>{F(team.location || team.city)}</td></tr><tr><th>Home stadium</th><td>{F(team.stadium)}</td></tr><tr><th>Established</th><td>{F(team.founded_year)}</td></tr>
      <tr><th>Website</th><td>{team.website ? <a href={team.website} target="_blank" rel="noopener noreferrer">{team.website}</a> : <Missing />}</td></tr>
      {soc.map(([k, v]) => <tr key={k}><th>{k}</th><td><a href={v} target="_blank" rel="noopener noreferrer">{v}</a></td></tr>)}</tbody></table>
      <h3 style={{ marginTop: 12 }}>About</h3><p>{F(team.description)}</p><h3>History</h3><p style={{ whiteSpace: 'pre-wrap' }}>{F(team.history)}</p></div>
      <div className="card"><h3>Coaches and technical staff</h3><Q s={staff} empty="No staff entered yet.">{d => <table><tbody>{d.map(c => <tr key={c.id}><td>{c.full_name}</td><td className="mu">{c.role}</td></tr>)}</tbody></table>}</Q></div></div>}
    {tab === 'squad' && (players.length ? <div className="grid">{players.map(p => <Link key={p.slug} to={`/player/${p.slug}`} className="card row" style={{ textDecoration: 'none', color: 'inherit' }}><Avatar name={p.full_name} /><div>{p.shirt_number ? `#${p.shirt_number} ` : ''}{p.full_name}{p.is_captain && ' (C)'}<div className="mu">{p.position || 'position TBC'}</div></div></Link>)}</div> : <Empty>Squad not available yet.</Empty>)}
    {tab === 'fixtures' && (fixtures.length ? <div className="card">{fixtures.map(m => <MatchRow key={m.id} m={m} />)}</div> : <Empty>No fixtures.</Empty>)}
    {tab === 'results' && (results.length ? <div className="card">{results.map(m => <MatchRow key={m.id} m={m} />)}</div> : <Empty>No results.</Empty>)}
    {tab === 'stats' && <Q s={stand} empty="No statistics yet. They appear once matches are finished.">{d => d.map(r => <div className="card" key={r.id}><h3>{r.competition_seasons.competitions.name} {r.competition_seasons.label}</h3>
      <ChartBox data={{ labels: ['Played', 'Won', 'Drawn', 'Lost', 'For', 'Against', 'Points'], datasets: [{ label: team.name, data: [r.played, r.won, r.drawn, r.lost, r.gf, r.ga, r.points], backgroundColor: '#0b7a3b' }] }} options={{ plugins: { legend: { display: false } } }} /></div>)}</Q>}
    {tab === 'position' && <Q s={ct} empty="Not linked to a competition season yet.">{d => d.map(r => <div className="card" key={r.season_id}><h3>{r.competition_seasons.competitions.name} {r.competition_seasons.label}</h3><Standings seasonId={r.season_id} highlight={team.id} relegationCount={r.competition_seasons.competitions.slug === 'nbs-bank-national-division-league' ? 4 : 3} /></div>)}</Q>}
    {tab === 'transfers' && <Q s={tr} empty="No transfers recorded.">{d => <div className="card tw"><table><tbody>{d.map(x => <tr key={x.id}><td>{fmtDate(x.transfer_date)}</td><td><Link to={`/player/${x.players.slug}`}>{x.players.full_name}</Link></td><td>{x.from?.name || '?'} → {x.to?.name || '?'}</td><td>{x.transfer_type}</td><td>{mwk(x.fee_mwk)}</td></tr>)}</tbody></table></div>}</Q>}
    {tab === 'news' && <Q s={news} empty="No news.">{d => d.map(n => <Link key={n.slug} className="card" style={{ display: 'block' }} to={`/news/${n.slug}`}>{n.title} <span className="mu">{fmtDate(n.published_at)}</span></Link>)}</Q>}
  </>;
}
