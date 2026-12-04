import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  UserPlus,
  Plus,
  Trash2,
  Eye,
  ArrowLeft,
  CheckCircle2,
  Save,
  AlertCircle,
  Wrench,
  Package,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

export default function NewBillPage() {
  const { lang, t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currency = t.common.currencySymbol;

  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [error, setError] = useState('');

  // Step 1: Customer
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickCust, setQuickCust] = useState({
    name: '',
    phone: '',
    registrationNumber: '',
    brand: '',
    model: '',
  });
  const [creatingCustomer, setCreatingCustomer] = useState(false);

  // Step 2: Vehicle
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [vehicleReg, setVehicleReg] = useState('');
  const [vehicleBrand, setVehicleBrand] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [saveVehicleToProfile, setSaveVehicleToProfile] = useState(true);

  // Step 3: Repair complaint
  const [complaint, setComplaint] = useState('');

  // Step 4: Parts
  const [parts, setParts] = useState([]);

  // Step 5: Labour
  const [labourItems, setLabourItems] = useState([{ description: '', amount: '' }]);

  // Step 6: Totals & Payment
  const [otherCharges, setOtherCharges] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [amountReceived, setAmountReceived] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');

  // Step 7 & 8: Preview & Submit
  const [previewMode, setPreviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      setLoadingInit(true);
      setError('');
      try {
        const [custRes, prodRes] = await Promise.all([
          apiRequest('/customers'),
          apiRequest('/stock/products'),
        ]);
        if (!active) return;
        const custList = custRes.customers || [];
        setCustomers(custList);
        setProducts(prodRes.products || []);

        const preselectedId = searchParams.get('customerId');
        if (preselectedId) {
          const found = custList.find((c) => c._id === preselectedId);
          if (found) {
            handlePickCustomer(found);
          }
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [searchParams]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers.slice(0, 8);
    return customers
      .filter((c) => {
        const inName = c.name?.toLowerCase().includes(q);
        const inPhone = c.phone?.toLowerCase().includes(q);
        const inPlate = (c.vehicles || []).some((v) =>
          v.registrationNumber?.toLowerCase().includes(q)
        );
        return inName || inPhone || inPlate;
      })
      .slice(0, 12);
  }, [customers, customerSearch]);

  const handlePickCustomer = (customer) => {
    setSelectedCustomer(customer);
    setQuickAddOpen(false);
    const firstVehicle = customer.vehicles?.[0];
    if (firstVehicle) {
      setSelectedVehicleId(firstVehicle._id);
      setVehicleReg(firstVehicle.registrationNumber || '');
      setVehicleBrand(firstVehicle.brand || '');
      setVehicleModel(firstVehicle.model || '');
    } else {
      setSelectedVehicleId('');
      setVehicleReg('');
      setVehicleBrand('');
      setVehicleModel('');
    }
  };

  const handleVehicleSelectChange = (val) => {
    setSelectedVehicleId(val);
    if (!val) {
      setVehicleReg('');
      setVehicleBrand('');
      setVehicleModel('');
      return;
    }
    const found = (selectedCustomer?.vehicles || []).find((v) => v._id === val);
    if (found) {
      setVehicleReg(found.registrationNumber || '');
      setVehicleBrand(found.brand || '');
      setVehicleModel(found.model || '');
    }
  };

  const handleQuickAddCustomer = async (e) => {
    e.preventDefault();
    setError('');
    setCreatingCustomer(true);
    try {
      const res = await apiRequest('/customers', {
        method: 'POST',
        body: quickCust,
      });
      const created = res.customer;
      setCustomers((prev) => [created, ...prev]);
      handlePickCustomer(created);
      setQuickCust({ name: '', phone: '', registrationNumber: '', brand: '', model: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setCreatingCustomer(false);
    }
  };

  const addTrackedPart = () => {
    setParts((prev) => [
      ...prev,
      { isCustom: false, productId: '', name: '', tamilName: '', quantity: '1', unitPrice: '0', availableQty: 0 },
    ]);
  };

  const addCustomPart = () => {
    setParts((prev) => [
      ...prev,
      { isCustom: true, productId: null, name: '', tamilName: '', quantity: '1', unitPrice: '0', availableQty: null },
    ]);
  };

  const updatePartRow = (index, patch) => {
    setParts((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const handleProductPick = (index, productId) => {
    const prod = products.find((p) => p._id === productId);
    if (!prod) {
      updatePartRow(index, { productId: '', name: '', tamilName: '', unitPrice: '0', availableQty: 0 });
      return;
    }
    updatePartRow(index, {
      productId: prod._id,
      name: prod.name,
      tamilName: prod.tamilName || '',
      unitPrice: String(prod.sellingPrice ?? 0),
      availableQty: prod.quantity,
    });
  };

  const removePartRow = (index) => {
    setParts((prev) => prev.filter((_, idx) => idx !== index));
  };

  const addLabourRow = () => {
    setLabourItems((prev) => [...prev, { description: '', amount: '' }]);
  };

  const updateLabourRow = (index, patch) => {
    setLabourItems((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const removeLabourRow = (index) => {
    setLabourItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const cleanParts = useMemo(
    () =>
      parts
        .filter((p) => (p.isCustom ? p.name.trim() : p.productId))
        .map((p) => {
          const qty = Number(p.quantity || 0);
          const price = Number(p.unitPrice || 0);
          return {
            ...p,
            quantity: qty,
            unitPrice: price,
            subtotal: round2(qty * price),
          };
        }),
    [parts]
  );

  const cleanLabour = useMemo(
    () =>
      labourItems
        .filter((l) => l.description.trim() || Number(l.amount) > 0)
        .map((l) => ({
          description: l.description.trim() || 'Electrical Labour',
          amount: round2(Number(l.amount || 0)),
        })),
    [labourItems]
  );

  const partsTotal = useMemo(
    () => round2(cleanParts.reduce((sum, p) => sum + p.subtotal, 0)),
    [cleanParts]
  );
  const labourTotal = useMemo(
    () => round2(cleanLabour.reduce((sum, l) => sum + l.amount, 0)),
    [cleanLabour]
  );
  const otherNum = round2(Number(otherCharges || 0));
  const discountNum = round2(Number(discount || 0));
  const totalAmount = round2(Math.max(0, partsTotal + labourTotal + otherNum - discountNum));
  const receivedNum =
    amountReceived === '' ? totalAmount : round2(Math.max(0, Number(amountReceived || 0)));
  const balanceDue = round2(Math.max(0, totalAmount - receivedNum));
  const computedPaymentStatus =
    totalAmount === 0 || balanceDue === 0
      ? 'paid'
      : receivedNum > 0
        ? 'partial'
        : 'unpaid';

  const validateBeforePreview = () => {
    setError('');
    if (!selectedCustomer) {
      setError(t.billing.step1Title);
      return false;
    }
    if (!complaint.trim()) {
      setError(t.billing.step3Title);
      return false;
    }
    if (cleanParts.length === 0 && cleanLabour.length === 0) {
      setError('Add at least one spare part or labour charge.');
      return false;
    }
    for (const p of cleanParts) {
      if (p.quantity <= 0) {
        setError(`Quantity must be greater than zero for ${p.name}.`);
        return false;
      }
      if (!p.isCustom && p.availableQty !== null && p.quantity > p.availableQty) {
        setError(
          `Insufficient stock for ${p.name}. Available: ${p.availableQty}, requested: ${p.quantity}.`
        );
        return false;
      }
    }
    if (discountNum > partsTotal + labourTotal + otherNum) {
      setError('Discount cannot exceed total charges.');
      return false;
    }
    if (receivedNum > totalAmount) {
      setError('Amount received cannot exceed total bill amount.');
      return false;
    }
    return true;
  };

  const handleOpenPreview = () => {
    if (validateBeforePreview()) {
      setPreviewMode(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmitBill = async (status) => {
    if (status === 'finalized' && !validateBeforePreview()) return;
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        status,
        customerId: selectedCustomer._id,
        vehicleId: selectedVehicleId || null,
        vehicleRegistration: vehicleReg,
        vehicleBrand,
        vehicleModel,
        saveVehicle: !selectedVehicleId && saveVehicleToProfile,
        complaint: complaint.trim(),
        parts: cleanParts.map((p) => ({
          productId: p.isCustom ? null : p.productId,
          isCustom: p.isCustom,
          name: p.name,
          tamilName: p.tamilName,
          quantity: p.quantity,
          unitPrice: p.unitPrice,
        })),
        labourItems: cleanLabour,
        otherCharges: otherNum,
        discount: discountNum,
        amountReceived: receivedNum,
        paymentMethod: receivedNum === 0 ? 'unpaid' : paymentMethod,
        notes,
      };

      const res = await apiRequest('/bills', {
        method: 'POST',
        body: payload,
      });

      navigate(`/bills/${res.bill._id}`, {
        state: {
          justCreated: true,
          status: res.bill.status,
        },
      });
    } catch (err) {
      setError(err.message);
      setPreviewMode(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return <div className="empty-card">{t.common.loading}</div>;
  }

  if (previewMode) {
    return (
      <div className="page-stack">
        <div className="page-header-row">
          <div>
            <h1 className="page-title">{t.billing.previewTitle}</h1>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setPreviewMode(false)}
            disabled={submitting}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            <span>{t.billing.editBillBtn}</span>
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <article className="invoice-sheet">
          <div className="invoice-top">
            <div>
              <h2 className="invoice-workshop">{user?.workshopName || t.brand.shortName}</h2>
              <p className="invoice-sub">{t.brand.workshopTitle}</p>
            </div>
            <span className={`status-badge status-badge-${computedPaymentStatus === 'paid' ? 'success' : computedPaymentStatus === 'partial' ? 'warning' : 'error'}`}>
              {t.billing.paymentStatuses[computedPaymentStatus]}
            </span>
          </div>

          <div className="invoice-meta-grid">
            <div>
              <span className="stock-stat-label">{t.billing.customerLabel}</span>
              <p className="invoice-meta-val">{selectedCustomer.name}</p>
              <p className="invoice-sub">{selectedCustomer.phone}</p>
            </div>
            <div>
              <span className="stock-stat-label">{t.billing.vehicleLabel}</span>
              <p className="invoice-meta-val">
                {vehicleReg || '-'} {vehicleBrand || vehicleModel ? `• ${vehicleBrand} ${vehicleModel}` : ''}
              </p>
            </div>
            <div>
              <span className="stock-stat-label">{t.billing.complaintLabel}</span>
              <p className="invoice-meta-val">{complaint}</p>
            </div>
          </div>

          {cleanParts.length > 0 && (
            <div className="invoice-section">
              <h3 className="invoice-sec-title">{t.billing.step4Title}</h3>
              <div className="invoice-lines">
                {cleanParts.map((p, idx) => (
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

          {cleanLabour.length > 0 && (
            <div className="invoice-section">
              <h3 className="invoice-sec-title">{t.billing.step5Title}</h3>
              <div className="invoice-lines">
                {cleanLabour.map((l, idx) => (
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
              <span>{currency}{partsTotal}</span>
            </div>
            <div className="invoice-total-row">
              <span>{t.billing.labourTotalLabel}</span>
              <span>{currency}{labourTotal}</span>
            </div>
            {otherNum > 0 && (
              <div className="invoice-total-row">
                <span>{t.billing.otherChargesLabel}</span>
                <span>{currency}{otherNum}</span>
              </div>
            )}
            {discountNum > 0 && (
              <div className="invoice-total-row">
                <span>{t.billing.discountLabel}</span>
                <span>-{currency}{discountNum}</span>
              </div>
            )}
            <div className="invoice-total-row invoice-grand-total">
              <span>{t.billing.totalAmountLabel}</span>
              <span>{currency}{totalAmount}</span>
            </div>
            <div className="invoice-total-row">
              <span>{t.billing.amountReceivedLabel}</span>
              <span>{currency}{receivedNum}</span>
            </div>
            <div className="invoice-total-row">
              <span>{t.billing.balanceDueLabel}</span>
              <span>{currency}{balanceDue}</span>
            </div>
          </div>
        </article>

        <div className="btn-row-wrap">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => handleSubmitBill('finalized')}
            disabled={submitting}
          >
            <CheckCircle2 size={19} aria-hidden="true" />
            <span>{submitting ? t.common.saving : t.billing.finalizeBillBtn}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleSubmitBill('draft')}
            disabled={submitting}
          >
            <Save size={18} aria-hidden="true" />
            <span>{t.billing.saveDraftBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div>
        <h1 className="page-title">{t.billing.newBillTitle}</h1>
        <p className="section-subtitle">{t.billing.newBillSubtitle}</p>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Step 1: Customer */}
      <section className="bill-step-card">
        <div className="bill-step-header">
          <h2 className="bill-step-title">{t.billing.step1Title}</h2>
          {selectedCustomer ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSelectedCustomer(null)}
            >
              {t.billing.changeCustomerBtn}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setQuickAddOpen((v) => !v)}
            >
              <UserPlus size={16} aria-hidden="true" />
              <span>{t.billing.quickAddCustomerBtn}</span>
            </button>
          )}
        </div>

        {selectedCustomer ? (
          <div className="selected-banner">
            <strong>{selectedCustomer.name}</strong>
            <span>{selectedCustomer.phone}</span>
          </div>
        ) : quickAddOpen ? (
          <form className="form-stack" onSubmit={handleQuickAddCustomer}>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="qb-name">{t.customers.customerNameLabel}</label>
                <input
                  id="qb-name"
                  className="form-input"
                  required
                  value={quickCust.name}
                  onChange={(e) => setQuickCust({ ...quickCust, name: e.target.value })}
                  placeholder={t.customers.customerNamePlaceholder}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="qb-phone">{t.customers.phoneLabel}</label>
                <input
                  id="qb-phone"
                  className="form-input"
                  type="tel"
                  required
                  value={quickCust.phone}
                  onChange={(e) => setQuickCust({ ...quickCust, phone: e.target.value })}
                  placeholder={t.customers.phonePlaceholder}
                />
              </div>
            </div>
            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="qb-reg">{t.customers.vehicleRegLabel}</label>
                <input
                  id="qb-reg"
                  className="form-input"
                  value={quickCust.registrationNumber}
                  onChange={(e) =>
                    setQuickCust({ ...quickCust, registrationNumber: e.target.value.toUpperCase() })
                  }
                  placeholder={t.customers.vehicleRegPlaceholder}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="qb-brand">{t.customers.vehicleBrandLabel}</label>
                <input
                  id="qb-brand"
                  className="form-input"
                  value={quickCust.brand}
                  onChange={(e) => setQuickCust({ ...quickCust, brand: e.target.value })}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="qb-model">{t.customers.vehicleModelLabel}</label>
              <input
                id="qb-model"
                className="form-input"
                value={quickCust.model}
                onChange={(e) => setQuickCust({ ...quickCust, model: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={creatingCustomer}>
              {creatingCustomer ? t.common.saving : t.customers.addCustomerBtn}
            </button>
          </form>
        ) : (
          <div className="form-stack">
            <div className="search-bar-box">
              <Search size={19} className="search-icon" aria-hidden="true" />
              <input
                type="search"
                className="search-input"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder={t.billing.searchCustomerPlaceholder}
              />
            </div>
            <div className="picker-list">
              {filteredCustomers.map((c) => (
                <button
                  key={c._id}
                  type="button"
                  className="picker-item"
                  onClick={() => handlePickCustomer(c)}
                >
                  <div>
                    <strong>{c.name}</strong>
                    <span className="picker-sub">{c.phone}</span>
                  </div>
                  {c.vehicles?.length > 0 && (
                    <span className="vehicle-chip">{c.vehicles[0].registrationNumber}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Step 2: Vehicle */}
      {selectedCustomer && (
        <section className="bill-step-card">
          <h2 className="bill-step-title">{t.billing.step2Title}</h2>
          {selectedCustomer.vehicles?.length > 0 && (
            <div className="form-group" style={{ marginTop: 10 }}>
              <label className="form-label" htmlFor="bill-veh-select">
                {t.billing.selectSavedVehicle}
              </label>
              <select
                id="bill-veh-select"
                className="form-input"
                value={selectedVehicleId}
                onChange={(e) => handleVehicleSelectChange(e.target.value)}
              >
                {selectedCustomer.vehicles.map((v) => (
                  <option key={v._id} value={v._id}>
                    {v.registrationNumber} — {v.brand} {v.model}
                  </option>
                ))}
                <option value="">{t.billing.newVehicleOption}</option>
              </select>
            </div>
          )}

          {!selectedVehicleId && (
            <div className="form-stack">
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="bv-reg">{t.customers.vehicleRegLabel}</label>
                  <input
                    id="bv-reg"
                    className="form-input"
                    value={vehicleReg}
                    onChange={(e) => setVehicleReg(e.target.value.toUpperCase())}
                    placeholder={t.customers.vehicleRegPlaceholder}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="bv-brand">{t.customers.vehicleBrandLabel}</label>
                  <input
                    id="bv-brand"
                    className="form-input"
                    value={vehicleBrand}
                    onChange={(e) => setVehicleBrand(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="bv-model">{t.customers.vehicleModelLabel}</label>
                <input
                  id="bv-model"
                  className="form-input"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                />
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={saveVehicleToProfile}
                  onChange={(e) => setSaveVehicleToProfile(e.target.checked)}
                />
                <span>{t.billing.saveVehicleCheckbox}</span>
              </label>
            </div>
          )}
        </section>
      )}

      {/* Step 3: Repair Complaint */}
      <section className="bill-step-card">
        <h2 className="bill-step-title">{t.billing.step3Title}</h2>
        <div className="chip-list" style={{ marginTop: 10 }}>
          {t.billing.commonComplaints.map((item) => (
            <button
              key={item}
              type="button"
              className="suggestion-chip"
              onClick={() =>
                setComplaint((prev) => (prev.trim() ? `${prev.trim()}, ${item}` : item))
              }
            >
              <Wrench size={13} aria-hidden="true" />
              <span>{item}</span>
            </button>
          ))}
        </div>
        <div className="form-group" style={{ marginTop: 12 }}>
          <textarea
            className="form-input form-textarea"
            rows={2}
            value={complaint}
            onChange={(e) => setComplaint(e.target.value)}
            placeholder={t.billing.complaintPlaceholder}
          />
        </div>
      </section>

      {/* Step 4: Spare Parts */}
      <section className="bill-step-card">
        <div className="bill-step-header">
          <h2 className="bill-step-title">{t.billing.step4Title}</h2>
          <div className="btn-row-wrap">
            <button type="button" className="btn btn-primary btn-sm" onClick={addTrackedPart}>
              <Package size={15} aria-hidden="true" />
              <span>{t.billing.addTrackedPartBtn}</span>
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomPart}>
              <Plus size={15} aria-hidden="true" />
              <span>{t.billing.addCustomPartBtn}</span>
            </button>
          </div>
        </div>

        {parts.length === 0 ? (
          <p className="section-subtitle" style={{ marginTop: 10 }}>
            {t.billing.noPartsYet}
          </p>
        ) : (
          <div className="form-stack">
            {parts.map((row, idx) => (
              <div key={idx} className="line-item-box">
                <div className="line-item-top">
                  {row.isCustom ? (
                    <div className="form-group" style={{ flex: 1 }}>
                      <label className="form-label">{t.billing.customPartLabel}</label>
                      <input
                        className="form-input"
                        value={row.name}
                        onChange={(e) => updatePartRow(idx, { name: e.target.value })}
                        placeholder={t.billing.customBadge}
                      />
                    </div>
                  ) : (
                    <div className="form-group" style={{ flex: 1 }}>
                      <label className="form-label">{t.billing.partLabel}</label>
                      <select
                        className="form-input"
                        value={row.productId}
                        onChange={(e) => handleProductPick(idx, e.target.value)}
                      >
                        <option value="">{t.stock.selectProductPlaceholder}</option>
                        {products.map((p) => (
                          <option key={p._id} value={p._id}>
                            {lang === 'ta' && p.tamilName ? `${p.tamilName} (${p.name})` : p.name} —{' '}
                            {t.billing.availableStockHint}: {p.quantity} ({currency}
                            {p.sellingPrice})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost-danger btn-sm"
                    onClick={() => removePartRow(idx)}
                    aria-label={t.common.delete}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>

                <div className="form-grid-3">
                  <div className="form-group">
                    <label className="form-label">{t.billing.qtyLabel}</label>
                    <input
                      className="form-input"
                      type="number"
                      min="1"
                      step="1"
                      value={row.quantity}
                      onChange={(e) => updatePartRow(idx, { quantity: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">{t.billing.unitPriceLabel} ({currency})</label>
                    <input
                      className="form-input"
                      type="number"
                      min="0"
                      step="0.01"
                      value={row.unitPrice}
                      onChange={(e) => updatePartRow(idx, { unitPrice: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">{t.billing.subtotalLabel}</label>
                    <div className="readonly-total">
                      {currency}
                      {round2(Number(row.quantity || 0) * Number(row.unitPrice || 0))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Step 5: Labour Charges */}
      <section className="bill-step-card">
        <div className="bill-step-header">
          <h2 className="bill-step-title">{t.billing.step5Title}</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={addLabourRow}>
            <Plus size={15} aria-hidden="true" />
            <span>{t.billing.addLabourBtn}</span>
          </button>
        </div>

        <div className="form-stack">
          {labourItems.map((l, idx) => (
            <div key={idx} className="line-item-box">
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">{t.billing.labourDescLabel}</label>
                  <input
                    className="form-input"
                    value={l.description}
                    onChange={(e) => updateLabourRow(idx, { description: e.target.value })}
                    placeholder={t.billing.labourDescPlaceholder}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">{t.billing.labourAmountLabel} ({currency})</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="form-input"
                      type="number"
                      min="0"
                      step="0.01"
                      value={l.amount}
                      onChange={(e) => updateLabourRow(idx, { amount: e.target.value })}
                    />
                    {labourItems.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost-danger btn-sm"
                        onClick={() => removeLabourRow(idx)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Step 6: Totals & Payment */}
      <section className="bill-step-card">
        <h2 className="bill-step-title">{t.billing.step6Title}</h2>
        <div className="form-stack">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="b-other">{t.billing.otherChargesLabel} ({currency})</label>
              <input
                id="b-other"
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                value={otherCharges}
                onChange={(e) => setOtherCharges(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="b-disc">{t.billing.discountLabel} ({currency})</label>
              <input
                id="b-disc"
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>
          </div>

          <div className="bill-summary-box">
            <div className="invoice-total-row">
              <span>{t.billing.partsTotalLabel}</span>
              <span>{currency}{partsTotal}</span>
            </div>
            <div className="invoice-total-row">
              <span>{t.billing.labourTotalLabel}</span>
              <span>{currency}{labourTotal}</span>
            </div>
            <div className="invoice-total-row invoice-grand-total">
              <span>{t.billing.totalAmountLabel}</span>
              <span>{currency}{totalAmount}</span>
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="b-rec">{t.billing.amountReceivedLabel} ({currency})</label>
              <input
                id="b-rec"
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                placeholder={String(totalAmount)}
                value={amountReceived}
                onChange={(e) => setAmountReceived(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="b-method">{t.billing.paymentMethodLabel}</label>
              <select
                id="b-method"
                className="form-input"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                {Object.entries(t.billing.paymentMethods).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="invoice-total-row">
            <strong>{t.billing.balanceDueLabel}: {currency}{balanceDue}</strong>
            <span className={`status-badge status-badge-${computedPaymentStatus === 'paid' ? 'success' : computedPaymentStatus === 'partial' ? 'warning' : 'error'}`}>
              {t.billing.paymentStatuses[computedPaymentStatus]}
            </span>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="b-notes">{t.billing.notesLabel}</label>
            <input
              id="b-notes"
              className="form-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>
      </section>

      <p className="section-subtitle">{t.billing.draftNote}</p>

      <div className="btn-row-wrap">
        <button type="button" className="btn btn-primary" onClick={handleOpenPreview}>
          <Eye size={19} aria-hidden="true" />
          <span>{t.billing.previewBillBtn}</span>
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => handleSubmitBill('draft')}
          disabled={submitting || !selectedCustomer}
        >
          <Save size={18} aria-hidden="true" />
          <span>{t.billing.saveDraftBtn}</span>
        </button>
      </div>
    </div>
  );
}

