import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import BrandLogo from './BrandLogo';
import './AdvisorAuthForm.css';

function Field({ label, name, error, hint, type, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <div className="relative">
        <input
          {...inputProps}
          id={name}
          name={name}
          type={isPassword && visible ? 'text' : type}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${name}-message` : undefined}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-controls={name}
            onClick={() => setVisible((prev) => !prev)}
          >
            {visible ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        )}
      </div>
      {error || hint ? (
        <p id={`${name}-message`} className="auth-message" role={error ? 'alert' : undefined}>
          {error || hint}
        </p>
      ) : null}
    </div>
  );
}

export default function AdvisorAuthForm({
  registering = false, form, onChange, onSubmit, error, fieldErrors, submitting,
}) {
  const action = registering ? 'Create account' : 'Sign in';
  const pending = registering ? 'Creating account…' : 'Signing in…';

  return (
    <main className="advisor-auth">
      <div className="auth-content">
        <BrandLogo showSubtitle={false} width={144} />
        <h1>{registering ? 'Create advisor account' : 'Advisor sign in'}</h1>
        {error && <p role="alert" className="mb-5 text-sm">{error}</p>}
        <form onSubmit={onSubmit} noValidate>
          {registering && (
            <Field
              name="name"
              label="Full name"
              type="text"
              autoComplete="name"
              placeholder="Ananya Sharma"
              value={form.name}
              onChange={onChange}
              error={fieldErrors.name}
            />
          )}
          <Field
            name="email"
            label="Work email"
            type="email"
            autoComplete="username"
            placeholder="advisor@firm.com"
            value={form.email}
            onChange={onChange}
            error={fieldErrors.email}
          />
          <Field
            name="password"
            label="Password"
            type="password"
            autoComplete={registering ? 'new-password' : 'current-password'}
            value={form.password}
            onChange={onChange}
            error={fieldErrors.password}
            hint={registering ? 'Use at least 8 characters, including a letter and a number.' : undefined}
          />
          <button type="submit" disabled={submitting}>
            {submitting ? pending : action}
          </button>
        </form>
        <p className="auth-switch">
          {registering ? 'Already registered? ' : 'New advisor? '}
          <Link to={registering ? '/login' : '/register'}>
            {registering ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </main>
  );
}
