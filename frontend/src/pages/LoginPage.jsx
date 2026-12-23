import { useId, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import BrandMark from '../components/ui/BrandMark';
import InlineMessage from '../components/ui/InlineMessage';
import StageGlyph from '../components/ui/StageGlyph';

// Quick-fill buttons for the seeded demo accounts. Shown in development, or when VITE_DEMO_ACCOUNTS=true.
const SHOW_DEMO = import.meta.env.DEV || import.meta.env.VITE_DEMO_ACCOUNTS === 'true';
const DEMO = [
  { label: 'Manager', email: 'manager@example.com' },
  { label: 'Alice (member)', email: 'alice@example.com' },
  { label: 'Bob (member)', email: 'bob@example.com' },
];

export default function LoginPage() {
  const { login, notice } = useAuth();
  const uid = useId();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await login(form);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <section className="login__intro" aria-labelledby={`${uid}-title`}>
        <BrandMark />
        <div>
          <h1 className="login__statement" id={`${uid}-title`}>Work moves <em>one step</em> at a time.</h1>
          <p className="login__lede">
            Every task sits in one of three stages. The person responsible moves it forward, and managers see at a glance what is late.
          </p>
          <div className="rail" aria-hidden="true">
            <span className="rail__step"><StageGlyph status="To Do" size={20} />To Do</span>
            <span className="rail__line" />
            <span className="rail__step"><StageGlyph status="In Progress" size={20} />In progress</span>
            <span className="rail__line" />
            <span className="rail__step"><StageGlyph status="Done" size={20} />Done</span>
          </div>
        </div>
        <p className="login__foot">Only the assignee moves a task forward; the register shows everyone where it stands.</p>
      </section>

      <section className="login__panel">
        <form className="login__form" onSubmit={submit}>
          <p className="eyebrow login__eyebrow">Workspace access</p>
          <h2>Sign in</h2>
          {notice && <InlineMessage tone="notice">{notice}</InlineMessage>}
          <div className="field">
            <label className="field__label" htmlFor={`${uid}-email`}>Email</label>
            <input id={`${uid}-email`} type="email" className="input" value={form.email} onChange={update('email')} autoComplete="username"
              required aria-invalid={Boolean(error)} aria-describedby={error ? `${uid}-error` : undefined} />
          </div>
          <div className="field">
            <label className="field__label" htmlFor={`${uid}-password`}>Password</label>
            <input id={`${uid}-password`} type="password" className="input" value={form.password} onChange={update('password')} autoComplete="current-password"
              required aria-invalid={Boolean(error)} aria-describedby={error ? `${uid}-error` : undefined} />
          </div>
          <InlineMessage id={`${uid}-error`}>{error}</InlineMessage>
          <button type="submit" className="btn btn--primary" aria-disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>

          {SHOW_DEMO && (
            <div className="demo">
              <p className="demo__label">Demo accounts (password123). Fills the form; you still press Sign in.</p>
              <div className="demo__row">
                {DEMO.map((account) => (
                  <button key={account.email} type="button" className="btn btn--sm" onClick={() => setForm({ email: account.email, password: 'password123' })}>
                    {account.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </section>
    </main>
  );
}
