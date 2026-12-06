import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  FilePlus2,
  ReceiptText,
  CheckCircle2,
  Trash2,
  ArrowRight,
  AlertCircle,
  Share2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  deleteDraftBill,
  finalizeDraftBill,
  listBills,
} from '../services/workshopStore';
import { buildWhatsAppBillUrl } from '../utils/invoiceShare';
import ConfirmDialog from '../components/ConfirmDialog';

export default function BillHistoryPage() {
  const { lang, t } = useLanguage();
  const { user } = useAuth();
  const currency = t.common.currencySymbol;
  const workshopName = user?.workshopName || t.brand.shortName;

  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBills = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBills(
        listBills({
          search,
          status: statusFilter,
          paymentStatus: paymentFilter,
        })
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, paymentFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadBills();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadBills]);

  const handleFinalize = async (billId) => {
    setError('');
    setSuccess('');
    try {
      finalizeDraftBill(billId);
      setSuccess(t.billing.finalizedSuccess);
      await loadBills();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteDraft = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      deleteDraftBill(deleteTarget._id);
      setDeleteTarget(null);
      setSuccess(t.billing.draftDeletedSuccess);
      await loadBills();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">{t.billing.historyTitle}</h1>
          <p className="section-subtitle">{t.billing.historySubtitle}</p>
        </div>
        <Link to="/billing/new" className="btn btn-primary">
          <FilePlus2 size={19} aria-hidden="true" />
          <span>{t.nav.newBill}</span>
        </Link>
      </div>

      <div className="filter-bar">
        <div className="search-bar-box" style={{ flex: 1 }}>
          <Search size={20} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="search-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.billing.searchBillsPlaceholder}
          />
        </div>
        <select
          className="form-input filter-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">{t.billing.allBills}</option>
          <option value="finalized">{t.billing.finalizedOnly}</option>
          <option value="draft">{t.billing.draftsOnly}</option>
        </select>
        <select
          className="form-input filter-select"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
        >
          <option value="all">{t.billing.allPayments}</option>
          <option value="paid">{t.billing.paymentStatuses.paid}</option>
          <option value="partial">{t.billing.paymentStatuses.partial}</option>
          <option value="unpaid">{t.billing.paymentStatuses.unpaid}</option>
        </select>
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

      {loading ? (
        <div className="empty-card">{t.common.loading}</div>
      ) : bills.length === 0 ? (
        <div className="empty-card">
          <div className="empty-icon" aria-hidden="true">
            <ReceiptText size={28} />
          </div>
          <h2 className="empty-title">{t.billing.emptyBillsTitle}</h2>
          <p className="empty-desc">{t.billing.emptyBillsDesc}</p>
          <Link to="/billing/new" className="btn btn-primary">
            <FilePlus2 size={18} aria-hidden="true" />
            <span>{t.nav.newBill}</span>
          </Link>
        </div>
      ) : (
        <div className="cards-grid">
          {bills.map((b) => {
            const badgeTone =
              b.paymentStatus === 'paid'
                ? 'status-badge-success'
                : b.paymentStatus === 'partial'
                  ? 'status-badge-warning'
                  : 'status-badge-error';

            return (
              <article key={b._id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <h2 className="entity-title">
                      {b.billNumber} • {b.customerName}
                    </h2>
                    <p className="entity-meta">
                      {b.customerPhone}
                      {b.vehicleRegistration ? ` • ${b.vehicleRegistration}` : ''}
                    </p>
                  </div>
                  <span className={`status-badge ${badgeTone}`}>
                    {b.status === 'draft'
                      ? t.billing.draftsOnly
                      : t.billing.paymentStatuses[b.paymentStatus]}
                  </span>
                </div>

                <p className="entity-notes">{b.complaint}</p>

                <div className="stock-stats-grid">
                  <div className="stock-stat-box">
                    <span className="stock-stat-label">{t.billing.totalAmountLabel}</span>
                    <strong className="stock-stat-value">
                      {currency}
                      {b.totalAmount}
                    </strong>
                  </div>
                  <div className="stock-stat-box">
                    <span className="stock-stat-label">{t.billing.balanceDueLabel}</span>
                    <strong className="stock-stat-value">
                      {currency}
                      {b.balanceDue}
                    </strong>
                  </div>
                </div>

                <p className="history-date">
                  {new Date(b.billDate).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN')}
                </p>

                <div className="entity-actions">
                  <Link to={`/bills/${b._id}`} className="btn btn-primary btn-sm">
                    <span>{t.billing.openInvoiceBtn}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                  <a
                    href={buildWhatsAppBillUrl(b, workshopName, lang, t)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-success btn-sm"
                  >
                    <Share2 size={15} aria-hidden="true" />
                    <span>{t.billing.whatsappBtn}</span>
                  </a>
                  {b.status === 'draft' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleFinalize(b._id)}
                      >
                        <CheckCircle2 size={15} aria-hidden="true" />
                        <span>{t.billing.finalizeDraftBtn}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost-danger btn-sm"
                        onClick={() => setDeleteTarget(b)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.billing.deleteDraftTitle}
        message={t.billing.deleteDraftMsg}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onConfirm={handleDeleteDraft}
        onCancel={() => setDeleteTarget(null)}
        isBusy={deleting}
      />
    </div>
  );
}

