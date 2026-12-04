import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Car,
  Plus,
  Pencil,
  Trash2,
  Phone,
  ReceiptText,
  AlertCircle,
  CheckCircle2,
  X,
  FilePlus2,
  ArrowRight,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';
import ConfirmDialog from '../components/ConfirmDialog';

const EMPTY_VEHICLE = {
  registrationNumber: '',
  brand: '',
  model: '',
  notes: '',
};

export default function CustomerDetailPage() {
  const { id } = useParams();
  const { lang, t } = useLanguage();
  const currency = t.common.currencySymbol;

  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [vehicleForm, setVehicleForm] = useState(EMPTY_VEHICLE);
  const [vehicleError, setVehicleError] = useState('');
  const [savingVehicle, setSavingVehicle] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingVehicle, setDeletingVehicle] = useState(false);

  const loadCustomer = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest(`/customers/${id}`);
      setCustomer(data.customer);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  const openAddVehicle = () => {
    setEditingVehicle(null);
    setVehicleForm(EMPTY_VEHICLE);
    setVehicleError('');
    setVehicleModalOpen(true);
  };

  const openEditVehicle = (vehicle) => {
    setEditingVehicle(vehicle);
    setVehicleForm({
      registrationNumber: vehicle.registrationNumber || '',
      brand: vehicle.brand || '',
      model: vehicle.model || '',
      notes: vehicle.notes || '',
    });
    setVehicleError('');
    setVehicleModalOpen(true);
  };

  const handleSaveVehicle = async (e) => {
    e.preventDefault();
    setVehicleError('');
    setSuccess('');
    setSavingVehicle(true);
    try {
      if (editingVehicle) {
        await apiRequest(`/vehicles/${editingVehicle._id}`, {
          method: 'PUT',
          body: vehicleForm,
        });
        setSuccess(t.customers.vehicleUpdatedSuccess);
      } else {
        await apiRequest(`/customers/${id}/vehicles`, {
          method: 'POST',
          body: vehicleForm,
        });
        setSuccess(t.customers.vehicleSavedSuccess);
      }
      setVehicleModalOpen(false);
      await loadCustomer();
    } catch (err) {
      setVehicleError(err.message);
    } finally {
      setSavingVehicle(false);
    }
  };

  const handleDeleteVehicle = async () => {
    if (!deleteTarget) return;
    setDeletingVehicle(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/vehicles/${deleteTarget._id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setSuccess(t.customers.vehicleDeletedSuccess);
      await loadCustomer();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingVehicle(false);
    }
  };

  if (loading) {
    return <div className="empty-card">{t.common.loading}</div>;
  }

  if (error && !customer) {
    return (
      <div className="page-stack">
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
        <Link to="/customers" className="btn btn-secondary">
          <ArrowLeft size={18} aria-hidden="true" />
          <span>{t.customers.backToCustomers}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <Link to="/customers" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{t.customers.backToCustomers}</span>
          </Link>
          <h1 className="page-title">{customer.name}</h1>
          <p className="entity-meta">
            <Phone size={16} aria-hidden="true" />
            <span>{customer.phone}</span>
          </p>
          {customer.notes && <p className="section-subtitle">{customer.notes}</p>}
        </div>
        <div className="btn-row-wrap">
          <Link to={`/billing/new?customerId=${customer._id}`} className="btn btn-secondary">
            <FilePlus2 size={18} aria-hidden="true" />
            <span>{t.nav.newBill}</span>
          </Link>
          <button type="button" className="btn btn-primary" onClick={openAddVehicle}>
            <Plus size={19} aria-hidden="true" />
            <span>{t.customers.addVehicleBtn}</span>
          </button>
        </div>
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

      <section className="section-block">
        <div className="section-header">
          <h2 className="section-title">{t.customers.vehiclesTitle}</h2>
        </div>

        {customer.vehicles?.length === 0 ? (
          <div className="empty-card">{t.customers.noVehiclesMessage}</div>
        ) : (
          <div className="cards-grid">
            {customer.vehicles.map((v) => (
              <article key={v._id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <h3 className="entity-title">{v.registrationNumber}</h3>
                    <p className="entity-meta">
                      <Car size={15} aria-hidden="true" />
                      <span>
                        {v.brand} {v.model}
                      </span>
                    </p>
                  </div>
                </div>
                {v.notes && <p className="entity-notes">{v.notes}</p>}
                <div className="entity-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEditVehicle(v)}
                  >
                    <Pencil size={15} aria-hidden="true" />
                    <span>{t.common.edit}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost-danger btn-sm"
                    onClick={() => setDeleteTarget(v)}
                    aria-label={`${t.common.delete} ${v.registrationNumber}`}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="section-block">
        <div className="section-header">
          <h2 className="section-title">{t.customers.historyTitle}</h2>
        </div>
        {!customer.bills || customer.bills.length === 0 ? (
          <div className="empty-card">
            <div className="empty-icon" aria-hidden="true">
              <ReceiptText size={26} />
            </div>
            <h3 className="empty-title">{t.customers.historyEmptyTitle}</h3>
            <p className="empty-desc">{t.customers.historyEmptyDescription}</p>
          </div>
        ) : (
          <div className="cards-grid">
            {customer.bills.map((b) => (
              <article key={b._id} className="entity-card">
                <div className="entity-card-top">
                  <div>
                    <h3 className="entity-title">{b.billNumber}</h3>
                    <p className="entity-meta">
                      {b.vehicleRegistration || '-'} •{' '}
                      {new Date(b.billDate).toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN')}
                    </p>
                  </div>
                  <span
                    className={`status-badge status-badge-${
                      b.paymentStatus === 'paid'
                        ? 'success'
                        : b.paymentStatus === 'partial'
                          ? 'warning'
                          : 'error'
                    }`}
                  >
                    {t.billing.paymentStatuses[b.paymentStatus]}
                  </span>
                </div>
                <p className="entity-notes">{b.complaint}</p>
                <div className="entity-actions">
                  <strong>
                    {currency}
                    {b.totalAmount}
                  </strong>
                  <Link to={`/bills/${b._id}`} className="btn btn-primary btn-sm" style={{ marginLeft: 'auto' }}>
                    <span>{t.billing.viewBillBtn}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {vehicleModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="vehicle-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <h2 id="vehicle-modal-title" className="modal-title">
                {editingVehicle ? t.customers.editVehicleTitle : t.customers.addVehicleTitle}
              </h2>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setVehicleModalOpen(false)}
                aria-label={t.common.close}
              >
                <X size={20} />
              </button>
            </div>

            {vehicleError && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{vehicleError}</span>
              </div>
            )}

            <form className="form-stack" onSubmit={handleSaveVehicle}>
              <div className="form-group">
                <label className="form-label" htmlFor="v-reg">
                  {t.customers.vehicleRegLabel}
                </label>
                <input
                  id="v-reg"
                  className="form-input"
                  type="text"
                  required
                  value={vehicleForm.registrationNumber}
                  onChange={(e) =>
                    setVehicleForm({
                      ...vehicleForm,
                      registrationNumber: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder={t.customers.vehicleRegPlaceholder}
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="v-brand">
                    {t.customers.vehicleBrandLabel}
                  </label>
                  <input
                    id="v-brand"
                    className="form-input"
                    type="text"
                    required
                    value={vehicleForm.brand}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, brand: e.target.value })}
                    placeholder={t.customers.vehicleBrandPlaceholder}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="v-model">
                    {t.customers.vehicleModelLabel}
                  </label>
                  <input
                    id="v-model"
                    className="form-input"
                    type="text"
                    required
                    value={vehicleForm.model}
                    onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                    placeholder={t.customers.vehicleModelPlaceholder}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="v-notes">
                  {t.customers.vehicleNotesLabel}
                </label>
                <textarea
                  id="v-notes"
                  className="form-input form-textarea"
                  rows={2}
                  value={vehicleForm.notes}
                  onChange={(e) => setVehicleForm({ ...vehicleForm, notes: e.target.value })}
                  placeholder={t.customers.vehicleNotesPlaceholder}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setVehicleModalOpen(false)}
                  disabled={savingVehicle}
                >
                  {t.common.cancel}
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingVehicle}>
                  {savingVehicle ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.customers.deleteVehicleConfirmTitle}
        message={t.customers.deleteVehicleConfirmMessage}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onConfirm={handleDeleteVehicle}
        onCancel={() => setDeleteTarget(null)}
        isBusy={deletingVehicle}
      />
    </div>
  );
}

