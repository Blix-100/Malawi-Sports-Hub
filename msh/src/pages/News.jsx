import { Link, useParams } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q, Empty } from '../components/ui';
import { fmtDate } from '../lib/time';
export function NewsList() {
  const s = useQuery(() => q(supabase.from('news').select('slug,title,summary,image_url,published_at,sports(name)').eq('status', 'published').order('published_at', { ascending: false })));
  return <><h1>News</h1><Q s={s} empty="No news published yet.">{d => d.map(n => <Link key={n.slug} to={`/news/${n.slug}`} className="card" style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}><h3>{n.title}</h3><div className="mu">{fmtDate(n.published_at)} {n.sports?.name && `· ${n.sports.name}`}</div>{n.summary}</Link>)}</Q></>;
}
export function NewsItem() {
  const { slug } = useParams();
  const s = useQuery(async () => (await q(supabase.from('news').select('*').eq('slug', slug)))[0], [slug]);
  return <Q s={s}>{n => n ? <article className="card"><h1>{n.title}</h1><div className="mu">{fmtDate(n.published_at)}</div>{n.image_url && <img src={n.image_url} alt="" style={{ maxWidth: '100%', borderRadius: 8 }} />}<div style={{ whiteSpace: 'pre-wrap' }}>{n.body}</div></article> : <Empty>Article not found.</Empty>}</Q>;
}
