import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  UserPlus,
  Phone,
  Car,
  Pencil,
  Trash2,
  ArrowRight,
  Users,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';
import ConfirmDialog from '../components/ConfirmDialog';

const EMPTY_FORM = {
  name: '',
  phone: '',
  notes: '',
  registrationNumber: '',
  brand: '',
  model: '',
};

export default function CustomersPage() {
  const { t } = useLanguage();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCustomers = useCallback(async (query = '') => {
    setLoading(true);
    setError('');
    try {
      const qs = query.trim() ? `?search=${encodeURIComponent(query.trim())}` : '';
      const data = await apiRequest(`/customers${qs}`);
      setCustomers(data.customers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCustomers(search);
    }, 220);
    return () => clearTimeout(timer);
  }, [search, loadCustomers]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (customer) => {
    setEditingCustomer(customer);
    setForm({
      name: customer.name || '',
      phone: customer.phone || '',
      notes: customer.notes || '',
      registrationNumber: '',
      brand: '',
      model: '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    setSuccess('');

    if (!editingCustomer) {
      const hasAnyVehicle = Boolean(
        form.registrationNumber.trim() || form.brand.trim() || form.model.trim()
      );
      const hasAllVehicle = Boolean(
        form.registrationNumber.trim() && form.brand.trim() && form.model.trim()
      );
      if (hasAnyVehicle && !hasAllVehicle) {
        setFormError(t.customers.validationVehicleIncomplete);
        return;
      }
    }

    setSaving(true);
    try {
      if (editingCustomer) {
        await apiRequest(`/customers/${editingCustomer._id}`, {
          method: 'PUT',
          body: {
            name: form.name,
            phone: form.phone,
            notes: form.notes,
          },
        });
        setSuccess(t.customers.updatedSuccess);
      } else {
        await apiRequest('/customers', {
          method: 'POST',
          body: form,
        });
        setSuccess(t.customers.savedSuccess);
      }
      setFormOpen(false);
      await loadCustomers(search);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/customers/${deleteTarget._id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setSuccess(t.customers.deletedSuccess);
      await loadCustomers(search);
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
          <h1 className="page-title">{t.customers.pageTitle}</h1>
          <p className="section-subtitle">{t.customers.pageSubtitle}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAddModal}>
          <UserPlus size={19} aria-hidden="true" />
          <span>{t.customers.addCustomerBtn}</span>
        </button>
      </div>

      <div className="search-bar-box">
        <Search size={20} className="search-icon" aria-hidden="true" />
        <input
          type="search"
          className="search-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.customers.searchPlaceholder}
          aria-label={t.customers.searchPlaceholder}
        />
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
      ) : customers.length === 0 ? (
        <div className="empty-card">
          <div className="empty-icon" aria-hidden="true">
            <Users size={28} />
          </div>
          <h2 className="empty-title">
            {search.trim() ? t.customers.noSearchMatches : t.customers.emptyTitle}
          </h2>
          {!search.trim() && (
            <>
              <p className="empty-desc">{t.customers.emptyDescription}</p>
              <button type="button" className="btn btn-primary" onClick={openAddModal}>
                <UserPlus size={18} aria-hidden="true" />
                <span>{t.customers.addCustomerBtn}</span>
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="cards-grid">
          {customers.map((customer) => (
            <article key={customer._id} className="entity-card">
              <div className="entity-card-top">
                <div>
                  <h2 className="entity-title">{customer.name}</h2>
                  <p className="entity-meta">
                    <Phone size={15} aria-hidden="true" />
                    <span>{customer.phone}</span>
                  </p>
                </div>
                <span className="badge-navy">
                  {customer.vehicles?.length || 0} {t.customers.vehiclesCountLabel}
                </span>
              </div>

              {customer.vehicles?.length > 0 && (
                <div className="chip-list">
                  {customer.vehicles.map((v) => (
                    <span key={v._id} className="vehicle-chip">
                      <Car size={14} aria-hidden="true" />
                      <span>
                        {v.registrationNumber} • {v.brand} {v.model}
                      </span>
                    </span>
                  ))}
                </div>
              )}

              {customer.notes && <p className="entity-notes">{customer.notes}</p>}

              <div className="entity-actions">
                <Link to={`/customers/${customer._id}`} className="btn btn-primary btn-sm">
                  <span>{t.customers.viewDetailsBtn}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => openEditModal(customer)}
                >
                  <Pencil size={15} aria-hidden="true" />
                  <span>{t.common.edit}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost-danger btn-sm"
                  onClick={() => setDeleteTarget(customer)}
                  aria-label={`${t.common.delete} ${customer.name}`}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {formOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="customer-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <h2 id="customer-modal-title" className="modal-title">
                {editingCustomer ? t.customers.editCustomerTitle : t.customers.addCustomerTitle}
              </h2>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setFormOpen(false)}
                aria-label={t.common.close}
              >
                <X size={20} />
              </button>
            </div>

            {formError && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <form className="form-stack" onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label" htmlFor="cust-name">
                  {t.customers.customerNameLabel}
                </label>
                <input
                  id="cust-name"
                  className="form-input"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t.customers.customerNamePlaceholder}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cust-phone">
                  {t.customers.phoneLabel}
                </label>
                <input
                  id="cust-phone"
                  className="form-input"
                  type="tel"
                  inputMode="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder={t.customers.phonePlaceholder}
                />
              </div>

              {!editingCustomer && (
                <div className="form-subsection">
                  <p className="form-subsection-title">{t.customers.vehicleSectionHeading}</p>
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="veh-reg">
                        {t.customers.vehicleRegLabel}
                      </label>
                      <input
                        id="veh-reg"
                        className="form-input"
                        type="text"
                        value={form.registrationNumber}
                        onChange={(e) =>
                          setForm({ ...form, registrationNumber: e.target.value.toUpperCase() })
                        }
                        placeholder={t.customers.vehicleRegPlaceholder}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="veh-brand">
                        {t.customers.vehicleBrandLabel}
                      </label>
                      <input
                        id="veh-brand"
                        className="form-input"
                        type="text"
                        value={form.brand}
                        onChange={(e) => setForm({ ...form, brand: e.target.value })}
                        placeholder={t.customers.vehicleBrandPlaceholder}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="veh-model">
                      {t.customers.vehicleModelLabel}
                    </label>
                    <input
                      id="veh-model"
                      className="form-input"
                      type="text"
                      value={form.model}
                      onChange={(e) => setForm({ ...form, model: e.target.value })}
                      placeholder={t.customers.vehicleModelPlaceholder}
                    />
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="cust-notes">
                  {t.customers.notesLabel}
                </label>
                <textarea
                  id="cust-notes"
                  className="form-input form-textarea"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder={t.customers.notesPlaceholder}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setFormOpen(false)}
                  disabled={saving}
                >
                  {t.common.cancel}
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.customers.deleteConfirmTitle}
        message={t.customers.deleteConfirmMessage}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
        isBusy={deleting}
      />
    </div>
  );
}

