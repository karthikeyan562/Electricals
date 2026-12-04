import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Printer,
  Share2,
  Wallet,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';

function buildWhatsAppUrl(bill, workshopName, lang, t) {
  const c = t.common.currencySymbol;
  const dateStr = new Date(bill.billDate).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN');
  const lines = [
    `*${workshopName}*`,
    `${t.billing.billNoLabel}: ${bill.billNumber}`,
    `${t.billing.billDateLabel}: ${dateStr}`,
    `${t.billing.customerLabel}: ${bill.customerName}`,
    bill.vehicleRegistration ? `${t.billing.vehicleLabel}: ${bill.vehicleRegistration}` : '',
    `${t.billing.complaintLabel}: ${bill.complaint}`,
    '',
    `*${t.billing.totalAmountLabel}: ${c}${bill.totalAmount}*`,
    `${t.billing.amountReceivedLabel}: ${c}${bill.amountReceived}`,
    `${t.billing.balanceDueLabel}: ${c}${bill.balanceDue}`,
    `${t.billing.paymentStatuses[bill.paymentStatus]}`,
  ]
    .filter(Boolean)
    .join('\n');

  const digits = String(bill.customerPhone || '').replace(/\D/g, '');
  const formattedPhone = digits.length === 10 ? `91${digits}` : digits;
  const encoded = encodeURIComponent(lines);
  return formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encoded}`
    : `https://api.whatsapp.com/send?text=${encoded}`;
}

export default function InvoicePage() {
  const { id } = useParams();
  const { lang, t } = useLanguage();
  const location = useLocation();
  const currency = t.common.currencySymbol;

  const [bill, setBill] = useState(null);
  const [payments, setPayments] = useState([]);
  const [workshop, setWorkshop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(() => {
    if (location.state?.justCreated) {
      return location.state.status === 'draft'
        ? t.billing.draftSavedSuccess
        : t.billing.finalizedSuccess;
    }
    return '';
  });

  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payNotes, setPayNotes] = useState('');
  const [paying, setPaying] = useState(false);

  const loadInvoice = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest(`/bills/${id}`);
      setBill(res.bill);
      setPayments(res.payments || []);
      setWorkshop(res.workshop);
      setPayAmount(String(res.bill?.balanceDue || 0));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  const handleFinalizeDraft = async () => {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/bills/${id}/finalize`, { method: 'POST' });
      setSuccess(t.billing.finalizedSuccess);
      await loadInvoice();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setPaying(true);
    try {
      await apiRequest(`/bills/${id}/payments`, {
        method: 'POST',
        body: {
          amount: Number(payAmount),
          method: payMethod,
          notes: payNotes,
        },
      });
      setPayOpen(false);
      setPayNotes('');
      setSuccess(t.billing.paymentSuccess);
      await loadInvoice();
    } catch (err) {
      setError(err.message);
    } finally {
      setPaying(false);
    }
  };

  if (loading) return <div className="empty-card">{t.common.loading}</div>;
  if (!bill) {
    return (
      <div className="page-stack">
        <div className="alert alert-error">{error || 'Bill not found.'}</div>
        <Link to="/bills" className="btn btn-secondary">
          {t.billing.historyTitle}
        </Link>
      </div>
    );
  }

  const workshopName = workshop?.workshopName || t.brand.shortName;
  const whatsappUrl = buildWhatsAppUrl(bill, workshopName, lang, t);

  return (
    <div className="page-stack">
      <div className="page-header-row no-print">
        <Link to="/bills" className="back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          <span>{t.billing.historyTitle}</span>
        </Link>

        <div className="btn-row-wrap">
          {bill.status === 'draft' && (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleFinalizeDraft}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{t.billing.finalizeDraftBtn}</span>
            </button>
          )}
          {bill.status === 'finalized' && bill.balanceDue > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setPayAmount(String(bill.balanceDue));
                setPayOpen(true);
              }}
            >
              <Wallet size={16} aria-hidden="true" />
              <span>{t.billing.collectPaymentBtn}</span>
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            <span>{t.billing.printBtn}</span>
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-success btn-sm"
          >
            <Share2 size={16} aria-hidden="true" />
            <span>{t.billing.whatsappBtn}</span>
          </a>
        </div>
      </div>

      {error && (
        <div className="alert alert-error no-print" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="alert alert-success no-print" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      <div className="sync-banner no-print">{t.billing.whatsappHint}</div>

      <article className="invoice-sheet">
        <div className="invoice-top">
          <div>
            <h1 className="invoice-workshop">{workshopName}</h1>
            <p className="invoice-sub">{t.brand.workshopTitle}</p>
            {workshop?.phone && <p className="invoice-sub">{workshop.phone}</p>}
          </div>
          <div style={{ textAlign: 'right' }}>
            <span className="badge-navy">{t.billing.invoiceTitle}</span>
            <p className="invoice-meta-val" style={{ marginTop: 6 }}>
              {bill.billNumber}
            </p>
            <p className="invoice-sub">
              {new Date(bill.billDate).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN')}
            </p>
          </div>
        </div>

        <div className="invoice-meta-grid">
          <div>
            <span className="stock-stat-label">{t.billing.customerLabel}</span>
            <p className="invoice-meta-val">{bill.customerName}</p>
            <p className="invoice-sub">{bill.customerPhone}</p>
          </div>
          <div>
            <span className="stock-stat-label">{t.billing.vehicleLabel}</span>
            <p className="invoice-meta-val">
              {bill.vehicleRegistration || '-'}
              {bill.vehicleBrand || bill.vehicleModel
                ? ` • ${bill.vehicleBrand} ${bill.vehicleModel}`
                : ''}
            </p>
          </div>
          <div>
            <span className="stock-stat-label">{t.billing.complaintLabel}</span>
            <p className="invoice-meta-val">{bill.complaint}</p>
          </div>
        </div>

        {bill.parts?.length > 0 && (
          <div className="invoice-section">
            <h2 className="invoice-sec-title">{t.billing.step4Title}</h2>
            <div className="invoice-lines">
              {bill.parts.map((p, idx) => (
                <div key={idx} className="invoice-line">
                  <div>
                    <strong>{lang === 'ta' && p.tamilName ? p.tamilName : p.name}</strong>
                    <span className="invoice-line-sub">
                      {p.quantity} × {currency}
                      {p.unitPrice} {p.isCustom ? `(${t.billing.customBadge})` : ''}
                    </span>
                  </div>
                  <strong>
                    {currency}
                    {p.subtotal}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}

        {bill.labourItems?.length > 0 && (
          <div className="invoice-section">
            <h2 className="invoice-sec-title">{t.billing.step5Title}</h2>
            <div className="invoice-lines">
              {bill.labourItems.map((l, idx) => (
                <div key={idx} className="invoice-line">
                  <span>{l.description}</span>
                  <strong>
                    {currency}
                    {l.amount}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="invoice-totals">
          <div className="invoice-total-row">
            <span>{t.billing.partsTotalLabel}</span>
            <span>{currency}{bill.partsTotal}</span>
          </div>
          <div className="invoice-total-row">
            <span>{t.billing.labourTotalLabel}</span>
            <span>{currency}{bill.labourTotal}</span>
          </div>
          {bill.otherCharges > 0 && (
            <div className="invoice-total-row">
              <span>{t.billing.otherChargesLabel}</span>
              <span>{currency}{bill.otherCharges}</span>
            </div>
          )}
          {bill.discount > 0 && (
            <div className="invoice-total-row">
              <span>{t.billing.discountLabel}</span>
              <span>-{currency}{bill.discount}</span>
            </div>
          )}
          <div className="invoice-total-row invoice-grand-total">
            <span>{t.billing.totalAmountLabel}</span>
            <span>{currency}{bill.totalAmount}</span>
          </div>
          <div className="invoice-total-row">
            <span>{t.billing.amountReceivedLabel}</span>
            <span>{currency}{bill.amountReceived}</span>
          </div>
          <div className="invoice-total-row">
            <span>{t.billing.balanceDueLabel}</span>
            <strong>{currency}{bill.balanceDue}</strong>
          </div>
          <div className="invoice-total-row">
            <span>{t.billing.paymentMethodLabel}</span>
            <span>
              {t.billing.paymentMethods[bill.paymentMethod] || bill.paymentMethod} •{' '}
              {t.billing.paymentStatuses[bill.paymentStatus]}
            </span>
          </div>
        </div>
      </article>

      {payments.length > 0 && (
        <section className="bill-step-card no-print">
          <h2 className="bill-step-title">{t.billing.paymentHistoryTitle}</h2>
          <div className="invoice-lines" style={{ marginTop: 10 }}>
            {payments.map((p) => (
              <div key={p._id} className="invoice-line">
                <div>
                  <strong>{t.billing.paymentMethods[p.method] || p.method}</strong>
                  <span className="invoice-line-sub">
                    {new Date(p.paidAt).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN')}
                  </span>
                </div>
                <strong>
                  {currency}
                  {p.amount}
                </strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {payOpen && (
        <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2 className="modal-title">{t.billing.paymentModalTitle}</h2>
              <button type="button" className="icon-close-btn" onClick={() => setPayOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form className="form-stack" onSubmit={handleRecordPayment}>
              <div className="form-group">
                <label className="form-label" htmlFor="pay-amt">
                  {t.billing.paymentAmountLabel} ({currency})
                </label>
                <input
                  id="pay-amt"
                  className="form-input"
                  type="number"
                  min="0.01"
                  max={bill.balanceDue}
                  step="0.01"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="pay-m">{t.billing.paymentMethodLabel}</label>
                <select
                  id="pay-m"
                  className="form-input"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  <option value="cash">{t.billing.paymentMethods.cash}</option>
                  <option value="upi">{t.billing.paymentMethods.upi}</option>
                  <option value="card">{t.billing.paymentMethods.card}</option>
                  <option value="bank">{t.billing.paymentMethods.bank}</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="pay-n">{t.billing.notesLabel}</label>
                <input
                  id="pay-n"
                  className="form-input"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setPayOpen(false)}>
                  {t.common.cancel}
                </button>
                <button type="submit" className="btn btn-primary" disabled={paying}>
                  {paying ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

