import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowLeftIcon, CheckIcon, EyeIcon, EyeOffIcon, LockIcon, LogoMark, MailIcon, UserIcon } from '../components/Icons';
import LanguageToggle from '../components/LanguageToggle';
import ThemeToggle from '../components/ThemeToggle';
import { isEmail } from '../utils/format';

import { t } from '../i18n';
interface AuthPageProps {
  mode: 'login' | 'register';
}

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

const FEATURES = ['AI user stories with acceptance criteria', 'Drag-and-drop Kanban board', 'Auto-assignment by team role'];

export default function AuthPage({ mode }: AuthPageProps) {
  const { isAuthenticated, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isRegister = mode === 'register';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = (location.state as { from?: string } | null)?.from ?? '/app';

  if (isAuthenticated) return <Navigate to={redirectTo} replace />;

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    if (isRegister && !name.trim()) next.name = t('Enter your name');
    if (!email.trim()) next.email = t('Enter your email');
    else if (!isEmail(email.trim())) next.email = t('Enter a valid email like name@company.com');
    if (!password) next.password = t('Enter your password');
    else if (isRegister && password.length < 6) next.password = t('Use at least 6 characters');
    return next;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      if (isRegister) await register(name.trim(), email.trim(), password, remember);
      else await login(email.trim(), password, remember);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('Something went wrong. Try again.'));
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-brand">
        <div className="auth-brand-inner">
          <Link to="/" className="auth-logo">
            <LogoMark size={44} />
            <span>{t("AI Sprint")}</span>
          </Link>
          <h1>{t("Plan smarter.")}{" "}<em>{t("Ship faster.")}</em></h1>
          <p>{t("Describe a goal and get a ready-to-work sprint board in seconds.")}</p>
          <ul className="feature-list">
            {FEATURES.map((f) => (
              <li key={t(f)}>
                <span className="feature-check">
                  <CheckIcon width={12} height={12} strokeWidth={3} />
                </span>
                {f}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-top">
          <Link to="/" className="back-link">
            <ArrowLeftIcon width={16} height={16} /> {t("Home")}</Link>
          <div className="d-flex align-items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
        <div className="auth-card">
          <h2>{isRegister ? t("Create your account") : t("Welcome back")}</h2>
          <p className="muted mb-3">
            {isRegister
              ? t("Set up your workspace in under a minute.")
              : t("Please enter your credentials to access your sprint workspace.")}
          </p>

          <div className="segmented" role="tablist" aria-label={t("Sign in or create account")}>
            <Link to="/login" role="tab" aria-selected={!isRegister} className={!isRegister ? 'active' : ''}>
              {t("Sign In")}</Link>
            <Link to="/register" role="tab" aria-selected={isRegister} className={isRegister ? 'active' : ''}>
              {t("Create Account")}</Link>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {isRegister && (
              <div className="field mb-3">
                <label htmlFor="name">{t("Full name")}</label>
                <div className={`input-wrap${errors.name ? " invalid" : ''}`}>
                  <UserIcon />
                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder={t("Your name")}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={!!errors.name}
                  />
                </div>
                {errors.name && <p className="field-error">{errors.name}</p>}
              </div>
            )}

            <div className="field mb-3">
              <label htmlFor="email">{t("Work email")}</label>
              <div className={`input-wrap${errors.email ? " invalid" : ''}`}>
                <MailIcon />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder={t("name@company.com")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={!!errors.email}
                />
              </div>
              {errors.email && <p className="field-error">{errors.email}</p>}
            </div>

            <div className="field mb-3">
              <label htmlFor="password">{t("Password")}</label>
              <div className={`input-wrap${errors.password ? " invalid" : ''}`}>
                <LockIcon />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder={isRegister ? t("At least 6 characters") : t("Enter your password")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!!errors.password}
                />
                <button
                  type="button"
                  className="eye-btn"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t("Hide password") : t("Show password")}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              {errors.password && <p className="field-error">{errors.password}</p>}
            </div>

            <label className="check-row">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <span>{t("Keep me logged in")}</span>
            </label>

            {formError && (
              <div className="form-error" role="alert">
                {formError}
              </div>
            )}

            <button type="submit" className="btn btn-gold btn-lg w-100" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="spinner" /> {isRegister ? t("Creating account…") : t("Signing in…")}
                </>
              ) : isRegister ? (
                t('Create account')
              ) : (
                t('Sign in')
              )}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
