import { Link, useParams } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery, useRealtime } from '../lib/hooks';
import { Q } from '../components/ui';
import { BroadcastCard } from '../components/data';
import { SPORTS } from '../lib/sports';

const TABS = [['', 'Watch Live'], ['live', 'Live Now'], ['upcoming', 'Upcoming Broadcasts'], ['replays', 'Replays'], ['highlights', 'Highlights'], ...SPORTS.map(s => [s.slug, s.name])];
export default function Watch() {
  const { tab = '' } = useParams();
  const s = useQuery(async () => { let b = supabase.from('broadcasts').select('*,sports!inner(name,slug),competitions(name)').eq('is_published', true).order('kickoff_at', { ascending: false }).limit(60);
    if (tab === 'live') b = b.eq('status', 'live'); else if (tab === 'upcoming') b = b.eq('status', 'upcoming'); else if (tab === 'replays') b = b.eq('status', 'replay_available'); else if (tab === 'highlights') b = b.eq('kind', 'highlight');
    else if (tab) b = b.eq('sports.slug', tab); return q(b); }, [tab]);
  useRealtime('broadcasts', () => s.reload());
  return <><h1>Watch Live</h1><p className="mu">Official links only. We show an embedded player only where the provider permits it; otherwise you are sent to the provider. Region, subscription and advertising rules always apply. FIFA+ availability changes per match.</p>
    <div className="tabs">{TABS.map(([k, l]) => <Link key={k} to={`/watch/${k}`} className="btn s sm" style={tab === k ? { background: 'var(--g)', color: '#fff' } : {}}>{l}</Link>)}</div>
    <Q s={s} empty="No broadcasts available right now.">{d => <div className="grid">{d.map(b => <BroadcastCard key={b.id} b={b} />)}</div>}</Q></>;
}
