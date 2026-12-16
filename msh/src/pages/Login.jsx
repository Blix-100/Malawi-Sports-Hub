import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
export default function Login() {
  const nav = useNavigate(); const [mode, setMode] = useState('in'); const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [name, setName] = useState(''); const [msg, setMsg] = useState('');
  const go = async (e) => { e.preventDefault(); setMsg('');
    if (mode === 'reset') { const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin }); return setMsg(error ? error.message : 'Check your email for a reset link.'); }
    if (pw.length < 8) return setMsg('Password must be at least 8 characters.');
    const r = mode === 'in' ? await supabase.auth.signInWithPassword({ email, password: pw }) : await supabase.auth.signUp({ email, password: pw, options: { data: { display_name: name } } });
    if (r.error) return setMsg(r.error.message); if (mode === 'up' && !r.data.session) return setMsg('Check your email to confirm your account.'); nav('/'); };
  return <form className="card" style={{ maxWidth: 380, margin: '20px auto' }} onSubmit={go}><h2>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Reset password'}</h2>
    {mode === 'up' && <><label>Name</label><input value={name} onChange={e => setName(e.target.value)} required /></>}
    <label>Email</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
    {mode !== 'reset' && <><label>Password</label><input type="password" value={pw} onChange={e => setPw(e.target.value)} required /></>}
    <div className="row" style={{ marginTop: 12 }}><button>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Sign up' : 'Send link'}</button>
      <button type="button" className="s" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>{mode === 'in' ? 'Create account' : 'Have an account?'}</button>
      {mode === 'in' && <button type="button" className="s" onClick={() => setMode('reset')}>Forgot?</button>}</div>{msg && <p className="mu">{msg}</p>}</form>;
}
