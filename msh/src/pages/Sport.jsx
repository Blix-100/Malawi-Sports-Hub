import { Link, useParams } from 'react-router-dom';
import { supabase, q } from '../lib/supabase';
import { useQuery } from '../lib/hooks';
import { Q, Shield, Empty, VBadge } from '../components/ui';
import { SPORTS } from '../lib/sports';

function CompList({ list }) {
  return <Q s={{ data: list }} empty="No competitions to show yet.">{d => <div className="grid">{d.map(c => <Link key={c.slug} to={`/competition/${c.slug}`} className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
    <div className="row sp"><div className="row" style={{ flexWrap: 'nowrap' }}>{c.logo_url && <img src={c.logo_url} alt="" style={{ width: 36, height: 36, objectFit: 'contain', flex: 'none' }} />}<b>{c.name}</b></div><VBadge s={c.verification_status} /></div><div className="mu">{[c.tier && `Tier ${c.tier}`, c.region, c.gender !== 'unspecified' && c.gender, c.is_archived && 'archived'].filter(Boolean).join(' · ')}</div></Link>)}</div>}</Q>;
}
export function Competitions() {
  const s = useQuery(() => q(supabase.from('competitions').select('slug,name,logo_url,tier,region,gender,verification_status,is_archived,sports(name,slug)').eq('is_active', true).order('tier', { nullsFirst: false })));
  return <><h1>Competitions</h1><Q s={s}>{d => SPORTS.map(sp => <div key={sp.slug}><h2>{sp.name}</h2><CompList list={d.filter(c => c.sports.slug === sp.slug)} /></div>)}</Q></>;
}
export function Sport() {
  const { slug } = useParams(); const sp = SPORTS.find(x => x.slug === slug);
  const comps = useQuery(() => q(supabase.from('competitions').select('slug,name,logo_url,tier,region,gender,verification_status,is_archived,sports!inner(slug)').eq('sports.slug', slug).eq('is_active', true).order('tier', { nullsFirst: false })), [slug]);
  const teams = useQuery(() => q(supabase.from('teams').select('slug,name,logo_url,gender,is_national_team,sports!inner(slug)').eq('sports.slug', slug).eq('is_active', true).order('name')), [slug]);
  if (!sp) return <Empty>Unknown sport.</Empty>;
  return <><h1>{sp.name}</h1>
    {slug === 'beach-soccer' && <div className="card"><b>Beach Soccer</b><div className="mu">Governed by the National Beach Soccer Association under FAM (<a href="https://fam.mw/nbfa/" target="_blank" rel="noopener noreferrer">fam.mw/nbfa</a>). No national league or clubs are listed until officially confirmed.</div></div>}
    {slug === 'basketball' && <div className="card mu">Team entries below are a starter directory, not a confirmed list of current participants.</div>}
    <h2>Competitions</h2><Q s={comps}>{d => <CompList list={d} />}</Q>
    <h2>Teams</h2><Q s={teams} empty="No teams yet.">{d => <div className="grid">{d.map(t => <Link key={t.slug} to={`/team/${t.slug}`} className="card row" style={{ textDecoration: 'none', color: 'inherit' }}><Shield team={t} size={32} /><div>{t.name}<div className="mu">{t.is_national_team ? 'National team' : t.gender !== 'unspecified' ? t.gender : ''}</div></div></Link>)}</div>}</Q></>;
}
