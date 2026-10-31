import React, { useEffect, useState } from 'react';

interface ProductMasterProps {
  apiFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

interface ProductItem {
  id: string;
  productCode: string;
  name: string;
  description: string | null;
  unitPrice: string;
  currency: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
}

export const ProductMaster: React.FC<ProductMasterProps> = ({ apiFetch }) => {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [productCode, setProductCode] = useState<string>('');
  const [name, setName] = useState<string>('');
  const [unitPrice, setUnitPrice] = useState<string>('1000.00');
  const [currency, setCurrency] = useState<string>('INR');
  const [description, setDescription] = useState<string>('');
  const [createLoading, setCreateLoading] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const fetchProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/v1/products?pageSize=100');
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || 'Failed to fetch products');
      }
      setProducts(data.items || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error loading products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      const res = await apiFetch('/api/v1/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productCode: productCode.trim(),
          name: name.trim(),
          unitPrice: unitPrice.trim(),
          currency: currency.trim() || 'INR',
          description: description.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || data.message || 'Failed to create product');
      }

      setCreateSuccess(`Product ${data.productCode || productCode} created successfully!`);
      setProductCode('');
      setName('');
      setUnitPrice('1000.00');
      setDescription('');
      setShowCreateModal(false);
      fetchProducts();
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create product');
    } finally {
      setCreateLoading(false);
    }
  };

  const formatPrice = (val: string, curr = 'INR') => {
    const num = parseFloat(val);
    if (isNaN(num)) return val;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: curr,
      maximumFractionDigits: 2,
    }).format(num);
  };

  return (
    <div className="master-container" data-testid="product-master-section">
      <div className="master-header">
        <div>
          <h2>Product Master</h2>
          <p className="master-subtitle">
            Manage product catalog, base prices, and SKUs used in commercial invoice line items.
          </p>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setShowCreateModal(true);
            setCreateError(null);
            setCreateSuccess(null);
          }}
        >
          + Add New Product
        </button>
      </div>

      {createSuccess && (
        <div className="alert-banner alert-success" role="alert">
          <span>✓ {createSuccess}</span>
          <button type="button" className="alert-close" onClick={() => setCreateSuccess(null)}>✕</button>
        </div>
      )}

      {error && (
        <div className="alert-banner alert-error" role="alert">
          <span>⚠️ {error}</span>
          <button type="button" className="alert-close" onClick={() => setError(null)}>✕</button>
        </div>
      )}

      {/* Products Table */}
      <div className="content-card table-card">
        <div className="table-responsive">
          <table className="clean-table">
            <thead>
              <tr>
                <th>Product SKU / Code</th>
                <th>Product Name</th>
                <th>Unit Price</th>
                <th>Currency</th>
                <th>Description</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {products.length > 0 ? (
                products.map((prod) => (
                  <tr key={prod.id}>
                    <td>
                      <strong className="code-pill">{prod.productCode}</strong>
                    </td>
                    <td>
                      <strong>{prod.name}</strong>
                    </td>
                    <td className="num-col font-medium">{formatPrice(prod.unitPrice, prod.currency)}</td>
                    <td>{prod.currency}</td>
                    <td>{prod.description || '—'}</td>
                    <td>
                      <span className={`status-pill ${prod.status.toLowerCase()}`}>
                        {prod.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="empty-table-cell">
                    {loading ? 'Loading product catalog...' : 'No products found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Product Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Add Product to Catalog</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="modal-form">
              {createError && (
                <div className="auth-error-banner" role="alert">
                  <span className="error-icon">⚠️</span>
                  <span>{createError}</span>
                </div>
              )}

              <div className="form-row">
                <div className="form-group flex-1">
                  <label htmlFor="prod-code-input">Product SKU / Code *</label>
                  <input
                    id="prod-code-input"
                    type="text"
                    className="modal-input"
                    placeholder="e.g. PRD-ERP-01"
                    value={productCode}
                    onChange={(e) => setProductCode(e.target.value)}
                    required
                  />
                  <small className="field-hint">Alphanumeric, hyphens or underscores</small>
                </div>

                <div className="form-group flex-1">
                  <label htmlFor="prod-price-input">Unit Price (Before Tax) *</label>
                  <input
                    id="prod-price-input"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="modal-input"
                    placeholder="e.g. 5000.00"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group flex-2">
                  <label htmlFor="prod-name-input">Product Name *</label>
                  <input
                    id="prod-name-input"
                    type="text"
                    className="modal-input"
                    placeholder="e.g. Cloud ERP Suite - Annual"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group flex-1">
                  <label htmlFor="prod-curr-input">Currency</label>
                  <input
                    id="prod-curr-input"
                    type="text"
                    className="modal-input"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                    maxLength={3}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="prod-desc-input">Description</label>
                <textarea
                  id="prod-desc-input"
                  className="modal-input modal-textarea"
                  placeholder="Optional product specifications or licensing terms..."
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={createLoading}
                >
                  {createLoading ? 'Adding...' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductMaster;
