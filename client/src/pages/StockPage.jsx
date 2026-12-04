import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Plus,
  Package,
  PackagePlus,
  AlertTriangle,
  Pencil,
  Trash2,
  SlidersHorizontal,
  MinusCircle,
  History,
  Sparkles,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../services/api';
import ConfirmDialog from '../components/ConfirmDialog';

const CATEGORY_KEYS = [
  'bulbs',
  'fuses_relays',
  'wiring_connectors',
  'horns_switches',
  'battery_holders',
  'consumables',
  'other',
];

const EMPTY_PRODUCT = {
  name: '',
  tamilName: '',
  category: 'bulbs',
  purchasePrice: '',
  sellingPrice: '',
  quantity: '0',
  minStockLevel: '5',
  supplierName: '',
};

export default function StockPage() {
  const { lang, t } = useLanguage();
  const currency = t.common.currencySymbol;

  const [activeTab, setActiveTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [historyTypeFilter, setHistoryTypeFilter] = useState('all');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [modalError, setModalError] = useState('');
  const [saving, setSaving] = useState(false);

  const [adjustModal, setAdjustModal] = useState(null); // { mode: 'purchase' | 'damage' | 'correct', product }
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustPrice, setAdjustPrice] = useState('');
  const [adjustSupplier, setAdjustSupplier] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (lowStockOnly) params.set('lowStockOnly', 'true');
      const qs = params.toString() ? `?${params.toString()}` : '';
      const data = await apiRequest(`/stock/products${qs}`);
      setProducts(data.products || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, lowStockOnly]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (historyTypeFilter !== 'all') params.set('type', historyTypeFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const data = await apiRequest(`/stock/history${qs}`);
      setHistory(data.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [historyTypeFilter]);

  useEffect(() => {
    if (activeTab === 'products') {
      const timer = setTimeout(() => {
        loadProducts();
      }, 200);
      return () => clearTimeout(timer);
    }
    loadHistory();
  }, [activeTab, loadProducts, loadHistory]);

  const lowStockCount = products.filter((p) => p.quantity <= p.minStockLevel).length;

  const openAddModal = () => {
    setEditingProduct(null);
    setProductForm(EMPTY_PRODUCT);
    setModalError('');
    setProductModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name || '',
      tamilName: product.tamilName || '',
      category: product.category || 'other',
      purchasePrice: String(product.purchasePrice ?? 0),
      sellingPrice: String(product.sellingPrice ?? 0),
      quantity: String(product.quantity ?? 0),
      minStockLevel: String(product.minStockLevel ?? 5),
      supplierName: product.supplierName || '',
    });
    setModalError('');
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setModalError('');
    setSuccess('');
    setSaving(true);
    try {
      const payload = {
        name: productForm.name,
        tamilName: productForm.tamilName,
        category: productForm.category,
        purchasePrice: Number(productForm.purchasePrice || 0),
        sellingPrice: Number(productForm.sellingPrice || 0),
        minStockLevel: Number(productForm.minStockLevel || 0),
        supplierName: productForm.supplierName,
        ...(editingProduct ? {} : { quantity: Number(productForm.quantity || 0) }),
      };

      if (editingProduct) {
        await apiRequest(`/stock/products/${editingProduct._id}`, {
          method: 'PUT',
          body: payload,
        });
        setSuccess(t.stock.updatedSuccess);
      } else {
        await apiRequest('/stock/products', {
          method: 'POST',
          body: payload,
        });
        setSuccess(t.stock.savedSuccess);
      }
      setProductModalOpen(false);
      await loadProducts();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLoadStarter = async () => {
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await apiRequest('/stock/products/seed-starter', { method: 'POST' });
      setSuccess(t.stock.starterLoadedMsg);
      await loadProducts();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const openAdjustModal = (mode, product) => {
    setAdjustModal({ mode, product });
    setModalError('');
    setAdjustQty(mode === 'correct' ? String(product.quantity) : '1');
    setAdjustPrice(String(product.purchasePrice ?? 0));
    setAdjustSupplier(product.supplierName || '');
    setAdjustReason('');
  };

  const handleSaveAdjustment = async (e) => {
    e.preventDefault();
    if (!adjustModal) return;
    setModalError('');
    setSuccess('');
    setSaving(true);

    try {
      const { mode, product } = adjustModal;
      if (mode === 'purchase') {
        await apiRequest('/stock/purchase', {
          method: 'POST',
          body: {
            productId: product._id,
            quantity: Number(adjustQty),
            purchasePrice: Number(adjustPrice || 0),
            supplierName: adjustSupplier,
            reason: adjustReason,
          },
        });
        setSuccess(t.stock.purchaseSuccess);
      } else if (mode === 'damage') {
        await apiRequest('/stock/damage', {
          method: 'POST',
          body: {
            productId: product._id,
            quantity: Number(adjustQty),
            reason: adjustReason,
          },
        });
        setSuccess(t.stock.damageSuccess);
      } else {
        await apiRequest('/stock/correct', {
          method: 'POST',
          body: {
            productId: product._id,
            newQuantity: Number(adjustQty),
            reason: adjustReason || 'Manual count adjustment',
          },
        });
        setSuccess(t.stock.correctSuccess);
      }
      setAdjustModal(null);
      await loadProducts();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/stock/products/${deleteTarget._id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setSuccess(t.stock.deletedSuccess);
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const formatProductTitle = (p) => {
    if (lang === 'ta' && p.tamilName) return p.tamilName;
    return p.name;
  };

  const formatProductSub = (p) => {
    if (lang === 'ta' && p.tamilName) return p.name;
    return p.tamilName || '';
  };

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">{t.stock.pageTitle}</h1>
          <p className="section-subtitle">{t.stock.pageSubtitle}</p>
        </div>
        <div className="btn-row-wrap">
          <Link to="/stock/purchase" className="btn btn-secondary">
            <PackagePlus size={18} aria-hidden="true" />
            <span>{t.stock.addPurchaseBtn}</span>
          </Link>
          <button type="button" className="btn btn-primary" onClick={openAddModal}>
            <Plus size={19} aria-hidden="true" />
            <span>{t.stock.addProductBtn}</span>
          </button>
        </div>
      </div>

      <div className="tabs-row" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'products'}
          className={`tab-btn ${activeTab === 'products' ? 'active' : ''}`}
          onClick={() => setActiveTab('products')}
        >
          <Package size={17} aria-hidden="true" />
          <span>{t.stock.productsTabBtn}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={17} aria-hidden="true" />
          <span>{t.stock.historyTabBtn}</span>
        </button>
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

      {activeTab === 'products' ? (
        <>
          {lowStockCount > 0 && (
            <div className="alert alert-warning" role="status">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                <strong>{t.stock.lowStockBannerTitle}:</strong> {t.stock.lowStockBannerText} (
                {lowStockCount})
              </span>
            </div>
          )}

          <div className="filter-bar">
            <div className="search-bar-box" style={{ flex: 1 }}>
              <Search size={20} className="search-icon" aria-hidden="true" />
              <input
                type="search"
                className="search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.stock.searchPlaceholder}
                aria-label={t.stock.searchPlaceholder}
              />
            </div>

            <select
              className="form-input filter-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label={t.stock.categoryLabel}
            >
              <option value="all">{t.stock.allCategories}</option>
              {CATEGORY_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t.stock.categories[key]}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`btn btn-sm ${lowStockOnly ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setLowStockOnly((prev) => !prev)}
              aria-pressed={lowStockOnly}
            >
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{t.stock.lowStockOnly}</span>
            </button>
          </div>

          {loading ? (
            <div className="empty-card">{t.common.loading}</div>
          ) : products.length === 0 ? (
            <div className="empty-card">
              <div className="empty-icon" aria-hidden="true">
                <Package size={28} />
              </div>
              <h2 className="empty-title">
                {search.trim() || categoryFilter !== 'all' || lowStockOnly
                  ? t.stock.noMatchesTitle
                  : t.stock.emptyTitle}
              </h2>
              <p className="empty-desc">
                {search.trim() || categoryFilter !== 'all' || lowStockOnly
                  ? t.stock.noMatchesDescription
                  : t.stock.emptyDescription}
              </p>
              {!search.trim() && categoryFilter === 'all' && !lowStockOnly && (
                <div className="btn-row-wrap" style={{ justifyContent: 'center' }}>
                  <button type="button" className="btn btn-primary" onClick={openAddModal}>
                    <Plus size={18} aria-hidden="true" />
                    <span>{t.stock.addProductBtn}</span>
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={handleLoadStarter}>
                    <Sparkles size={18} aria-hidden="true" />
                    <span>{t.stock.loadStarterBtn}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="cards-grid">
              {products.map((product) => {
                const isZero = product.quantity === 0;
                const isLow = product.quantity > 0 && product.quantity <= product.minStockLevel;
                const statusClass = isZero
                  ? 'status-badge-error'
                  : isLow
                    ? 'status-badge-warning'
                    : 'status-badge-success';
                const statusText = isZero
                  ? t.stock.outOfStockBadge
                  : isLow
                    ? t.stock.lowStockBadge
                    : t.stock.inStockBadge;

                return (
                  <article key={product._id} className="entity-card">
                    <div className="entity-card-top">
                      <div style={{ minWidth: 0 }}>
                        <h2 className="entity-title">{formatProductTitle(product)}</h2>
                        {formatProductSub(product) && (
                          <p className="entity-meta">{formatProductSub(product)}</p>
                        )}
                        <span className="category-pill">
                          {t.stock.categories[product.category] || product.category}
                        </span>
                      </div>
                      <span className={`status-badge ${statusClass}`}>{statusText}</span>
                    </div>

                    <div className="stock-stats-grid">
                      <div className="stock-stat-box">
                        <span className="stock-stat-label">{t.stock.availableLabel}</span>
                        <strong className="stock-stat-value">{product.quantity}</strong>
                      </div>
                      <div className="stock-stat-box">
                        <span className="stock-stat-label">{t.stock.minLevelLabel}</span>
                        <strong className="stock-stat-value">{product.minStockLevel}</strong>
                      </div>
                      <div className="stock-stat-box">
                        <span className="stock-stat-label">{t.stock.purchasePriceLabel}</span>
                        <strong className="stock-stat-value">
                          {currency}
                          {product.purchasePrice}
                        </strong>
                      </div>
                      <div className="stock-stat-box">
                        <span className="stock-stat-label">{t.stock.sellingPriceLabel}</span>
                        <strong className="stock-stat-value">
                          {currency}
                          {product.sellingPrice}
                        </strong>
                      </div>
                    </div>

                    {product.supplierName && (
                      <p className="entity-notes">
                        {t.stock.supplierLabel}: {product.supplierName}
                      </p>
                    )}

                    <div className="entity-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => openAdjustModal('purchase', product)}
                      >
                        <PackagePlus size={15} aria-hidden="true" />
                        <span>{t.stock.purchaseActionBtn}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openAdjustModal('damage', product)}
                        disabled={product.quantity <= 0}
                      >
                        <MinusCircle size={15} aria-hidden="true" />
                        <span>{t.stock.damageActionBtn}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openAdjustModal('correct', product)}
                      >
                        <SlidersHorizontal size={15} aria-hidden="true" />
                        <span>{t.stock.correctActionBtn}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEditModal(product)}
                        aria-label={`${t.common.edit} ${product.name}`}
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost-danger btn-sm"
                        onClick={() => setDeleteTarget(product)}
                        aria-label={`${t.common.delete} ${product.name}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="filter-bar">
            <select
              className="form-input filter-select"
              value={historyTypeFilter}
              onChange={(e) => setHistoryTypeFilter(e.target.value)}
              aria-label={t.stock.allTypes}
            >
              <option value="all">{t.stock.allTypes}</option>
              {Object.keys(t.stock.movementTypes).map((key) => (
                <option key={key} value={key}>
                  {t.stock.movementTypes[key]}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="empty-card">{t.common.loading}</div>
          ) : history.length === 0 ? (
            <div className="empty-card">
              <div className="empty-icon" aria-hidden="true">
                <History size={28} />
              </div>
              <h2 className="empty-title">{t.stock.historyEmptyTitle}</h2>
              <p className="empty-desc">{t.stock.historyEmptyDescription}</p>
            </div>
          ) : (
            <div className="cards-grid">
              {history.map((item) => {
                const isPositive = item.quantityChange >= 0;
                const displayName =
                  lang === 'ta' && item.tamilProductName ? item.tamilProductName : item.productName;
                return (
                  <article key={item._id} className="entity-card">
                    <div className="entity-card-top">
                      <div>
                        <h3 className="entity-title">{displayName}</h3>
                        <span className="category-pill">
                          {t.stock.movementTypes[item.type] || item.type}
                        </span>
                      </div>
                      <span
                        className={`status-badge ${
                          isPositive ? 'status-badge-success' : 'status-badge-error'
                        }`}
                      >
                        {isPositive ? `+${item.quantityChange}` : item.quantityChange}
                      </span>
                    </div>
                    <p className="entity-meta">
                      {item.previousQuantity} → {item.newQuantity}
                      {item.unitCost > 0 ? ` • ${currency}${item.unitCost}` : ''}
                    </p>
                    {(item.reason || item.supplierName) && (
                      <p className="entity-notes">
                        {[item.reason, item.supplierName].filter(Boolean).join(' • ')}
                      </p>
                    )}
                    <p className="history-date">
                      {new Date(item.createdAt).toLocaleString(lang === 'ta' ? 'ta-IN' : 'en-IN')}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {productModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="prod-modal-title">
          <div className="modal-card">
            <div className="modal-header">
              <h2 id="prod-modal-title" className="modal-title">
                {editingProduct ? t.stock.editProductTitle : t.stock.addProductTitle}
              </h2>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setProductModalOpen(false)}
                aria-label={t.common.close}
              >
                <X size={20} />
              </button>
            </div>

            {modalError && (
              <div className="alert alert-error" role="alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{modalError}</span>
              </div>
            )}

            <form className="form-stack" onSubmit={handleSaveProduct}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="prod-name">
                    {t.stock.productNameLabel}
                  </label>
                  <input
                    id="prod-name"
                    className="form-input"
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    placeholder={t.stock.productNamePlaceholder}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prod-tamil">
                    {t.stock.tamilNameLabel}
                  </label>
                  <input
                    id="prod-tamil"
                    className="form-input"
                    type="text"
                    value={productForm.tamilName}
                    onChange={(e) => setProductForm({ ...productForm, tamilName: e.target.value })}
                    placeholder={t.stock.tamilNamePlaceholder}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prod-cat">
                  {t.stock.categoryLabel}
                </label>
                <select
                  id="prod-cat"
                  className="form-input"
                  value={productForm.category}
                  onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                >
                  {CATEGORY_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {t.stock.categories[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="prod-buy">
                    {t.stock.purchasePriceLabel} ({currency})
                  </label>
                  <input
                    id="prod-buy"
                    className="form-input"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={productForm.purchasePrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, purchasePrice: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prod-sell">
                    {t.stock.sellingPriceLabel} ({currency})
                  </label>
                  <input
                    id="prod-sell"
                    className="form-input"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={productForm.sellingPrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, sellingPrice: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-grid-2">
                {!editingProduct && (
                  <div className="form-group">
                    <label className="form-label" htmlFor="prod-qty">
                      {t.stock.initialQtyLabel}
                    </label>
                    <input
                      id="prod-qty"
                      className="form-input"
                      type="number"
                      min="0"
                      step="1"
                      required
                      value={productForm.quantity}
                      onChange={(e) => setProductForm({ ...productForm, quantity: e.target.value })}
                    />
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label" htmlFor="prod-min">
                    {t.stock.minLevelLabel}
                  </label>
                  <input
                    id="prod-min"
                    className="form-input"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={productForm.minStockLevel}
                    onChange={(e) =>
                      setProductForm({ ...productForm, minStockLevel: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prod-sup">
                  {t.stock.supplierLabel}
                </label>
                <input
                  id="prod-sup"
                  className="form-input"
                  type="text"
                  value={productForm.supplierName}
                  onChange={(e) =>
                    setProductForm({ ...productForm, supplierName: e.target.value })
                  }
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setProductModalOpen(false)}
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

      {adjustModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adj-modal-title">
          <div className="modal-card modal-card-sm">
            <div className="modal-header">
              <h2 id="adj-modal-title" className="modal-title">
                {adjustModal.mode === 'purchase'
                  ? t.stock.purchaseModalTitle
                  : adjustModal.mode === 'damage'
                    ? t.stock.damageModalTitle
                    : t.stock.correctModalTitle}
              </h2>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setAdjustModal(null)}
                aria-label={t.common.close}
              >
                <X size={20} />
              </button>
            </div>

            <p className="section-subtitle" style={{ marginTop: 6 }}>
              {formatProductTitle(adjustModal.product)} ({t.stock.availableLabel}:{' '}
              {adjustModal.product.quantity})
            </p>

            {modalError && (
              <div className="alert alert-error" role="alert" style={{ marginTop: 10 }}>
                <AlertCircle size={18} aria-hidden="true" />
                <span>{modalError}</span>
              </div>
            )}

            <form className="form-stack" onSubmit={handleSaveAdjustment}>
              <div className="form-group">
                <label className="form-label" htmlFor="adj-qty">
                  {adjustModal.mode === 'purchase'
                    ? t.stock.qtyToAddLabel
                    : adjustModal.mode === 'damage'
                      ? t.stock.qtyToDeductLabel
                      : t.stock.newQtyLabel}
                </label>
                <input
                  id="adj-qty"
                  className="form-input"
                  type="number"
                  min={adjustModal.mode === 'correct' ? '0' : '1'}
                  max={adjustModal.mode === 'damage' ? adjustModal.product.quantity : undefined}
                  step="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                />
              </div>

              {adjustModal.mode === 'purchase' && (
                <>
                  <div className="form-group">
                    <label className="form-label" htmlFor="adj-price">
                      {t.stock.purchasePriceLabel} ({currency})
                    </label>
                    <input
                      id="adj-price"
                      className="form-input"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={adjustPrice}
                      onChange={(e) => setAdjustPrice(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="adj-sup">
                      {t.stock.supplierLabel}
                    </label>
                    <input
                      id="adj-sup"
                      className="form-input"
                      type="text"
                      value={adjustSupplier}
                      onChange={(e) => setAdjustSupplier(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="form-group">
                <label className="form-label" htmlFor="adj-reason">
                  {t.stock.reasonLabel}
                </label>
                <input
                  id="adj-reason"
                  className="form-input"
                  type="text"
                  required={adjustModal.mode !== 'purchase'}
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder={t.stock.reasonPlaceholder}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setAdjustModal(null)}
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
        title={t.stock.deleteConfirmTitle}
        message={t.stock.deleteConfirmMessage}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        onConfirm={handleDeleteProduct}
        onCancel={() => setDeleteTarget(null)}
        isBusy={deleting}
      />
    </div>
  );
}

