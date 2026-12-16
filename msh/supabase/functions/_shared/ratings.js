// Deterministic, explainable rating model. Used by the Edge Function (authoritative) and the UI (display only).
// Never uses photos or any non-statistical input. Written analysis is generated separately and cannot change the number.
export const MODEL_VERSION = '1.0.0';
export const UNIT = { football: 90, netball: 60, basketball: 40, 'beach-soccer': 36 };       // minutes in a full game
export const MIN_MINUTES = { football: 180, netball: 120, basketball: 100, 'beach-soccer': 48 };
export const MIN_MATCH_MINUTES = 20;
export const LABELS = { goals: 'Goals', assists: 'Assists', key_passes: 'Key passes', tackles: 'Tackles', interceptions: 'Interceptions', clearances: 'Clearances', blocks: 'Blocks', saves: 'Saves',
  goals_conceded: 'Goals conceded', clean_sheet: 'Clean sheets', deflections: 'Deflections', rebounds: 'Rebounds', turnovers: 'Turnovers', centre_pass_receives: 'Centre pass receives', points: 'Points',
  steals: 'Steals', shots: 'Shots', defensive_contributions: 'Defensive contributions', fouls: 'Fouls' };

const W = {
  football: {
    FWD: { goals: 1.4, assists: 0.9, key_passes: 0.25, tackles: 0.08, interceptions: 0.08 },
    MID: { goals: 1.1, assists: 0.9, key_passes: 0.3, tackles: 0.2, interceptions: 0.2, clearances: 0.03 },
    DEF: { goals: 1.0, assists: 0.7, key_passes: 0.15, tackles: 0.3, interceptions: 0.3, clearances: 0.12, blocks: 0.2 },
    GK:  { saves: 0.3, goals_conceded: -0.5, clean_sheet: 1.2 } },
  netball: {
    SHOOT: { goals: 0.06, assists: 0.1, rebounds: 0.12, turnovers: -0.15, interceptions: 0.3, deflections: 0.2 },
    MID:   { goals: 0.04, assists: 0.12, centre_pass_receives: 0.03, interceptions: 0.4, deflections: 0.3, turnovers: -0.15 },
    DEF:   { interceptions: 0.6, deflections: 0.4, rebounds: 0.3, turnovers: -0.15, assists: 0.05 } },
  basketball: { ALL: { points: 0.06, rebounds: 0.12, assists: 0.2, steals: 0.4, blocks: 0.4, turnovers: -0.3 } },
  'beach-soccer': {
    FIELD: { goals: 0.8, assists: 0.5, shots: 0.05, defensive_contributions: 0.12, fouls: -0.05 },
    GK:    { saves: 0.15, clean_sheet: 0.8, goals_conceded: -0.3 } } };
const ACC = {
  football:     { label: 'Passing accuracy', made: 'passes_completed', att: 'passes_attempted', base: 0.75, k: 4, min: 20, skip: ['GK'] },
  netball:      { label: 'Shooting accuracy', made: 'goals', att: 'goal_attempts', base: 0.8, k: 6, min: 10, only: ['SHOOT'] },
  basketball:   { label: 'Field-goal accuracy', made: 'fgm', att: 'fga', base: 0.45, k: 4, min: 8 } };

export function group(sport, pos) {
  const p = String(pos || '').toUpperCase();
  if (sport === 'football') return W.football[p] ? p : null;
  if (sport === 'netball') return ['GS', 'GA'].includes(p) ? 'SHOOT' : ['WA', 'C'].includes(p) ? 'MID' : ['WD', 'GD', 'GK'].includes(p) ? 'DEF' : null;
  if (sport === 'basketball') return 'ALL';
  if (sport === 'beach-soccer') return p ? (p === 'GK' ? 'GK' : 'FIELD') : null;
  return null;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const num = (s, k) => Number(s?.[k]) || 0;

export function rate(sport, position, stats, minutes, { match = false } = {}) {
  const need = match ? MIN_MATCH_MINUTES : MIN_MINUTES[sport];
  const base = { model: MODEL_VERSION, minutes: minutes || 0, data_used: { position, minutes, stats } };
  const g = group(sport, position);
  if (!g) return { ...base, eligible: false, rating: null, reason: 'Position missing or unsupported for this sport', breakdown: [] };
  if (!(minutes >= need)) return { ...base, eligible: false, rating: null, reason: `Needs at least ${need} minutes of verified data (has ${minutes || 0})`, breakdown: [] };
  const unit = UNIT[sport], f = unit / minutes, weights = W[sport][g], breakdown = [{ key: 'base', label: 'Baseline', value: null, per_game: null, weight: null, contribution: 5.5 }];
  let total = 5.5;
  for (const [k, w] of Object.entries(weights)) {
    const v = num(stats, k); if (!v) continue;
    const per = v * f, c = clamp(w * per, -2.5, 2.5);
    total += c; breakdown.push({ key: k, label: LABELS[k] || k, value: v, per_game: +per.toFixed(2), weight: w, contribution: +c.toFixed(2) });
  }
  const a = ACC[sport];
  if (a && !(a.skip || []).includes(g) && (!a.only || a.only.includes(g))) {
    const att = num(stats, a.att), made = num(stats, a.made);
    if (att >= a.min) { const acc = made / att, c = clamp((acc - a.base) * a.k, -1, 1); total += c;
      breakdown.push({ key: 'accuracy', label: a.label, value: +(acc * 100).toFixed(1) + '%', per_game: null, weight: a.k, contribution: +c.toFixed(2) }); }
  }
  return { ...base, eligible: true, reason: null, rating: +clamp(total, 1, 10).toFixed(1), breakdown };
}
