import { useState, useEffect } from 'react';
import './Dashboard.css';

export default function AdminDashboard({ onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');

  // Dynamic State
  const [cities, setCities] = useState([]);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);

  // Fetch initial data on load
  const fetchProducts = async () => {
    try {
      const res = await fetch('http://localhost:8080/api/products');
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch (err) {
      console.error("Error fetching products:", err);
    }
  };

  // Orders State
  const [orders, setOrders] = useState([]);
  const [orderSearchTerm, setOrderSearchTerm] = useState('');
  const [selectedOrderStatusFilter, setSelectedOrderStatusFilter] = useState('ALL');
  const [viewingOrderDetail, setViewingOrderDetail] = useState(null);
  const [selectedBillOrder, setSelectedBillOrder] = useState(null);

  const fetchOrders = async () => {
    try {
      const res = await fetch('http://localhost:8080/api/orders');
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error("Error fetching orders:", err);
    }
  };

  useEffect(() => {
    fetch('http://localhost:8080/api/cities')
      .then(res => res.json())
      .then(data => setCities(data.map(c => c.name)))
      .catch(err => console.error("Error fetching cities:", err));

    fetch('http://localhost:8080/api/shops')
      .then(res => res.json())
      .then(data => {
        setShops(data.map(s => ({
          id: s.id,
          name: s.name,
          city: s.city.name,
          owner: s.owner || s.address, // Fallback to address if owner is null (legacy)
          contact: s.contact || 'N/A'
        })));
      })
      .catch(err => console.error("Error fetching shops:", err));

    fetchProducts();
    fetchOrders();
  }, []);

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await fetch(`http://localhost:8080/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        const updated = await res.json();
        setOrders(orders.map(o => o.id === orderId ? updated : o));
        if (viewingOrderDetail && viewingOrderDetail.id === orderId) {
          setViewingOrderDetail(updated);
        }
      }
    } catch (err) {
      console.error("Error updating order status:", err);
    }
  };

  const handleDeleteOrder = async (orderId, storeName) => {
    const confirmMsg = storeName 
      ? `Are you sure you want to delete the order for "${storeName}"? This action cannot be undone.`
      : `Are you sure you want to delete this order?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await fetch(`http://localhost:8080/api/orders/${orderId}`, {
        method: 'DELETE'
      });
      if (res.ok || res.status === 204) {
        setOrders(prev => prev.filter(o => o.id !== orderId));
        if (selectedBillOrder && selectedBillOrder.id === orderId) {
          setSelectedBillOrder(null);
        }
      } else {
        alert('Failed to delete order. Server returned status: ' + res.status);
      }
    } catch (err) {
      console.error("Error deleting order:", err);
      alert('Error deleting order: ' + err.message);
    }
  };

  // View State for Clients tab
  const [selectedCityView, setSelectedCityView] = useState(null); // null = show cities, string = show shops in that city
  const [showAddCity, setShowAddCity] = useState(false);
  const [showAddShop, setShowAddShop] = useState(false);
  const [selectedShopDetails, setSelectedShopDetails] = useState(null);

  // Form State
  const [newCityName, setNewCityName] = useState('');
  const [newShop, setNewShop] = useState({ name: '', city: '', owner: '', contact: '' });
  const [citySearchTerm, setCitySearchTerm] = useState('');

  // Product Form State & Filter State
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [selectedTaxFilter, setSelectedTaxFilter] = useState('ALL');
  const [productForm, setProductForm] = useState({
    name: '',
    hsnCode: '',
    netRate: '',
    taxGst: '18'
  });

  const handleAddCity = async (e) => {
    e.preventDefault();
    const trimmedCity = newCityName.trim();
    if (trimmedCity && !cities.includes(trimmedCity)) {
      try {
        const response = await fetch('http://localhost:8080/api/cities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: trimmedCity })
        });

        if (response.ok) {
          setCities([...cities, trimmedCity]);
          setNewCityName('');
          setShowAddCity(false);
        } else {
          console.error("Failed to save city");
        }
      } catch (err) {
        console.error("Error saving city:", err);
      }
    }
  };

  const handleAddShop = async (e) => {
    e.preventDefault();
    if (newShop.name && newShop.city) {
      try {
        // First we need the city ID. Since the UI only has the city name, we need to fetch cities to match.
        const citiesRes = await fetch('http://localhost:8080/api/cities');
        const allCities = await citiesRes.json();
        const cityObj = allCities.find(c => c.name === newShop.city);

        if (!cityObj) {
          console.error("City not found in database!");
          return;
        }

        const response = await fetch('http://localhost:8080/api/shops', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: newShop.name,
            owner: newShop.owner,
            contact: newShop.contact,
            address: 'Not Provided',
            city: { id: cityObj.id }
          })
        });

        if (response.ok) {
          const savedShop = await response.json();
          setShops([...shops, {
            id: savedShop.id,
            name: savedShop.name,
            city: newShop.city, // The backend response might only contain the city ID, so use the known name
            owner: savedShop.owner || savedShop.address,
            contact: savedShop.contact || 'N/A'
          }]);
          setNewShop({ name: '', city: '', owner: '', contact: '' });
          setShowAddShop(false);
        } else {
          console.error("Failed to save shop");
        }
      } catch (err) {
        console.error("Error saving shop:", err);
      }
    }
  };

  // Tax calculation helper for preview & live updates (Invoice standard: Rate = Net Rate / (1 + GST%))
  const calculateTaxBreakdown = (netRateInput, taxGstInput) => {
    const net = parseFloat(netRateInput) || 0;
    const gst = parseFloat(taxGstInput) || 0;
    const divisor = 1.0 + (gst / 100.0);
    const baseRate = divisor > 0 ? (net / divisor) : net;
    const roundedRate = Math.round(baseRate * 100) / 100;
    const totalTax = Math.round((net - roundedRate) * 100) / 100;
    const cgstPercent = Math.round((gst / 2.0) * 100) / 100;
    const sgstPercent = Math.round((gst / 2.0) * 100) / 100;
    const cgstAmount = Math.round((totalTax / 2.0) * 100) / 100;
    const sgstAmount = Math.round((totalTax - cgstAmount) * 100) / 100;

    return {
      netRate: net,
      taxGst: gst,
      rate: roundedRate,
      cgstPercent,
      sgstPercent,
      cgstAmount,
      sgstAmount,
      taxAmount: totalTax
    };
  };

  const openAddProductModal = () => {
    setEditingProduct(null);
    setProductForm({ name: '', hsnCode: '', netRate: '', taxGst: '18' });
    setShowAddProduct(true);
  };

  const openEditProductModal = (product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      hsnCode: product.hsnCode || '',
      netRate: product.netRate.toString(),
      taxGst: product.taxGst.toString()
    });
    setShowAddProduct(true);
  };

  const closeProductModal = () => {
    setShowAddProduct(false);
    setEditingProduct(null);
    setProductForm({ name: '', hsnCode: '', netRate: '', taxGst: '18' });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!productForm.name || !productForm.netRate) {
      return;
    }

    const payload = {
      name: productForm.name.trim(),
      hsnCode: productForm.hsnCode.trim(),
      netRate: parseFloat(productForm.netRate),
      taxGst: parseFloat(productForm.taxGst) || 0
    };

    try {
      if (editingProduct) {
        const res = await fetch(`http://localhost:8080/api/products/${editingProduct.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const updated = await res.json();
          setProducts(products.map(p => p.id === updated.id ? updated : p));
          closeProductModal();
        }
      } else {
        const res = await fetch('http://localhost:8080/api/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const created = await res.json();
          setProducts([...products, created]);
          closeProductModal();
        }
      }
    } catch (err) {
      console.error("Error saving product:", err);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (window.confirm("Are you sure you want to delete this product?")) {
      try {
        const res = await fetch(`http://localhost:8080/api/products/${id}`, {
          method: 'DELETE'
        });
        if (res.ok) {
          setProducts(products.filter(p => p.id !== id));
        }
      } catch (err) {
        console.error("Error deleting product:", err);
      }
    }
  };

  const renderInventoryTab = () => {
    const preview = calculateTaxBreakdown(productForm.netRate, productForm.taxGst);

    const filteredProducts = products.filter(p => {
      return p.name.toLowerCase().includes(productSearchTerm.toLowerCase()) ||
        (p.hsnCode && p.hsnCode.toLowerCase().includes(productSearchTerm.toLowerCase()));
    });

    return (
      <div className="content-section fade-in">
        <div className="section-header">
          <div>
            <h2>Products & GST Catalog</h2>
            <p className="section-subtitle">Manage products, HSN codes, Net Rates, and automatic Tax calculations</p>
          </div>
          <button className="submit-btn" style={{ margin: 0, padding: '10px 20px', fontSize: '14px' }} onClick={openAddProductModal}>
            + Add Product
          </button>
        </div>

        {/* Quick Stats Banner */}
        <div className="product-summary-bar">
          <div className="summary-item">
            <span className="summary-label">Total Catalog Items</span>
            <span className="summary-val">{products.length} Products</span>
          </div>
        </div>

        {/* Search Bar */}
        <div className="product-filter-bar">
          <div className="product-search-wrapper">
            <input
              type="text"
              placeholder="Search by product name or HSN code..."
              value={productSearchTerm}
              onChange={(e) => setProductSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        {/* Products Table */}
        <div className="data-table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>#</th>
                <th>Product Name</th>
                <th>HSN Code</th>
                <th style={{ textAlign: 'right' }}>Net Rate (₹)</th>
                <th style={{ textAlign: 'center' }}>Tax (GST %)</th>
                <th style={{ textAlign: 'right', background: 'rgba(217, 119, 6, 0.08)' }}>
                  Rate (Excl. Tax)
                  <span className="th-subtext">Reduced after tax</span>
                </th>
                <th style={{ textAlign: 'right' }}>
                  CGST Value
                  <span className="th-subtext">Central GST</span>
                </th>
                <th style={{ textAlign: 'right' }}>
                  SGST Value
                  <span className="th-subtext">State GST</span>
                </th>
                <th style={{ textAlign: 'center' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length > 0 ? (
                filteredProducts.map((product, index) => (
                  <tr key={product.id}>
                    <td style={{ color: 'var(--text-muted)' }}>{index + 1}</td>
                    <td>
                      <div className="product-table-name">
                        <strong>{product.name}</strong>
                      </div>
                    </td>
                    <td>
                      <span className="hsn-badge">{product.hsnCode || '—'}</span>
                    </td>
                    <td style={{ textAlign: 'right' }} className="rate-cell net-rate">
                      ₹{Number(product.netRate).toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="gst-tag">
                        {product.taxGst}%
                        <small className="gst-split">({(product.taxGst / 2).toFixed(1)}% + {(product.taxGst / 2).toFixed(1)}%)</small>
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', background: 'rgba(217, 119, 6, 0.04)' }} className="rate-cell base-rate">
                      ₹{Number(product.rate).toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'right' }} className="tax-cell">
                      ₹{Number(product.cgstAmount).toFixed(2)}
                      <small className="tax-percent-sub">{product.cgstPercent}%</small>
                    </td>
                    <td style={{ textAlign: 'right' }} className="tax-cell">
                      ₹{Number(product.sgstAmount).toFixed(2)}
                      <small className="tax-percent-sub">{product.sgstPercent}%</small>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div className="table-action-btns">
                        <button className="action-link edit-link" onClick={() => openEditProductModal(product)}>
                          Edit
                        </button>
                        <button className="action-link delete-link" onClick={() => handleDeleteProduct(product.id)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '48px 24px' }}>
                    <div className="empty-catalog-box">
                      <div className="empty-icon">📦</div>
                      <h3>No products found</h3>
                      <p>{productSearchTerm || selectedTaxFilter !== 'ALL' ? 'No products match your search or filter criteria.' : 'Start by adding your first wholesale product with Net Rate and GST.'}</p>
                      <button className="submit-btn" style={{ marginTop: '16px', display: 'inline-block' }} onClick={openAddProductModal}>
                        + Add First Product
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Add / Edit Product Modal */}
        {showAddProduct && (
          <div className="modal-overlay">
            <div className="modal-content product-modal">
              <div className="modal-header">
                <h3>{editingProduct ? 'Edit Product' : 'Add New Product'}</h3>
                <span className="modal-desc">
                  Enter product details. The Base Rate and CGST/SGST amounts will be calculated automatically from the Net Rate.
                </span>
              </div>

              <form onSubmit={handleSaveProduct}>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label>Product Name *</label>
                    <div className="input-wrapper">
                      <input
                        type="text"
                        value={productForm.name}
                        onChange={e => setProductForm({ ...productForm, name: e.target.value })}
                        required
                        placeholder="e.g. Parle-G Gold 250g"
                        autoFocus
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>HSN Code</label>
                    <div className="input-wrapper">
                      <input
                        type="text"
                        value={productForm.hsnCode}
                        onChange={e => setProductForm({ ...productForm, hsnCode: e.target.value })}
                        placeholder="e.g. 19053100"
                      />
                    </div>
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label>Net Rate (₹) * <small className="label-tip">(Inclusive of Tax)</small></label>
                    <div className="input-wrapper currency-input-wrapper">
                      <span className="input-prefix">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={productForm.netRate}
                        onChange={e => setProductForm({ ...productForm, netRate: e.target.value })}
                        required
                        placeholder="0.00"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Tax (GST %) *</label>
                    <div className="input-wrapper percent-input-wrapper">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={productForm.taxGst}
                        onChange={e => setProductForm({ ...productForm, taxGst: e.target.value })}
                        required
                        placeholder="e.g. 18"
                      />
                      <span className="input-suffix">%</span>
                    </div>

                    {/* Quick GST buttons */}
                    <div className="quick-gst-chips">
                      {[0, 5, 12, 18, 28].map(slab => (
                        <button
                          key={slab}
                          type="button"
                          className={`gst-chip ${Number(productForm.taxGst) === slab ? 'selected' : ''}`}
                          onClick={() => setProductForm({ ...productForm, taxGst: slab.toString() })}
                        >
                          {slab}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Real-Time GST & Base Rate Breakdown Card */}
                <div className="tax-breakdown-card">
                  <div className="breakdown-header">
                    <span className="breakdown-title">⚡ Live Tax Calculation Breakdown</span>
                    <span className="breakdown-pill">Auto-Computed</span>
                  </div>

                  <div className="breakdown-grid">
                    <div className="breakdown-item">
                      <span className="bd-label">Rate (Excluded Tax)</span>
                      <span className="bd-value rate-highlight">₹{preview.rate.toFixed(2)}</span>
                      <span className="bd-formula">Net Rate ÷ (1 + {preview.taxGst}%)</span>
                    </div>

                    <div className="breakdown-item">
                      <span className="bd-label">CGST ({preview.cgstPercent}%)</span>
                      <span className="bd-value tax-highlight">₹{preview.cgstAmount.toFixed(2)}</span>
                      <span className="bd-formula">Central Tax (50%)</span>
                    </div>

                    <div className="breakdown-item">
                      <span className="bd-label">SGST ({preview.sgstPercent}%)</span>
                      <span className="bd-value tax-highlight">₹{preview.sgstAmount.toFixed(2)}</span>
                      <span className="bd-formula">State Tax (50%)</span>
                    </div>

                    <div className="breakdown-item final-total">
                      <span className="bd-label">Net Rate (Final Price)</span>
                      <span className="bd-value total-highlight">₹{preview.netRate.toFixed(2)}</span>
                      <span className="bd-formula">Rate + CGST + SGST</span>
                    </div>
                  </div>
                </div>

                <div className="modal-actions">
                  <button type="button" className="cancel-btn" onClick={closeProductModal}>Cancel</button>
                  <button type="submit" className="submit-btn">{editingProduct ? 'Update Product' : 'Save Product'}</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderClientsTab = () => {
    if (selectedCityView) {
      // Show shops in selected city
      const cityShops = shops.filter(s => s.city === selectedCityView);
      return (
        <div className="content-section fade-in">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <button className="back-btn" onClick={() => setSelectedCityView(null)}>
                ← Back
              </button>
              <h2>Shops in {selectedCityView}</h2>
            </div>
            <button className="submit-btn" style={{ margin: 0, padding: '8px 16px', fontSize: '14px' }} onClick={() => {
              setNewShop({ ...newShop, city: selectedCityView });
              setShowAddShop(true);
            }}>
              + Add Shop Here
            </button>
          </div>

          <div className="data-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Shop Name</th>
                  <th>Owner</th>
                  <th>Contact</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {cityShops.length > 0 ? cityShops.map(shop => (
                  <tr key={shop.id}>
                    <td><strong>{shop.name}</strong></td>
                    <td>{shop.owner}</td>
                    <td>{shop.contact}</td>
                    <td>
                      <button className="action-link" onClick={() => setSelectedShopDetails(shop)}>View Details</button>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                      No shops found in this city yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Add Shop Modal */}
          {showAddShop && (
            <div className="modal-overlay">
              <div className="modal-content">
                <h3>Add New Shop</h3>
                <form onSubmit={handleAddShop}>
                  <div className="form-group">
                    <label>Shop Name</label>
                    <div className="input-wrapper">
                      <input type="text" value={newShop.name} onChange={e => setNewShop({ ...newShop, name: e.target.value })} required placeholder="e.g. Super Mart" />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>City</label>
                    <div className="input-wrapper" style={{ background: '#f5ede3', borderRadius: '12px', padding: '14px 16px', color: '#57534e', border: '1.5px solid #e7ded3' }}>
                      {newShop.city || selectedCityView}
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Owner Name</label>
                    <div className="input-wrapper">
                      <input type="text" value={newShop.owner} onChange={e => setNewShop({ ...newShop, owner: e.target.value })} required placeholder="e.g. John Doe" />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Contact Number</label>
                    <div className="input-wrapper">
                      <input type="text" value={newShop.contact} onChange={e => setNewShop({ ...newShop, contact: e.target.value })} required placeholder="e.g. 9876543210" />
                    </div>
                  </div>
                  <div className="modal-actions">
                    <button type="button" className="cancel-btn" onClick={() => setShowAddShop(false)}>Cancel</button>
                    <button type="submit" className="submit-btn">Save Shop</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Shop Details Modal */}
          {selectedShopDetails && (
            <div className="modal-overlay">
              <div className="modal-content">
                <h3>Shop Details</h3>
                <div style={{ marginBottom: '20px', lineHeight: '1.6' }}>
                  <p><strong>Name:</strong> {selectedShopDetails.name}</p>
                  <p><strong>City:</strong> {selectedShopDetails.city}</p>
                  <p><strong>Owner:</strong> {selectedShopDetails.owner}</p>
                  <p><strong>Contact:</strong> {selectedShopDetails.contact}</p>
                </div>
                <div className="modal-actions">
                  <button type="button" className="submit-btn" onClick={() => setSelectedShopDetails(null)}>Close</button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // Show all cities
    return (
      <div className="content-section fade-in">
        <div className="section-header">
          <h2>Cities & Regions</h2>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button className="submit-btn" style={{ margin: 0, padding: '8px 16px', fontSize: '14px' }} onClick={() => setShowAddCity(true)}>
              + Add City
            </button>
          </div>
        </div>

        {/* Add City Modal */}
        {showAddCity && (
          <div className="modal-overlay">
            <div className="modal-content">
              <h3>Add New City</h3>
              <form onSubmit={handleAddCity}>
                <div className="form-group">
                  <label>City Name</label>
                  <div className="input-wrapper">
                    <input autoFocus type="text" value={newCityName} onChange={e => setNewCityName(e.target.value)} required placeholder="e.g. Bangalore" />
                  </div>
                </div>
                <div className="modal-actions">
                  <button type="button" className="cancel-btn" onClick={() => setShowAddCity(false)}>Cancel</button>
                  <button type="submit" className="submit-btn">Save City</button>
                </div>
              </form>
            </div>
          </div>
        )}

        <div className="city-search-container" style={{ marginBottom: '24px' }}>
          <input
            type="text"
            placeholder="Search cities or villages..."
            value={citySearchTerm}
            onChange={(e) => setCitySearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="cities-flex-list">
          {cities
            .filter(city => city.toLowerCase().includes(citySearchTerm.toLowerCase()))
            .map((city, index) => {
              const cityShopCount = shops.filter(s => s.city === city).length;
              return (
                <div key={city} className="city-list-item" onClick={() => setSelectedCityView(city)}>
                  <span className="city-index">{index + 1}.</span>
                  <span className="city-name">{city}</span>
                  <span className="city-count">({cityShopCount} Shop{cityShopCount !== 1 ? 's' : ''})</span>
                </div>
              );
            })}
          {cities.filter(city => city.toLowerCase().includes(citySearchTerm.toLowerCase())).length === 0 && (
            <div className="placeholder-box" style={{ width: '100%' }}>
              <p>No cities found matching "{citySearchTerm}".</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  const numberToWords = (num) => {
    if (!num || isNaN(num)) return "Zero Rupees Only";
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 
               'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    const inWords = (n) => {
      if (n < 20) return a[n];
      if (n < 100) return b[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + a[n % 10] : '');
      if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 !== 0 ? ' and ' + inWords(n % 100) : '');
      if (n < 100000) return inWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 !== 0 ? ' ' + inWords(n % 1000) : '');
      if (n < 10000000) return inWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 !== 0 ? ' ' + inWords(n % 100000) : '');
      return inWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 !== 0 ? ' ' + inWords(n % 10000000) : '');
    };

    const whole = Math.floor(num);
    const fraction = Math.round((num - whole) * 100);
    let res = inWords(whole) + ' Rupees';
    if (fraction > 0) {
      res += ' and ' + inWords(fraction) + ' Paise';
    }
    return res + ' Only';
  };

  const renderBillView = (order) => {
    const shop = order.shop || {};
    const cityName = shop.city?.name || (typeof shop.city === 'string' ? shop.city : 'N/A');
    const ownerName = shop.owner || 'N/A';
    const contactNumber = shop.contact || 'N/A';

    return (
      <div className="bill-view-wrapper fade-in">
        {/* Top actions toolbar (hidden during printing) */}
        <div className="bill-top-actions no-print">
          <button 
            type="button" 
            className="bill-back-btn" 
            onClick={() => setSelectedBillOrder(null)}
          >
            ← Back to Store Orders
          </button>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
              Order: <strong style={{ color: 'var(--text-main)' }}>{order.orderNumber}</strong>
            </span>
            <button 
              type="button" 
              className="bill-print-btn" 
              onClick={() => window.print()}
            >
              🖨️ Print Bill / Invoice
            </button>
            <button 
              type="button" 
              className="bill-delete-btn" 
              onClick={() => handleDeleteOrder(order.id, shop.name || order.orderNumber)}
            >
              🗑️ Delete Order
            </button>
          </div>
        </div>

        {/* Printable Bill Document */}
        <div className="printable-bill-paper">
          {/* Bill Header */}
          <div className="bill-header-row">
            <div>
              <h1 className="bill-brand-title">SHIVA SHANMUGA TRADER</h1>
              <p className="bill-brand-subtitle">General Wholesale & Supply Order Booking</p>
              <p className="bill-brand-subtitle" style={{ fontSize: '12px', marginTop: '3px' }}>GSTIN: 33AAAAA0000A1Z5 • Phone: +91 98765 43210</p>
            </div>
            <div className="bill-badge-title">
              <span className="bill-type-tag">TAX INVOICE / BILL</span>
              <div className="bill-num"><strong>Bill No:</strong> {order.orderNumber || ('ORD-' + order.id)}</div>
              <div className="bill-num" style={{ fontSize: '13px', color: '#64748b', marginTop: '2px' }}>
                <strong>Date:</strong> {order.orderDate}
              </div>
            </div>
          </div>

          {/* Shop and Order Metadata Grid */}
          <div className="bill-meta-grid">
            <div>
              <div className="bill-meta-box-title">STORE / CUSTOMER DETAILS</div>
              <div className="bill-store-name">{shop.name || 'Store Name'}</div>
              <div className="bill-store-field">
                <strong>City:</strong> <span>{cityName}</span>
              </div>
              <div className="bill-store-field">
                <strong>Owner Name:</strong> <span>{ownerName}</span>
              </div>
              <div className="bill-store-field">
                <strong>Mobile Number:</strong> <span style={{ fontWeight: '700', color: '#0f172a' }}>{contactNumber}</span>
              </div>
              {shop.address && shop.address !== 'Not Provided' && (
                <div className="bill-store-field">
                  <strong>Address:</strong> <span>{shop.address}</span>
                </div>
              )}
            </div>

            <div>
              <div className="bill-meta-box-title">BILLING & DISPATCH INFO</div>
              <div className="bill-store-field">
                <strong>Bill Date:</strong> <span>{order.orderDate}</span>
              </div>
              <div className="bill-store-field">
                <strong>Order Ref:</strong> <span>{order.orderNumber}</span>
              </div>
              <div className="bill-store-field">
                <strong>Booked By:</strong> <span>{order.salesRepName || 'Sales Rep'}</span>
              </div>
              <div className="bill-store-field">
                <strong>Payment Mode:</strong> <span>Credit / Wholesale Account</span>
              </div>
            </div>
          </div>

          {/* Ordered Items Table */}
          <div className="bill-table-wrapper">
            <table className="bill-invoice-table">
              <thead>
                <tr>
                  <th style={{ width: '35px', textAlign: 'center' }}>#</th>
                  <th>Product Description</th>
                  <th style={{ width: '85px', textAlign: 'center' }}>HSN</th>
                  <th style={{ width: '55px', textAlign: 'center' }}>Qty</th>
                  <th style={{ width: '55px', textAlign: 'center' }}>Free</th>
                  <th style={{ width: '90px', textAlign: 'right' }}>Rate (₹)</th>
                  <th style={{ width: '65px', textAlign: 'center' }}>GST %</th>
                  <th style={{ width: '95px', textAlign: 'right' }}>Base (₹)</th>
                  <th style={{ width: '105px', textAlign: 'right' }}>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {order.items && order.items.length > 0 ? order.items.map((it, idx) => (
                  <tr key={it.id || idx}>
                    <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                    <td><strong>{it.productName || (it.product ? it.product.name : 'Item')}</strong></td>
                    <td style={{ textAlign: 'center', fontFamily: 'monospace' }}>{it.hsnCode || '—'}</td>
                    <td style={{ textAlign: 'center', fontWeight: '700' }}>{it.quantity}</td>
                    <td style={{ textAlign: 'center', color: it.free > 0 ? '#059669' : '#94a3b8', fontWeight: '600' }}>
                      {it.free > 0 ? `+${it.free}` : '0'}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: '600' }}>₹{Number(it.netRate).toFixed(2)}</td>
                    <td style={{ textAlign: 'center' }}>{it.taxGst}%</td>
                    <td style={{ textAlign: 'right', color: '#475569' }}>₹{Number(it.rate).toFixed(2)}</td>
                    <td style={{ textAlign: 'right', fontWeight: '700' }}>₹{Number(it.amount).toFixed(2)}</td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '20px' }}>No items in this order.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Bill Summary & Totals */}
          <div className="bill-summary-row">
            <div className="bill-words-box">
              <div style={{ fontWeight: '700', marginBottom: '6px', color: '#0f172a' }}>Amount in Words:</div>
              <div style={{ fontStyle: 'italic', lineHeight: '1.4' }}>{numberToWords(order.grandTotal)}</div>
              
              <div style={{ marginTop: '14px', fontSize: '12px', color: '#64748b', borderTop: '1px dashed #cbd5e1', paddingTop: '10px' }}>
                <strong>Total Items:</strong> {order.totalQuantity} Units
                {order.totalFree > 0 && <span> (+ {order.totalFree} Complimentary Free)</span>}
              </div>
            </div>

            <div>
              <table className="bill-totals-table">
                <tbody>
                  <tr>
                    <td style={{ color: '#475569' }}>Taxable Base Amount:</td>
                    <td style={{ textAlign: 'right', fontWeight: '600' }}>
                      ₹{(Number(order.grandTotal || 0) - Number(order.totalTaxAmount || 0)).toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: '#475569' }}>Total GST Tax Amount:</td>
                    <td style={{ textAlign: 'right', fontWeight: '600', color: '#d97706' }}>
                      ₹{Number(order.totalTaxAmount || 0).toFixed(2)}
                    </td>
                  </tr>
                  <tr className="bill-grand-total-row">
                    <td>GRAND TOTAL:</td>
                    <td style={{ textAlign: 'right' }}>
                      ₹{Number(order.grandTotal || 0).toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Signatures & Terms */}
          <div className="bill-signatures-row">
            <div>
              <div style={{ fontSize: '11px', color: '#64748b', lineHeight: '1.5' }}>
                <div>• Goods once sold will not be taken back without prior notice.</div>
                <div>• Subject to local wholesale jurisdiction.</div>
              </div>
            </div>
            <div className="bill-sign-box">
              <div style={{ fontWeight: '700', color: '#0f172a', marginBottom: '40px' }}>For SHIVA SHANMUGA TRADER</div>
              <div>Authorized Signatory</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderOrdersTab = () => {
    if (selectedBillOrder) {
      return renderBillView(selectedBillOrder);
    }

    const filteredOrders = orders.filter(o => {
      return !orderSearchTerm ||
        (o.shop?.name && o.shop.name.toLowerCase().includes(orderSearchTerm.toLowerCase())) ||
        (o.shop?.city?.name && o.shop.city.name.toLowerCase().includes(orderSearchTerm.toLowerCase())) ||
        (o.shop?.city && typeof o.shop.city === 'string' && o.shop.city.toLowerCase().includes(orderSearchTerm.toLowerCase())) ||
        (o.orderNumber && o.orderNumber.toLowerCase().includes(orderSearchTerm.toLowerCase()));
    });

    const totalRevenue = orders.reduce((acc, o) => acc + (o.grandTotal || 0), 0);
    const totalUnits = orders.reduce((acc, o) => acc + (o.totalQuantity || 0), 0);

    return (
      <div className="content-section fade-in">
        <div className="section-header">
          <div>
            <h2>Store Orders</h2>
            <p className="section-subtitle">Select any store name to view and print the order bill</p>
          </div>
          <button 
            className="submit-btn" 
            style={{ margin: 0, padding: '10px 20px', fontSize: '14px' }}
            onClick={fetchOrders}
          >
            ↻ Refresh Orders
          </button>
        </div>

        {/* Quick Summary Cards */}
        <div className="product-summary-bar">
          <div className="summary-item">
            <span className="summary-label">Total Store Orders</span>
            <span className="summary-val">{orders.length}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Total Sales Volume</span>
            <span className="summary-val" style={{ color: '#b45309' }}>₹{totalRevenue.toFixed(2)}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Total Units Booked</span>
            <span className="summary-val">{totalUnits}</span>
          </div>
        </div>

        {/* Search */}
        <div className="product-filter-bar" style={{ marginBottom: '20px' }}>
          <div className="product-search-wrapper" style={{ width: '100%' }}>
            <input
              type="text"
              placeholder="Search by store name, city, or order number..."
              value={orderSearchTerm}
              onChange={(e) => setOrderSearchTerm(e.target.value)}
              className="search-input"
              style={{ maxWidth: '100%' }}
            />
          </div>
        </div>

        {/* Store Orders List - Showing Store Names */}
        <div className="store-orders-grid">
          {filteredOrders.length > 0 ? filteredOrders.map(ord => (
            <div 
              key={ord.id} 
              className="store-order-card-row"
              onClick={() => setSelectedBillOrder(ord)}
            >
              <div className="store-order-main-info">
                <div className="store-order-name">
                  <span>🏪</span>
                  <span>{ord.shop?.name || 'Unnamed Store'}</span>
                  <span className="store-order-city-pill">{ord.shop?.city?.name || ord.shop?.city || 'City'}</span>
                </div>
                <div className="store-order-subtext">
                  <span><strong>Owner:</strong> {ord.shop?.owner || 'N/A'}</span>
                  <span>•</span>
                  <span><strong>Mobile:</strong> {ord.shop?.contact || 'N/A'}</span>
                  <span>•</span>
                  <span><strong>Date:</strong> {ord.orderDate}</span>
                  <span>•</span>
                  <span><strong>Order No:</strong> {ord.orderNumber || ('ORD-' + ord.id)}</span>
                </div>
              </div>
              <div className="store-order-side-info">
                <div className="store-order-amount-box">
                  <div className="store-order-amount-label">{ord.totalQuantity} items {ord.totalFree > 0 ? `(+${ord.totalFree} Free)` : ''}</div>
                  <div className="store-order-amount-val">₹{Number(ord.grandTotal || 0).toFixed(2)}</div>
                </div>
                <div className="store-order-actions-col">
                  <button 
                    type="button" 
                    className="store-order-bill-btn"
                    onClick={(e) => { e.stopPropagation(); setSelectedBillOrder(ord); }}
                  >
                    🖨️ View & Print Bill
                  </button>
                  <button 
                    type="button" 
                    className="store-order-delete-btn"
                    onClick={(e) => { e.stopPropagation(); handleDeleteOrder(ord.id, ord.shop?.name || ord.orderNumber); }}
                  >
                    🗑️ Delete Order
                  </button>
                </div>
              </div>
            </div>
          )) : (
            <div className="placeholder-box" style={{ width: '100%', padding: '40px' }}>
              <p>No store orders found.</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'orders':
        return renderOrdersTab();

      case 'inventory':
        return renderInventoryTab();

      case 'clients':
        return renderClientsTab();

      case 'dashboard':
      default: {
        const totalSalesToday = orders.reduce((acc, o) => acc + (o.grandTotal || 0), 0);

        return (
          <div className="fade-in">
            <div className="stats-grid">
              <div className="stat-card">
                <h3>Total Orders</h3>
                <p className="stat-value">{orders.length}</p>
                <span className="stat-change text-neutral">{orders.length > 0 ? `${orders.length} orders recorded` : 'No orders yet'}</span>
              </div>
              <div className="stat-card">
                <h3>Total Sales Volume</h3>
                <p className="stat-value">₹{totalSalesToday.toFixed(2)}</p>
                <span className="stat-change text-neutral">Total revenue booked</span>
              </div>
              <div className="stat-card">
                <h3>Total Products</h3>
                <p className="stat-value">{products.length}</p>
                <span className="stat-change text-neutral">Active in catalog</span>
              </div>
              <div className="stat-card">
                <h3>Total Cities Active</h3>
                <p className="stat-value">{cities.length}</p>
                <span className="stat-change text-neutral">With {shops.length} registered shops</span>
              </div>
            </div>

            <div className="content-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ margin: 0 }}>Recent Store Orders</h2>
                <button 
                  className="submit-btn" 
                  style={{ margin: 0, padding: '8px 16px', fontSize: '13px' }}
                  onClick={() => { setActiveTab('orders'); setSelectedBillOrder(null); }}
                >
                  View All Orders →
                </button>
              </div>

              <div className="store-orders-grid">
                {orders.length > 0 ? (
                  orders.slice(0, 5).map(ord => (
                    <div 
                      key={ord.id} 
                      className="store-order-card-row"
                      onClick={() => { setActiveTab('orders'); setSelectedBillOrder(ord); }}
                    >
                      <div className="store-order-main-info">
                        <div className="store-order-name">
                          <span>🏪</span>
                          <span>{ord.shop?.name || 'Unnamed Store'}</span>
                          <span className="store-order-city-pill">{ord.shop?.city?.name || ord.shop?.city || 'City'}</span>
                        </div>
                        <div className="store-order-subtext">
                          <span><strong>Owner:</strong> {ord.shop?.owner || 'N/A'}</span>
                          <span>•</span>
                          <span><strong>Mobile:</strong> {ord.shop?.contact || 'N/A'}</span>
                          <span>•</span>
                          <span><strong>Date:</strong> {ord.orderDate}</span>
                        </div>
                      </div>
                      <div className="store-order-side-info">
                        <div className="store-order-amount-box">
                          <div className="store-order-amount-label">{ord.totalQuantity} items</div>
                          <div className="store-order-amount-val">₹{Number(ord.grandTotal || 0).toFixed(2)}</div>
                        </div>
                        <div className="store-order-actions-col">
                          <button 
                            type="button" 
                            className="store-order-bill-btn"
                            onClick={(e) => { e.stopPropagation(); setActiveTab('orders'); setSelectedBillOrder(ord); }}
                          >
                            🖨️ Bill
                          </button>
                          <button 
                            type="button" 
                            className="store-order-delete-btn"
                            onClick={(e) => { e.stopPropagation(); handleDeleteOrder(ord.id, ord.shop?.name || ord.orderNumber); }}
                          >
                            🗑️ Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="placeholder-box" style={{ width: '100%' }}>
                    <p>No store orders recorded yet.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="dashboard-container admin-theme">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>Shiva Shanmuga Trader</h2>
        </div>
        <nav className="sidebar-nav">
          <button
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => { setActiveTab('dashboard'); setSelectedCityView(null); setSelectedBillOrder(null); }}
          >
            Dashboard
          </button>
          <button 
            className={`nav-item ${activeTab === 'orders' ? 'active' : ''}`}
            onClick={() => { setActiveTab('orders'); setSelectedCityView(null); setSelectedBillOrder(null); }}
          >
            All Orders {orders.length > 0 && <span style={{ background: 'var(--primary)', color: 'white', padding: '2px 8px', borderRadius: '10px', fontSize: '11px', marginLeft: '6px' }}>{orders.length}</span>}
          </button>
          <button
            className={`nav-item ${activeTab === 'inventory' ? 'active' : ''}`}
            onClick={() => { setActiveTab('inventory'); setSelectedCityView(null); }}
          >
            Inventory & Products
          </button>
          <button
            className={`nav-item ${activeTab === 'clients' ? 'active' : ''}`}
            onClick={() => setActiveTab('clients')}
          >
            Cities & Shops
          </button>
        </nav>
        <div className="sidebar-footer">
          <button className="logout-btn" onClick={onLogout}>Logout</button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <h1>Central Dashboard</h1>
          <div className="user-profile">
            <div className="avatar">SST</div>
            <span>Shiva Shanmuga Trader</span>
          </div>
        </header>

        <div className="dashboard-content">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}
