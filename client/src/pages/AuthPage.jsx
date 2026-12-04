import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LogIn, UserPlus, AlertCircle, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function AuthPage() {
  const { t, lang } = useLanguage();
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';

  useEffect(() => {
    if (user) {
      navigate(redirectTo, { replace: true });
    }
  }, [user, navigate, redirectTo]);

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [workshopName, setWorkshopName] = useState('My Electrical');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegister) {
        await register({
          name,
          workshopName,
          phone,
          password,
          preferredLanguage: lang,
        });
      } else {
        await login({ phone, password });
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-wrapper">
      <div className="module-card auth-card">
        <div className="auth-brand-badge">
          <div className="brand-mark" aria-hidden="true">
            <Zap size={22} strokeWidth={2.5} />
          </div>
          <div>
            <p className="auth-workshop">{t.brand.shortName}</p>
            <p className="auth-tagline">{t.brand.tagline}</p>
          </div>
        </div>

        <h1 className="module-title">
          {isRegister ? t.auth.registerTitle : t.auth.signInTitle}
        </h1>
        <p className="section-subtitle">
          {isRegister ? t.auth.registerSubtitle : t.auth.signInSubtitle}
        </p>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="auth-owner-name">
                  {t.auth.ownerNameLabel}
                </label>
                <input
                  id="auth-owner-name"
                  className="form-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.auth.ownerNamePlaceholder}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="auth-workshop-name">
                  {t.auth.workshopNameLabel}
                </label>
                <input
                  id="auth-workshop-name"
                  className="form-input"
                  type="text"
                  value={workshopName}
                  onChange={(e) => setWorkshopName(e.target.value)}
                  placeholder={t.auth.workshopNamePlaceholder}
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="auth-phone">
              {t.auth.phoneLabel}
            </label>
            <input
              id="auth-phone"
              className="form-input"
              type="tel"
              inputMode="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t.auth.phonePlaceholder}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="auth-password">
              {t.auth.passwordLabel}
            </label>
            <input
              id="auth-password"
              className="form-input"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.auth.passwordPlaceholder}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {isRegister ? <UserPlus size={19} aria-hidden="true" /> : <LogIn size={19} aria-hidden="true" />}
            <span>
              {submitting
                ? isRegister
                  ? t.auth.creatingAccount
                  : t.auth.signingIn
                : isRegister
                  ? t.auth.registerButton
                  : t.auth.signInButton}
            </span>
          </button>
        </form>

        <button
          type="button"
          className="link-switch-btn"
          onClick={() => {
            setError('');
            setMode(isRegister ? 'login' : 'register');
          }}
        >
          {isRegister ? t.auth.switchToLogin : t.auth.switchToRegister}
        </button>
      </div>
    </section>
  );
}

