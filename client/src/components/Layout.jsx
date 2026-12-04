import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus2,
  Users,
  Package,
  ReceiptText,
  BarChart3,
  Bot,
  Zap,
  LogIn,
  LogOut,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { lang, setLang, t } = useLanguage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const desktopLinks = [
    { to: '/', label: t.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/billing/new', label: t.nav.newBill, icon: FilePlus2 },
    { to: '/customers', label: t.nav.customers, icon: Users },
    { to: '/stock', label: t.nav.stock, icon: Package },
    { to: '/bills', label: t.nav.bills, icon: ReceiptText },
    { to: '/reports', label: t.nav.reports, icon: BarChart3 },
    { to: '/assistant', label: t.nav.assistant, icon: Bot },
  ];

  const mobileBottomLinks = [
    { to: '/', label: t.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/billing/new', label: t.nav.newBill, icon: FilePlus2 },
    { to: '/stock', label: t.nav.stock, icon: Package },
    { to: '/customers', label: t.nav.customers, icon: Users },
    { to: '/assistant', label: t.nav.assistant, icon: Bot },
  ];

  const handleSignOut = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container header-inner">
          <NavLink to="/" className="brand-link">
            <div className="brand-mark" aria-hidden="true">
              <Zap size={22} strokeWidth={2.5} />
            </div>
            <div className="brand-text">
              <span className="brand-title">{user?.workshopName || t.brand.shortName}</span>
              <span className="brand-subtitle">{t.brand.workshopTitle}</span>
            </div>
          </NavLink>

          <nav className="desktop-nav" aria-label="Main navigation">
            {desktopLinks.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `desktop-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="header-controls">
            <div className="lang-switch" role="group" aria-label={t.language.switchAria}>
              <button
                type="button"
                className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
              >
                {t.language.en}
              </button>
              <button
                type="button"
                className={`lang-btn ${lang === 'ta' ? 'active' : ''}`}
                onClick={() => setLang('ta')}
                aria-pressed={lang === 'ta'}
              >
                {t.language.ta}
              </button>
            </div>

            {user ? (
              <button
                type="button"
                className="header-auth-btn"
                onClick={handleSignOut}
                title={t.common.signOut}
              >
                <LogOut size={16} aria-hidden="true" />
                <span className="header-auth-label">{t.common.signOut}</span>
              </button>
            ) : (
              <Link to="/login" className="header-auth-btn">
                <LogIn size={16} aria-hidden="true" />
                <span className="header-auth-label">{t.common.signIn}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="container">{children}</div>
      </main>

      <footer className="app-footer">
        <div className="container">{t.common.footerText}</div>
      </footer>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        {mobileBottomLinks.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={21} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
