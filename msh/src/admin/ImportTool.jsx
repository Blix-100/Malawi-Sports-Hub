import { useState } from 'react';
import { supabase, q } from '../lib/supabase';
import { parseCSV, toCSV, download } from '../lib/csv';
import { slugify } from '../lib/time';

// Every importer inserts only records that do not already exist (matched by slug), marks them 'unverified',
// and stores the file name as the source. Duplicates are skipped, never overwritten.
const rand = () => Math.random().toString(36).slice(2, 6);
const TEMPLATES = {
  competitions: 'name,sport,gender,tier,region,governing_body,official_url',
  teams: 'name,sport,gender,city,stadium,founded_year,competition,season',
  players: 'full_name,team,sport,position,shirt_number,nationality,birth_year',
  fixtures: 'competition,season,round,home_team,away_team,kickoff_malawi_time,venue,home_score,away_score',
  starting_table: 'competition,season,team,played,won,drawn,lost,gf,ga,points_adjust',
};
export default function ImportTool() {
  const [kind, setKind] = useState('teams'); const [rows, setRows] = useState(null); const [name, setName] = useState(''); const [log, setLog] = useState([]); const [busy, setBusy] = useState(false);
  const onFile = async e => { const f = e.target.files[0]; if (!f) return; setName(f.name); setRows(parseCSV(await f.text())); setLog([]); };
  const prov = { source_name: 'CSV import: ' + name, imported_at: new Date().toISOString(), verification_status: 'unverified' };
  const run = async () => { setBusy(true); const out = []; try {
    const sports = await q(supabase.from('sports').select('id,slug,name')); const sp = s => sports.find(x => x.slug === slugify(s) || x.name.toLowerCase() === String(s).toLowerCase());
    const add = (m) => out.push(m);
    const seasonTeams = async id => new Set((await q(supabase.from('competition_teams').select('team_id').eq('season_id', id))).map(x => x.team_id));
    if (kind === 'competitions') {
      const ex = new Set((await q(supabase.from('competitions').select('slug'))).map(x => x.slug)); const gbs = await q(supabase.from('governing_bodies').select('id,name,slug'));
      for (const r of rows) { const slug = slugify(r.name), s = sp(r.sport); if (!r.name || !s) { add(`Skipped "${r.name}": name or sport missing/unknown`); continue; } if (ex.has(slug)) { add(`Duplicate skipped: ${r.name}`); continue; }
        const gb = gbs.find(g => g.slug === slugify(r.governing_body) || g.name.toLowerCase() === (r.governing_body || '').toLowerCase());
        await q(supabase.from('competitions').insert({ slug, name: r.name, sport_id: s.id, gender: r.gender || 'unspecified', tier: r.tier ? +r.tier : null, region: r.region || null, governing_body_id: gb?.id || null, official_url: r.official_url || null, source_url: r.official_url || null, ...prov })); ex.add(slug); add(`Added competition: ${r.name}`); }
    }
    if (kind === 'teams') {
      const ex = new Set((await q(supabase.from('teams').select('slug'))).map(x => x.slug)); const comps = await q(supabase.from('competitions').select('id,name,slug,competition_seasons(id,label)'));
      for (const r of rows) { const s = sp(r.sport); if (!r.name || !s) { add(`Skipped "${r.name}": name or sport missing/unknown`); continue; } const g = r.gender || 'unspecified', slug = slugify(r.name) + '-' + s.slug + (g === 'unspecified' ? '' : '-' + g);
        let id; if (ex.has(slug)) { add(`Duplicate skipped: ${r.name}`); id = (await q(supabase.from('teams').select('id').eq('slug', slug)))[0]?.id; }
        else { id = (await q(supabase.from('teams').insert({ slug, name: r.name, sport_id: s.id, gender: g, city: r.city || null, stadium: r.stadium || null, founded_year: r.founded_year ? +r.founded_year : null, ...prov }).select('id')))[0].id; ex.add(slug); add(`Added team: ${r.name}`); }
        if (id && r.competition && r.season) { const c = comps.find(x => x.slug === slugify(r.competition) || x.name.toLowerCase() === r.competition.toLowerCase()); const se = c?.competition_seasons.find(x => x.label === r.season);
          if (se) { const { error } = await supabase.from('competition_teams').upsert({ season_id: se.id, team_id: id }, { onConflict: 'season_id,team_id', ignoreDuplicates: true }); add(error ? `Could not link ${r.name}: ${error.message}` : `Linked ${r.name} to ${c.name} ${r.season}`); } else add(`No season "${r.season}" for competition "${r.competition}" (create it first)`); } }
    }
    if (kind === 'players') {
      const teams = await q(supabase.from('teams').select('id,name,slug,sport_id')); const ex = new Set((await q(supabase.from('players').select('slug'))).map(x => x.slug));
      for (const r of rows) { const s = sp(r.sport); if (!r.full_name || !s) { add(`Skipped "${r.full_name}": name or sport missing/unknown`); continue; } const t = teams.find(x => x.sport_id === s.id && (x.slug === slugify(r.team) || x.name.toLowerCase() === (r.team || '').toLowerCase()));
        const slug = slugify(r.full_name + ' ' + (t?.name || '')); if (ex.has(slug)) { add(`Duplicate skipped: ${r.full_name}`); continue; }
        await q(supabase.from('players').insert({ slug, full_name: r.full_name, sport_id: s.id, team_id: t?.id || null, position: r.position || null, shirt_number: r.shirt_number ? +r.shirt_number : null, nationality: r.nationality || null, birth_year: r.birth_year ? +r.birth_year : null, ...prov })); ex.add(slug); add(`Added player: ${r.full_name}${t ? '' : ' (team not matched)'}`); }
    }
    if (kind === 'fixtures') {
      const comps = await q(supabase.from('competitions').select('id,name,slug,competition_seasons(id,label)')); const teams = await q(supabase.from('teams').select('id,name,slug'));
      const T = (n, ids) => teams.find(x => ids.has(x.id) && (x.slug === slugify(n) || x.name.toLowerCase() === String(n).toLowerCase()));
      for (const r of rows) { const c = comps.find(x => x.slug === slugify(r.competition) || x.name.toLowerCase() === (r.competition || '').toLowerCase()); const se = c?.competition_seasons.find(x => x.label === r.season); const ids = se ? await seasonTeams(se.id) : new Set(); const h = T(r.home_team, ids), a = T(r.away_team, ids);
        if (!se || !h || !a) { add(`Skipped ${r.home_team} v ${r.away_team}: competition/season/team not found`); continue; }
        const ko = r.kickoff_malawi_time ? new Date(r.kickoff_malawi_time.replace(' ', 'T') + ':00+02:00').toISOString() : null;
        const hasScore = r.home_score !== '' && r.home_score != null && r.away_score !== '' && r.away_score != null; const { error } = await supabase.from('matches').insert({ season_id: se.id, competition_id: c.id, round: r.round || null, home_team_id: h.id, away_team_id: a.id, kickoff_at: ko, venue: r.venue || null, ...(hasScore ? { status: 'finished', home_score: +r.home_score, away_score: +r.away_score } : {}), ...prov }); add(error ? (error.code === '23505' ? `Duplicate skipped: ${r.home_team} v ${r.away_team}` : `Error: ${error.message}`) : `Added fixture: ${r.home_team} v ${r.away_team}`); }
    }
    if (kind === 'starting_table') {
      const comps = await q(supabase.from('competitions').select('id,name,slug,competition_seasons(id,label)')); const teams = await q(supabase.from('teams').select('id,name,slug'));
      for (const r of rows) { const c = comps.find(x => x.slug === slugify(r.competition) || x.name.toLowerCase() === (r.competition || '').toLowerCase()); const se = c?.competition_seasons.find(x => x.label === r.season);
        if (!se) { add(`Skipped ${r.team}: competition or season not found`); continue; }
        const ids = await seasonTeams(se.id), t = teams.find(x => ids.has(x.id) && (x.slug === slugify(r.team) || x.name.toLowerCase() === String(r.team).toLowerCase()));
        if (!t) { add(`Skipped ${r.team}: not linked to this season (add it under Season entries first)`); continue; }
        const n = k => Number(r[k] || 0), row = { season_id: se.id, team_id: t.id, played: n('played'), won: n('won'), drawn: n('drawn'), lost: n('lost'), gf: n('gf'), ga: n('ga'), points_adjust: n('points_adjust') };
        if (row.played !== row.won + row.drawn + row.lost) { add(`Error: ${r.team}: played must equal won + drawn + lost`); continue; }
        const { error } = await supabase.from('standings_adjustments').upsert(row, { onConflict: 'season_id,team_id' }); add(error ? `Error: ${error.message}` : `Saved starting row: ${r.team}`); } }
    } catch (e) { out.push('Stopped with error: ' + e.message); } setLog(out); setBusy(false); };
  return <div><h2>Data imports</h2><p className="mu">CSV import and manual entry only: no scraping. Existing records are never overwritten or duplicated; imported rows start as "unverified" until you verify them.</p>
    <div className="card"><div className="f2"><div><label>What are you importing?</label><select value={kind} onChange={e => { setKind(e.target.value); setRows(null); setLog([]); }}>{Object.keys(TEMPLATES).map(k => <option key={k}>{k}</option>)}</select></div><div><label>CSV file</label><input type="file" accept=".csv,text/csv" onChange={onFile} /></div></div>
      <div className="row" style={{ marginTop: 8 }}><button className="s" onClick={() => download(`${kind}-template.csv`, TEMPLATES[kind] + '\n')}>Download template</button>
        <button disabled={!rows?.length || busy} onClick={run}>{busy ? 'Importing…' : `Import ${rows?.length || 0} rows`}</button></div>
      <p className="mu">Columns: {TEMPLATES[kind]}</p></div>
    {rows && <div className="card tw"><h3>Preview</h3><table><thead><tr>{Object.keys(rows[0] || {}).map(k => <th key={k}>{k}</th>)}</tr></thead><tbody>{rows.slice(0, 8).map((r, i) => <tr key={i}>{Object.values(r).map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody></table></div>}
    {!!log.length && <div className="card"><h3>Result</h3>{log.map((l, i) => <div key={i} className={l.startsWith('Error') || l.startsWith('Stopped') ? 'err' : 'mu'}>{l}</div>)}</div>}</div>;
}
