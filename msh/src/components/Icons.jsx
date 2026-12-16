// Simple line icons (no emoji). Colour follows the surrounding text unless `color` is given.
const P = {
  ball: <><circle cx="12" cy="12" r="9.5" /><path d="M12 7.6l3.7 2.7-1.4 4.4H9.7L8.3 10.3z" /><path d="M12 7.6V2.6M15.7 10.3l4.7-1.5M14.3 14.7l2.9 4M9.7 14.7l-2.9 4M8.3 10.3L3.6 8.8" /></>,
  basket: <><circle cx="12" cy="12" r="9.5" /><path d="M2.5 12h19M12 2.5v19M5 5.5c3 3 3 10 0 13M19 5.5c-3 3-3 10 0 13" /></>,
  trophy: <><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></>,
  tv: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M17 2l-5 5-5-5" /></>,
  star: <path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8 5.8 21l1.2-6.9-5-4.9 6.9-1z" />,
  news: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M16 13H8M16 17H8" /></>,
  bell: <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />,
  bellOff: <path d="M18 8a6 6 0 0 0-9.3-5M6.3 6.3A6 6 0 0 0 6 8c0 7-3 9-3 9h14M13.7 21a2 2 0 0 1-3.4 0M1 1l22 22" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" /></>,
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  sliders: <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />,
  logout: <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />,
  play: <path d="M6 4l14 8-14 8z" />, pause: <path d="M8 4v16M16 4v16" />, stop: <rect x="5" y="5" width="14" height="14" rx="1" />,
  undo: <path d="M3 7v6h6M21 17a9 9 0 0 0-15-6.7L3 13" />,
  swap: <path d="M16 3l4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  x: <path d="M18 6L6 18M6 6l12 12" />, clock: <><circle cx="12" cy="12" r="9.5" /><path d="M12 6v6l4 2" /></>, dot: <circle cx="12" cy="12" r="3" />,
};
const FILLED = ['star', 'play'];
export function Icon({ name, size = 18, color, style }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill={FILLED.includes(name) ? 'currentColor' : 'none'} stroke={color || 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: '-3px', flex: 'none', ...style }}>{P[name]}</svg>;
}
export const CardIcon = ({ color, size = 18 }) => <svg viewBox="0 0 24 24" width={size * .75} height={size} aria-hidden="true" style={{ verticalAlign: '-3px', flex: 'none' }}><rect x="4" y="2" width="16" height="20" rx="2.5" fill={color} /></svg>;
export function EvIcon({ type, size = 16 }) {
  if (type === 'yellow_card') return <CardIcon color="#f5c518" size={size} />;
  if (type === 'red_card') return <CardIcon color="#e5484d" size={size} />;
  if (type === 'penalty_missed') return <Icon name="x" size={size} color="#e5484d" />;
  const n = { goal: 'ball', penalty_goal: 'ball', own_goal: 'ball', basket: 'basket', substitution: 'swap', timeout: 'clock' }[type] || 'dot';
  return <Icon name={n} size={size} />;
}
export const MwMark = () => <svg viewBox="0 0 30 34" width="30" height="34" aria-hidden="true"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#22c55e" /><stop offset="1" stopColor="#0b7a3b" /></linearGradient></defs><path d="M0 0h30v22L15 34 0 22z" fill="url(#g)" /><text x="15" y="17" textAnchor="middle" fontSize="10" fontWeight="800" fill="#04210f" fontFamily="system-ui,sans-serif">MW</text></svg>;
