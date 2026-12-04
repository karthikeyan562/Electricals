import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wrench,
  IndianRupee,
  Wallet,
  Clock,
  Boxes,
  AlertTriangle,
  FilePlus2,
  UserPlus,
  Package,
  PackagePlus,
  ReceiptText,
  BarChart3,
  Bot,
  ArrowUpRight,
  Info,
  Zap,
  ShieldCheck,
  Users,
  LogIn,
  AlertCircle,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const INITIAL_SUMMARY = {
  todaysJobs: 0,
  todaysBilling: 0,
  paymentsReceived: 0,
  pendingPayments: 0,
  totalSpareParts: 0,
  lowStockItems: 0,
  totalCustomers: 0,
  totalVehicles: 0,
};

export default function DashboardPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const currency = t.common.currencySymbol;

  const [summary, setSummary] = useState(INITIAL_SUMMARY);
  const [summaryError, setSummaryError] = useState('');

  useEffect(() => {
    if (!user) {
      setSummary(INITIAL_SUMMARY);
      setSummaryError('');
      return;
    }

    let active = true;
    async function loadSummary() {
      setSummaryError('');
      try {
        const res = await apiRequest('/dashboard/summary');
        if (active && res?.summary) {
          setSummary(res.summary);
        }
      } catch (err) {
        if (active) {
          setSummaryError(err.message);
        }
      }
    }

    loadSummary();
    return () => {
      active = false;
    };
  }, [user]);

  const workshopDisplayName = user?.workshopName || t.brand.shortName;

  const summaryCards = [
    {
      id: 'todaysJobs',
      label: t.summary.cards.todaysJobs.label,
      hint: t.summary.cards.todaysJobs.hint,
      value: String(summary.todaysJobs),
      icon: Wrench,
      tone: 'tone-navy',
    },
    {
      id: 'todaysBilling',
      label: t.summary.cards.todaysBilling.label,
      hint: t.summary.cards.todaysBilling.hint,
      value: `${currency}${summary.todaysBilling}`,
      icon: IndianRupee,
      tone: 'tone-orange',
    },
    {
      id: 'paymentsReceived',
      label: t.summary.cards.paymentsReceived.label,
      hint: t.summary.cards.paymentsReceived.hint,
      value: `${currency}${summary.paymentsReceived}`,
      icon: Wallet,
      tone: 'tone-success',
    },
    {
      id: 'pendingPayments',
      label: t.summary.cards.pendingPayments.label,
      hint: t.summary.cards.pendingPayments.hint,
      value: `${currency}${summary.pendingPayments}`,
      icon: Clock,
      tone: 'tone-warning',
    },
    {
      id: 'totalSpareParts',
      label: t.summary.cards.totalSpareParts.label,
      hint: t.summary.cards.totalSpareParts.hint,
      value: String(summary.totalSpareParts),
      icon: Boxes,
      tone: 'tone-navy',
    },
    {
      id: 'lowStockItems',
      label: t.summary.cards.lowStockItems.label,
      hint: t.summary.cards.lowStockItems.hint,
      value: String(summary.lowStockItems),
      icon: AlertTriangle,
      tone: 'tone-error',
    },
  ];

  const actionItems = [
    {
      to: '/billing/new',
      title: t.actions.items.createBill.title,
      description: t.actions.items.createBill.description,
      shortLabel: t.nav.newBill,
      icon: FilePlus2,
      primary: true,
    },
    {
      to: '/customers',
      title: t.actions.items.addCustomer.title,
      description: t.actions.items.addCustomer.description,
      shortLabel: t.nav.customers,
      icon: UserPlus,
    },
    {
      to: '/stock',
      title: t.actions.items.manageStock.title,
      description: t.actions.items.manageStock.description,
      shortLabel: t.nav.stock,
      icon: Package,
    },
    {
      to: '/stock/purchase',
      title: t.actions.items.addPurchase.title,
      description: t.actions.items.addPurchase.description,
      shortLabel: t.stock.purchaseActionBtn,
      icon: PackagePlus,
    },
    {
      to: '/bills',
      title: t.actions.items.billHistory.title,
      description: t.actions.items.billHistory.description,
      shortLabel: t.nav.bills,
      icon: ReceiptText,
    },
    {
      to: '/reports',
      title: t.actions.items.viewReports.title,
      description: t.actions.items.viewReports.description,
      shortLabel: t.nav.reports,
      icon: BarChart3,
    },
    {
      to: '/assistant',
      title: t.actions.items.openAssistant.title,
      description: t.actions.items.openAssistant.description,
      shortLabel: t.nav.assistant,
      icon: Bot,
    },
  ];

  return (
    <div>
      {/* Top Greeting & Circular Quick Strip (Reference Screen 2 Pattern) */}
      <div className="greeting-row">
        <div>
          <p className="greeting-title">
            {user ? `${t.brand.greeting} ${user.name}` : workshopDisplayName}
          </p>
          <p className="greeting-sub">
            {workshopDisplayName} • {t.brand.workshopTitle}
          </p>
        </div>
        <span className="badge-orange">
          <Zap size={14} aria-hidden="true" />
          {t.brand.tagline}
        </span>
      </div>

      <div className="quick-circle-strip" aria-label={t.actions.sectionTitle}>
        {actionItems.map(({ to, shortLabel, icon: Icon, primary }) => (
          <Link
            key={to}
            to={to}
            className={`quick-circle-item ${primary ? 'is-primary' : ''}`}
          >
            <div className="quick-circle-btn" aria-hidden="true">
              <Icon size={21} />
            </div>
            <span className="quick-circle-label">{shortLabel}</span>
          </Link>
        ))}
      </div>

      {/* Hero Showcase Card (Reference Screen 1 Luxury Automotive Pattern) */}
      <section className="hero-card" aria-labelledby="workshop-hero-heading">
        <span className="hero-watermark" aria-hidden="true">
          {workshopDisplayName.toUpperCase()}
        </span>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div className="hero-badges">
            <span className="badge-orange">
              <Zap size={14} aria-hidden="true" />
              {t.brand.heroBadge}
            </span>
            <span className="badge-navy">
              <ShieldCheck size={14} aria-hidden="true" />
              {t.brand.phaseBadge}
            </span>
          </div>
          <p className="hero-workshop-label">
            {workshopDisplayName} • {t.brand.workshopTitle}
          </p>
          <h1 id="workshop-hero-heading" className="hero-heading">
            {t.brand.heroHeading}
          </h1>
          <p className="hero-subheading">{t.brand.heroSubheading}</p>
          <div className="hero-actions">
            <Link to="/billing/new" className="btn btn-primary">
              <FilePlus2 size={19} aria-hidden="true" />
              <span>{t.brand.heroPrimaryCta}</span>
            </Link>
            <Link to="/stock" className="btn btn-secondary">
              <Package size={19} aria-hidden="true" />
              <span>{t.brand.heroSecondaryCta}</span>
            </Link>
          </div>
        </div>

        <aside className="hero-visual" aria-label={t.brand.appName}>
          <div className="hero-visual-top">
            <div>
              <h2 className="hero-visual-title">{workshopDisplayName}</h2>
              <p className="hero-visual-tagline">
                {user
                  ? `${t.auth.signedInAs}: ${user.name} (${summary.totalCustomers} ${t.nav.customers})`
                  : t.brand.tagline}
              </p>
            </div>
            <Link to="/billing/new" className="hero-spark-icon" aria-label={t.brand.heroPrimaryCta}>
              <ArrowUpRight size={22} />
            </Link>
          </div>

          <LuxuryAutoElectricalArt />

          <div className="hero-visual-pills">
            <div className="hero-mini-tile">
              <FilePlus2 size={14} aria-hidden="true" />
              <span>{t.nav.newBill}</span>
            </div>
            <div className="hero-mini-tile">
              <Package size={14} aria-hidden="true" />
              <span>{summary.totalSpareParts}</span>
            </div>
            <div className="hero-mini-tile">
              <Users size={14} aria-hidden="true" />
              <span>{summary.totalCustomers}</span>
            </div>
          </div>
        </aside>
      </section>

      <section className="section-block" aria-labelledby="summary-section-title">
        <div className="section-header">
          <h2 id="summary-section-title" className="section-title">
            {t.summary.sectionTitle}
          </h2>
          <p className="section-subtitle">{t.summary.sectionSubtitle}</p>
        </div>

        {!user ? (
          <div className="sync-banner" role="status">
            <LogIn size={18} aria-hidden="true" />
            <span>
              {t.auth.signedInPrompt}{' '}
              <Link to="/login" style={{ color: 'var(--color-primary)', fontWeight: 700 }}>
                {t.common.signIn}
              </Link>
            </span>
          </div>
        ) : summaryError ? (
          <div className="alert alert-error" role="alert" style={{ marginBottom: '16px' }}>
            <AlertCircle size={18} aria-hidden="true" />
            <span>{summaryError}</span>
          </div>
        ) : (
          <div className="sync-banner" role="status">
            <Info size={18} aria-hidden="true" />
            <span>{t.summary.syncNotice}</span>
          </div>
        )}

        <div className="summary-grid">
          {summaryCards.map(({ id, label, hint, value, icon: Icon, tone }) => (
            <article key={id} className="summary-card">
              <div className="summary-card-content">
                <p className="summary-label">{label}</p>
                <p className="summary-value">{value}</p>
                <p className="summary-hint">{hint}</p>
              </div>
              <div className={`summary-icon ${tone}`} aria-hidden="true">
                <Icon size={22} />
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section-block" aria-labelledby="actions-section-title">
        <div className="section-header">
          <h2 id="actions-section-title" className="section-title">
            {t.actions.sectionTitle}
          </h2>
          <p className="section-subtitle">{t.actions.sectionSubtitle}</p>
        </div>

        <div className="actions-grid">
          {actionItems.map(({ to, title, description, icon: Icon, primary }) => (
            <Link
              key={to}
              to={to}
              className={`action-card ${primary ? 'action-card-primary' : ''}`}
            >
              <div className="action-icon" aria-hidden="true">
                <Icon size={23} />
              </div>
              <div className="action-body">
                <h3 className="action-title">{title}</h3>
                <p className="action-desc">{description}</p>
              </div>
              <div className="action-arrow-circle" aria-hidden="true">
                <ArrowUpRight size={18} strokeWidth={2.5} />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function LuxuryAutoElectricalArt() {
  return (
    <svg
      className="hero-car-art"
      viewBox="0 0 360 130"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="headlightGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#F5B427" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#F5B427" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="carBody" x1="40" y1="20" x2="320" y2="115" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2B313E" />
          <stop offset="50%" stopColor="#191D26" />
          <stop offset="100%" stopColor="#0E1117" />
        </linearGradient>
      </defs>

      <ellipse cx="90" cy="80" rx="48" ry="24" fill="url(#headlightGlow)" />
      <ellipse cx="270" cy="80" rx="48" ry="24" fill="url(#headlightGlow)" />

      {/* Sleek front car silhouette */}
      <path
        d="M58 92 C58 76, 68 62, 88 54 L112 30 C124 20, 146 16, 180 16 C214 16, 236 20, 248 30 L272 54 C292 62, 302 76, 302 92 L298 106 C296 112, 286 114, 274 114 L254 114 L248 105 L112 105 L106 114 L86 114 C74 114, 64 112, 62 106 Z"
        fill="url(#carBody)"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.5"
      />

      {/* Windshield */}
      <path
        d="M118 33 C130 24, 150 22, 180 22 C210 22, 230 24, 242 33 L258 53 C232 50, 206 49, 180 49 C154 49, 128 50, 102 53 Z"
        fill="#0D1016"
        stroke="rgba(255,255,255,0.1)"
      />

      {/* Twin Kidney / Performance Grille */}
      <rect x="148" y="72" width="28" height="22" rx="7" fill="#0B0D12" stroke="rgba(255,255,255,0.2)" />
      <rect x="184" y="72" width="28" height="22" rx="7" fill="#0B0D12" stroke="rgba(255,255,255,0.2)" />

      {/* Glowing Amber LED Headlights */}
      <path d="M74 75 L122 72 L114 82 L76 82 Z" fill="#F5B427" />
      <path d="M286 75 L238 72 L246 82 L284 82 Z" fill="#F5B427" />

      {/* Center Electrical Voltage Pulse */}
      <path
        d="M16 116 H142 L152 104 L162 122 L174 96 L185 118 L194 109 H344"
        stroke="#F5B427"
        strokeOpacity="0.6"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
