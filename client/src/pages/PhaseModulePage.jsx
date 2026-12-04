import { Link } from 'react-router-dom';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function PhaseModulePage({ moduleKey }) {
  const { t } = useLanguage();
  const info = t.roadmap.phases[moduleKey];

  return (
    <section className="module-card" aria-labelledby="module-title">
      <div className="module-icon" aria-hidden="true">
        <CalendarClock size={28} />
      </div>
      <span className="badge-orange">{t.roadmap.statusLabel}</span>
      <h1 id="module-title" className="module-title">
        {info.title}
      </h1>
      <p className="module-phase">{info.phase}</p>
      <p className="module-desc">{info.description}</p>
      <div className="module-note">{t.roadmap.notBuiltNotice}</div>
      <Link to="/" className="btn btn-primary">
        <ArrowLeft size={18} aria-hidden="true" />
        <span>{t.roadmap.backToDashboard}</span>
      </Link>
    </section>
  );
}

