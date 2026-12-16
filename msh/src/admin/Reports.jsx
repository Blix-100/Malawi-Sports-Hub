import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q } from '../components/ui';
import { toCSV, download } from '../lib/csv';

const TABLES = ['competitions', 'teams', 'players', 'matches', 'player_match_statistics', 'broadcasts', 'news'];
export default function Reports() {
  const s = useQuery(async () => {
    const counts = {}; for (const t of TABLES) { counts[t] = {}; for (const v of ['official', 'admin_entered', 'unverified', 'demo']) { const { count } = await supabase.from(t).select('id', { count: 'exact', head: true }).eq('verification_status', v); counts[t][v] = count || 0; } }
    const noLogo = await q(supabase.from('teams').select('name,sports(name)').is('logo_url', null).eq('is_active', true).limit(500));
    const noStadium = await q(supabase.from('teams').select('name,sports(name)').is('stadium', null).eq('is_active', true).limit(500));
    const noPhoto = await q(supabase.from('players').select('id,full_name,player_photos(id)').limit(1000));
    const links = await q(supabase.from('data_sources').select('name,url,link_http_status,link_checked_at').is('link_checked_at', null));
    return { counts, noLogo, noStadium, noPhoto: noPhoto.filter(p => !p.player_photos.length), links }; });
  return <div><h2>Reports</h2><Q s={s}>{d => <>
    <div className="card tw"><h3>Records by verification status</h3><table><thead><tr><th>Table</th><th className="n">Official</th><th className="n">Admin entered</th><th className="n">Unverified</th><th className="n">Demo</th></tr></thead><tbody>{TABLES.map(t => <tr key={t}><td>{t}</td>{['official', 'admin_entered', 'unverified', 'demo'].map(v => <td key={v} className="n">{d.counts[t][v]}</td>)}</tr>)}</tbody></table></div>
    <div className="g2">{[['Teams without a logo (placeholder shown)', d.noLogo.map(x => ({ team: x.name, sport: x.sports?.name })), 'teams-missing-logo'], ['Teams without a stadium', d.noStadium.map(x => ({ team: x.name, sport: x.sports?.name })), 'teams-missing-stadium'],
      ['Players without a photograph', d.noPhoto.map(x => ({ player: x.full_name })), 'players-missing-photo'], ['Data sources never link-checked', d.links.map(x => ({ name: x.name, url: x.url })), 'sources-unchecked']].map(([t, rows, f]) =>
      <div className="card" key={f}><div className="row sp"><h3>{t}</h3><button className="s sm" disabled={!rows.length} onClick={() => download(f + '.csv', toCSV(rows))}>CSV</button></div><b>{rows.length}</b></div>)}</div></>}</Q></div>;
}
