import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  TrendingUp,
  Wallet,
  Clock,
  Download,
  AlertTriangle,
  Package,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';

const PERIODS = ['daily', 'weekly', 'monthly', 'all'];

export default function ReportsPage() {
  const { lang, t } = useLanguage();
  const currency = t.common.currencySymbol;

  const [period, setPeriod] = useState('daily');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [downloading, setDownloading] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/reports?period=${period}`);
      setReport(res.report);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleDownloadBackup = async () => {
    setError('');
    setSuccess('');
    setDownloading(true);
    try {
      const res = await apiRequest('/reports/backup');
      const blob = new Blob([JSON.stringify(res.backup, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateTag = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `sk-electrical-backup-${dateTag}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setSuccess(t.reports.backupSuccess);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">{t.reports.pageTitle}</h1>
          <p className="section-subtitle">{t.reports.pageSubtitle}</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleDownloadBackup}
          disabled={downloading}
        >
          <Download size={18} aria-hidden="true" />
          <span>{t.reports.backupBtn}</span>
        </button>
      </div>

      <div className="tabs-row" role="tablist">
        {PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={period === p}
            className={`tab-btn ${period === p ? 'active' : ''}`}
            onClick={() => setPeriod(p)}
          >
            {t.reports.periods[p]}
          </button>
        ))}
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {loading || !report ? (
        <div className="empty-card">{t.common.loading}</div>
      ) : (
        <>
          <div className="summary-grid">
            <article className="summary-card">
              <div className="summary-card-content">
                <p className="summary-label">{t.reports.revenueLabel}</p>
                <p className="summary-value">
                  {currency}
                  {report.revenue}
                </p>
                <p className="summary-hint">
                  {t.reports.billsCountLabel}: {report.billCount}
                </p>
              </div>
              <div className="summary-icon tone-orange" aria-hidden="true">
                <IndianRupee size={22} />
              </div>
            </article>

            <article className="summary-card">
              <div className="summary-card-content">
                <p className="summary-label">{t.reports.grossProfitLabel}</p>
                <p className="summary-value">
                  {currency}
                  {report.grossProfitEstimate}
                </p>
                <p className="summary-hint">
                  {t.reports.partsCostLabel}: {currency}
                  {report.estimatedPartsCost}
                </p>
              </div>
              <div className="summary-icon tone-navy" aria-hidden="true">
                <TrendingUp size={22} />
              </div>
            </article>

            <article className="summary-card">
              <div className="summary-card-content">
                <p className="summary-label">{t.reports.cashReceivedLabel}</p>
                <p className="summary-value">
                  {currency}
                  {report.cashReceived}
                </p>
              </div>
              <div className="summary-icon tone-success" aria-hidden="true">
                <Wallet size={22} />
              </div>
            </article>

            <article className="summary-card">
              <div className="summary-card-content">
                <p className="summary-label">{t.reports.pendingBalanceLabel}</p>
                <p className="summary-value">
                  {currency}
                  {report.totalPendingBalance}
                </p>
              </div>
              <div className="summary-icon tone-warning" aria-hidden="true">
                <Clock size={22} />
              </div>
            </article>
          </div>

          <div className="sync-banner">{t.reports.grossProfitNote}</div>

          <section className="section-block">
            <div className="section-header">
              <h2 className="section-title">{t.reports.mostUsedTitle}</h2>
            </div>
            {report.mostUsedParts.length === 0 ? (
              <div className="empty-card">{t.reports.noDataText}</div>
            ) : (
              <div className="cards-grid">
                {report.mostUsedParts.map((part) => (
                  <article key={part.key} className="entity-card">
                    <div className="entity-card-top">
                      <h3 className="entity-title">
                        {lang === 'ta' && part.tamilName ? part.tamilName : part.name}
                      </h3>
                      <span className="badge-navy">
                        {t.reports.qtyUsedLabel}: {part.quantityUsed}
                      </span>
                    </div>
                    <p className="entity-meta">
                      <Package size={15} aria-hidden="true" />
                      <span>
                        {t.reports.salesValueLabel}: {currency}
                        {part.salesTotal}
                      </span>
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="section-block">
            <div className="section-header">
              <h2 className="section-title">{t.reports.lowStockTitle}</h2>
            </div>
            {report.lowStockProducts.length === 0 ? (
              <div className="empty-card">{t.reports.noDataText}</div>
            ) : (
              <div className="cards-grid">
                {report.lowStockProducts.map((item) => (
                  <article key={item._id} className="entity-card">
                    <div className="entity-card-top">
                      <h3 className="entity-title">
                        {lang === 'ta' && item.tamilName ? item.tamilName : item.name}
                      </h3>
                      <span className="status-badge status-badge-error">
                        <AlertTriangle size={13} style={{ marginRight: 4 }} />
                        {item.quantity} / {item.minStockLevel}
                      </span>
                    </div>
                    <Link to="/stock/purchase" className="btn btn-secondary btn-sm">
                      {t.stock.addPurchaseBtn}
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="section-block">
            <div className="section-header">
              <h2 className="section-title">{t.reports.purchasesTitle}</h2>
            </div>
            {report.purchaseHistory.length === 0 ? (
              <div className="empty-card">{t.reports.noDataText}</div>
            ) : (
              <div className="cards-grid">
                {report.purchaseHistory.map((h) => (
                  <article key={h._id} className="entity-card">
                    <div className="entity-card-top">
                      <h3 className="entity-title">
                        {lang === 'ta' && h.tamilProductName ? h.tamilProductName : h.productName}
                      </h3>
                      <span className="status-badge status-badge-success">+{h.quantityChange}</span>
                    </div>
                    <p className="entity-meta">
                      {currency}
                      {h.unitCost} {h.supplierName ? `• ${h.supplierName}` : ''}
                    </p>
                    <p className="history-date">
                      {new Date(h.createdAt).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN')}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

