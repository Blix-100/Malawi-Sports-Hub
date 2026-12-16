import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery, useRealtime } from '../lib/hooks';
import { Q, Shield, Avatar, MatchRow, MATCH_SEL, Empty, Modal } from '../components/ui';
import { CompetitionStandings, LeaderTable, RatingsTable, BroadcastCard, fetchLeaders } from '../components/data';
import { TZ, fmtDate } from '../lib/time';
import { Icon } from '../components/Icons';

const dayStr = d => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const addDays = (s, n) => dayStr(new Date(new Date(s + 'T12:00:00+02:00').getTime() + n * 864e5));
export default function Home() {
  const today = dayStr(new Date()); const [day, setDay] = useState(today); const [stripStart, setStripStart] = useState(addDays(today, -3)); const [month, setMonth] = useState(today.slice(0, 7)); const [calendarOpen, setCalendarOpen] = useState(false); const [tab, setTab] = useState('all');
  const ms = useQuery(() => q(supabase.from('matches').select(MATCH_SEL).gte('kickoff_at', day + 'T00:00:00+02:00').lt('kickoff_at', addDays(day, 1) + 'T00:00:00+02:00').order('kickoff_at')), [day]);
  const upcoming = useQuery(() => q(supabase.from('matches').select(MATCH_SEL).gte('kickoff_at', new Date().toISOString()).in('status', ['scheduled', 'postponed']).order('kickoff_at')));
  const liveAll = useQuery(() => q(supabase.from('matches').select(MATCH_SEL).in('status', ['live', 'halftime']).order('kickoff_at')));
  const comps = useQuery(() => q(supabase.from('competitions').select('slug,name').eq('is_active', true).not('tier', 'is', null).order('tier').limit(6)));
  const seasons = useQuery(async () => (await q(supabase.from('competition_seasons').select('id,competitions!inner(sports!inner(slug))').eq('is_current', true).eq('competitions.sports.slug', 'football'))).map(s => s.id));
  const news = useQuery(() => q(supabase.from('news').select('slug,title,published_at').eq('status', 'published').order('published_at', { ascending: false }).limit(4)));
  const bc = useQuery(() => q(supabase.from('broadcasts').select('*,sports(name),competitions(name)').eq('is_published', true).in('status', ['live', 'upcoming']).order('kickoff_at').limit(2)));
  const sc = useQuery(() => q(supabase.from('scout_observations').select('notes,potential,players(full_name,slug,position)').eq('is_approved', true).eq('is_featured', true).limit(3)));
  useRealtime('matches', () => { ms.reload(); upcoming.reload(); liveAll.reload(); });
  const ids = seasons.data || [];
  const rows = tab === 'upcoming' ? (upcoming.data || []) : (ms.data || []).filter(m => tab === 'all' || (tab === 'live' && ['live', 'halftime'].includes(m.status)) || (tab === 'finished' && m.status === 'finished'));
  const matchState = tab === 'upcoming' ? upcoming : ms;
  const groups = rows.reduce((a, m) => { const k = m.competitions?.name || 'Other'; (a[k] ||= { c: m.competitions, list: [] }).list.push(m); return a; }, {});
  const [year, monthNumber] = month.split('-').map(Number);
  const monthDate = new Date(`${month}-01T12:00:00+02:00`);
  const leadingDays = (monthDate.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
  const stripDays = Array.from({ length: 31 }, (_, i) => addDays(stripStart, i));
  const shiftMonth = direction => {
    const target = new Date(Date.UTC(year, monthNumber - 1 + direction, 1));
    const targetMonth = `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, '0')}`;
    setMonth(targetMonth);
  };
  const liveN = (liveAll.data || []).length;
  const monthFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'long', year: 'numeric' });
  const fullDateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, dateStyle: 'full' });
  const stripDayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'short' });
  const stripDateFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric' });
  const stripMonthFmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, month: 'short' });
  const competitionLinks = (duplicate = false) => (comps.data || []).map(c => <Link key={c.slug + duplicate} tabIndex={duplicate ? -1 : undefined} to={`/competition/${c.slug}`}>{c.name}</Link>);
  return <><div className="matchday-picker">
    <div className="dates date-strip" aria-label="Select matchday">{stripDays.map(d => { const date = new Date(d + 'T12:00:00+02:00'); return <button key={d} className={d === day ? 'on' : ''} title={fullDateFmt.format(date)} aria-label={fullDateFmt.format(date)} aria-pressed={d === day} onClick={() => setDay(d)}><span>{d === today ? 'TODAY' : stripDayFmt.format(date).toUpperCase()}</span><b>{stripDateFmt.format(date)}</b><small>{stripMonthFmt.format(date)}</small></button>; })}</div>
    <button className="calendar-open" aria-label="Open calendar" title="Choose any date" onClick={() => { setMonth(day.slice(0, 7)); setCalendarOpen(true); }}><Icon name="calendar" size={20} /></button>
  </div>
  {calendarOpen && <Modal onClose={() => setCalendarOpen(false)}><div className="date-picker">
    <div className="calendar-header"><button className="calendar-nav" aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button><h2>{monthFmt.format(monthDate)}</h2><button className="calendar-nav" aria-label="Next month" onClick={() => shiftMonth(1)}>›</button></div>
    <div className="calendar-weekdays" aria-hidden="true">{['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(d => <span key={d}>{d}</span>)}</div>
    <div className="dates month-grid">{Array.from({ length: leadingDays }, (_, i) => <span className="calendar-empty" key={`empty-${i}`} aria-hidden="true" />)}{days.map(d => { const date = new Date(d + 'T12:00:00+02:00'); return <button key={d} className={d === day ? 'on' : ''} title={fullDateFmt.format(date)} aria-label={fullDateFmt.format(date)} aria-pressed={d === day} onClick={() => { setDay(d); setStripStart(addDays(d, -3)); setCalendarOpen(false); }}>{d.slice(8)}</button>; })}</div>
    <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="s" onClick={() => setCalendarOpen(false)}>Close</button></div>
  </div></Modal>}
    <div className="competition-marquee" aria-label="Competitions"><div className="competition-track">{[0, 1].map(i => <div className="competition-group" key={i} aria-hidden={i === 1 || undefined}>{competitionLinks(i === 1)}</div>)}</div></div>
    <div className="board"><div>
      <div className="tabs">{[['all', 'All'], ['live', 'Live'], ['finished', 'Finished'], ['upcoming', 'Upcoming']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}{k === 'live' && liveN > 0 && <span className="ct">{liveN}</span>}</button>)}</div>
      <Q s={matchState}>{() => !rows.length ? <Empty>No matches {tab === 'all' ? 'on ' + fmtDate(day + 'T12:00:00+02:00') : 'in this view'}.</Empty> : Object.entries(groups).map(([name, g]) => <div className="card flat" key={name}><div className="lgh">{g.c?.logo_url ? <img src={g.c.logo_url} alt="" width="18" /> : <Icon name="trophy" size={16} />}<Link to={g.c ? `/competition/${g.c.slug}` : '#'}>{name}</Link></div>{g.list.map(m => <MatchRow key={m.id} m={m} />)}</div>)}</Q>
      <div className="g2" style={{ marginTop: 12 }}><div><h2>Latest news</h2><Q s={news} empty="No news yet.">{d => <div className="card flat">{d.map(n => <Link key={n.slug} to={`/news/${n.slug}`} className="prow"><span className="nm">{n.title}<div>{fmtDate(n.published_at)}</div></span></Link>)}</div>}</Q></div>
        <div><h2>Watch live</h2><Q s={bc} empty="No broadcasts available right now.">{d => d.map(b => <BroadcastCard key={b.id} b={b} />)}</Q></div></div>
      <h2>Scout discoveries</h2><Q s={sc} empty="No featured discoveries yet.">{d => <div className="grid">{d.map((o, i) => <div key={i} className="card"><Link to={`/player/${o.players.slug}`}><b>{o.players.full_name}</b></Link> <span className="mu">{o.players.position}</span><div>{o.notes}</div><div className="mu">Potential {o.potential}/10</div></div>)}</div>}</Q></div>
    <aside>
      <CompetitionStandings slug="fdh-bank-premiership" mini />
      <RatingsTable seasonIds={ids.length ? ids : undefined} limit={6} />
      <LeaderTable title="Top scorers" loader={() => ids.length ? fetchLeaders('goals', ids, 5) : []} deps={[ids.join()]} />
      <LeaderTable title="Assist leaders" loader={() => ids.length ? fetchLeaders('assists', ids, 5) : []} deps={[ids.join()]} />
      <CompetitionStandings slug="nbs-bank-national-division-league" limit={6} mini />
      <CompetitionStandings slug="nbm-womens-premiership" limit={6} mini /></aside></div></>;
}
