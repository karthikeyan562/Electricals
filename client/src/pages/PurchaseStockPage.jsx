import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, PackagePlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';

export default function PurchaseStockPage() {
  const { lang, t } = useLanguage();
  const currency = t.common.currencySymbol;

  const [products, setProducts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [reason, setReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchProducts = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/stock/products');
      setProducts(res.products || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const selectedProduct = products.find((p) => p._id === selectedId);

  const handleSelectProduct = (id) => {
    setSelectedId(id);
    const prod = products.find((p) => p._id === id);
    if (prod) {
      setPurchasePrice(String(prod.purchasePrice ?? 0));
      setSupplierName(prod.supplierName || '');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await apiRequest('/stock/purchase', {
        method: 'POST',
        body: {
          productId: selectedId,
          quantity: Number(quantity),
          purchasePrice: Number(purchasePrice || 0),
          supplierName,
          reason,
        },
      });
      setSuccess(t.stock.purchaseSuccess);
      setQuantity('1');
      setReason('');
      await fetchProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <Link to="/stock" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{t.stock.backToStock}</span>
          </Link>
          <h1 className="page-title">{t.stock.purchasePageTitle}</h1>
          <p className="section-subtitle">{t.stock.purchasePageSubtitle}</p>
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

      {loading ? (
        <div className="empty-card">{t.common.loading}</div>
      ) : products.length === 0 ? (
        <div className="empty-card">
          <h2 className="empty-title">{t.stock.emptyTitle}</h2>
          <p className="empty-desc">{t.stock.emptyDescription}</p>
          <Link to="/stock" className="btn btn-primary">
            {t.stock.backToStock}
          </Link>
        </div>
      ) : (
        <section className="module-card" style={{ marginInline: 0 }}>
          <form className="form-stack" style={{ marginTop: 0 }} onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="pur-product">
                {t.stock.selectProductLabel}
              </label>
              <select
                id="pur-product"
                className="form-input"
                required
                value={selectedId}
                onChange={(e) => handleSelectProduct(e.target.value)}
              >
                <option value="">{t.stock.selectProductPlaceholder}</option>
                {products.map((p) => {
                  const label = lang === 'ta' && p.tamilName ? `${p.tamilName} (${p.name})` : p.name;
                  return (
                    <option key={p._id} value={p._id}>
                      {label} — {t.stock.availableLabel}: {p.quantity}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedProduct && (
              <div className="sync-banner" style={{ marginBottom: 0 }}>
                <span>
                  {t.stock.availableLabel}: <strong>{selectedProduct.quantity}</strong> →{' '}
                  <strong>{selectedProduct.quantity + (Number(quantity) || 0)}</strong>
                </span>
              </div>
            )}

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="pur-qty">
                  {t.stock.qtyToAddLabel}
                </label>
                <input
                  id="pur-qty"
                  className="form-input"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="pur-price">
                  {t.stock.purchasePriceLabel} ({currency})
                </label>
                <input
                  id="pur-price"
                  className="form-input"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pur-supplier">
                {t.stock.supplierLabel}
              </label>
              <input
                id="pur-supplier"
                className="form-input"
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pur-reason">
                {t.stock.reasonLabel}
              </label>
              <input
                id="pur-reason"
                className="form-input"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t.stock.reasonPlaceholder}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving || !selectedId}>
              <PackagePlus size={19} aria-hidden="true" />
              <span>{saving ? t.common.saving : t.stock.purchaseActionBtn}</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}

