// Goal alerts: listens to live score changes (Supabase Realtime) and shows an in-app toast,
// plays a short chime, vibrates, and (if allowed) sends a browser notification.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from './supabase';
import { Icon } from '../components/Icons';

const DEF = { on: true, sound: true, browser: false };
export const prefs = { get() { try { return { ...DEF, ...JSON.parse(localStorage.getItem('msh_notif') || '{}') }; } catch { return DEF; } }, set(p) { try { localStorage.setItem('msh_notif', JSON.stringify(p)); } catch {} } };
export function chime() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [880, 1175, 1568].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * .13; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + .24); }); } catch {} }
export const fireGoal = d => window.dispatchEvent(new CustomEvent('msh-goal', { detail: d }));
const SEL = 'id,status,minute,home_score,away_score,home:teams!matches_home_team_id_fkey(name),away:teams!matches_away_team_id_fkey(name)';

export function GoalNotifier() {
  const [toasts, setToasts] = useState([]); const seen = useRef({}); const nav = useNavigate();
  const push = d => { const pr = prefs.get(); if (!pr.on) return; const id = Math.random(); setToasts(t => [...t, { ...d, id }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 9000);
    if (pr.sound) chime(); navigator.vibrate?.([120, 60, 120]);
    if (pr.browser && 'Notification' in window && Notification.permission === 'granted') new Notification('GOAL! ' + d.line, { body: [d.scorer, d.minute && d.minute + "'"].filter(Boolean).join(' · ') }); };
  useEffect(() => { const h = e => push(e.detail); window.addEventListener('msh-goal', h); return () => window.removeEventListener('msh-goal', h); }, []);
  useEffect(() => { if (!supabase) return;
    supabase.from('matches').select(SEL).in('status', ['live', 'halftime']).then(({ data }) => (data || []).forEach(m => { seen.current[m.id] = [m.home_score ?? 0, m.away_score ?? 0]; }));
    const ch = supabase.channel('goal-alerts').on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'matches' }, async p => {
      const n = p.new, cur = [n.home_score ?? 0, n.away_score ?? 0], prev = seen.current[n.id]; seen.current[n.id] = cur;
      if (!prev || !['live', 'halftime'].includes(n.status) || !(cur[0] > prev[0] || cur[1] > prev[1])) return;
      const { data: m } = await supabase.from('matches').select(SEL).eq('id', n.id).single(); if (!m) return;
      const side = cur[0] > prev[0] ? 'home' : 'away';
      const { data: ev } = await supabase.from('match_events').select('players!match_events_player_id_fkey(full_name),assist:players!match_events_assist_player_id_fkey(full_name),teams(name)').eq('match_id', n.id).in('event_type', ['goal', 'penalty_goal', 'own_goal']).order('created_at', { ascending: false }).limit(1);
      push({ id: n.id, match: n.id, line: `${m.home.name} ${cur[0]} - ${cur[1]} ${m.away.name}`, team: side === 'home' ? m.home.name : m.away.name, scorer: ev?.[0]?.players?.full_name, assist: ev?.[0]?.assist?.full_name, minute: n.minute });
    }).subscribe();
    return () => { supabase.removeChannel(ch); }; }, []);
  return <div className="toasts">{toasts.map(t => <div key={t.id} className="toast" onClick={() => t.match && nav('/match/' + t.match)}><div className="ball"><Icon name="ball" size={30} /></div>
    <div><div className="gl">GOAL! {t.minute ? t.minute + "'" : ''}</div><div className="sc">{t.line}</div><div className="mu">{[t.team, t.scorer, t.assist && 'assist ' + t.assist].filter(Boolean).join(' · ')}</div></div></div>)}</div>;
}
