import { useEffect, useState, type FormEvent } from 'react';
import Icon from '../../components/ui/Icon';
import { APP_NAME } from '../../config/app';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import './auth.css';

interface LoginPageProps { onBackToDemo: () => void; }

export default function LoginPage({ onBackToDemo }: LoginPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset' | 'update'>('signin');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = `Account · ${APP_NAME}`;
    if (window.location.hash.includes('type=recovery')) setMode('update');
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(''); setMessage('');
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { business_name: businessName.trim() || 'My Business' } },
        });
        if (authError) throw authError;
        if (data.session) {
          setMessage('Your account is ready. Your private business workspace is being prepared.');
          onBackToDemo();
        } else {
          setMessage('Account created. Check your email to confirm your address, then sign in.');
          setMode('signin');
        }
      } else if (mode === 'update') {
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) throw authError;
        setMessage('Your password has been updated. You can continue to your workspace.');
        setMode('signin');
        setPassword('');
      } else if (mode === 'reset') {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (authError) throw authError;
        setMessage('If an account exists for this email, a password reset link has been sent.');
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
        setMessage('Signed in. Loading your cloud workspace…');
        onBackToDemo();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong. Please try again.');
    } finally { setBusy(false); }
  };

  const title = mode === 'signup' ? 'Create your business account' : mode === 'reset' ? 'Reset your password' : mode === 'update' ? 'Choose a new password' : 'Sign in';
  return <main className="auth-page">
    <section className="auth-card" aria-labelledby="auth-title">
      <div className="auth-card__brand"><span className="sidebar__logo" aria-hidden="true">B</span><strong>{APP_NAME}</strong></div>
      <h1 id="auth-title" className="auth-card__title">{title}</h1>
      <p className="auth-card__subtitle">{mode === 'signup' ? 'Create a secure account and get your own cloud workspace.' : mode === 'reset' ? 'We will email you a secure password reset link.' : mode === 'update' ? 'Set a new password for your account.' : 'Sign in to access your business from your devices.'}</p>

      {!isSupabaseConfigured && <p className="auth-notice" role="status"><Icon name="info" size={18} /><span>Cloud accounts are not configured yet. Add your Supabase project URL and anon key to the deployment environment, then run the database migration in the setup guide. The local workspace remains available.</span></p>}
      {isSupabaseConfigured && <p className="auth-notice" role="note"><Icon name="lock" size={18} /><span>Your business data is stored in a private workspace. Never share your password or Supabase service-role key.</span></p>}

      <form className="auth-form" onSubmit={(event) => void submit(event)}>
        {mode === 'signup' && <div className="field"><label className="field__label" htmlFor="business-name">Business name</label><input id="business-name" className="field__input" value={businessName} onChange={(event) => setBusinessName(event.target.value)} placeholder="My Business" maxLength={80} autoComplete="organization" /></div>}
        {mode !== 'update' && <div className="field"><label className="field__label" htmlFor="login-email">Email address</label><input id="login-email" className="field__input" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" /></div>}
        {mode !== 'reset' && <div className="field"><label className="field__label" htmlFor="login-password">Password</label><input id="login-password" className="field__input" type="password" required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} /></div>}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="auth-success" role="status">{message}</p>}
        <button type="submit" className="btn btn--primary btn--block" disabled={!isSupabaseConfigured || busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : mode === 'update' ? 'Update password' : 'Sign in'}</button>
      </form>

      <div className="auth-links">
        {mode === 'signin' && <><button type="button" className="auth-link" onClick={() => { setMode('reset'); setError(''); setMessage(''); }}>Forgot password?</button><button type="button" className="auth-link" onClick={() => { setMode('signup'); setError(''); setMessage(''); }}>Create an account</button></>}
        {mode !== 'signin' && mode !== 'update' && <button type="button" className="auth-link" onClick={() => { setMode('signin'); setError(''); setMessage(''); }}>Back to sign in</button>}
      </div>
      <div className="auth-divider" role="separator"><span>or</span></div>
      <button type="button" className="btn btn--secondary btn--block" onClick={onBackToDemo}>Continue with local workspace <Icon name="arrowRight" size={16} /></button>
      <p className="auth-card__hint">Cloud hosting uses free-tier services. Usage limits and provider policies apply.</p>
    </section>
  </main>;
}
