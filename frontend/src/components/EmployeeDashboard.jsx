import { useState, useEffect, useRef } from 'react';
import './Dashboard.css';

export default function EmployeeDashboard({ onLogout }) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [cities, setCities] = useState([]);
  const [shops, setShops] = useState([]);
  const [products, setProducts] = useState([]);

  const [selectedCity, setSelectedCity] = useState(null);
  const [citySearchTerm, setCitySearchTerm] = useState('');
  const [shopSearchTerm, setShopSearchTerm] = useState('');
  
  // Order State
  const [activeShopForOrder, setActiveShopForOrder] = useState(null);
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [orderItems, setOrderItems] = useState([]);
  
  // Input boxes state below search box
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [entryQty, setEntryQty] = useState('1');
  const [entryFree, setEntryFree] = useState('0');
  const [entryRate, setEntryRate] = useState('');
  const [editingItemId, setEditingItemId] = useState(null);
  
  // Order submission history & notification
  const [orderHistory, setOrderHistory] = useState([]);
  const [orderSuccessMessage, setOrderSuccessMessage] = useState(null);

  const searchInputRef = useRef(null);
  const qtyInputRef = useRef(null);

  // Fetch cities, shops, and products from backend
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
          city: s.city ? s.city.name : '',
          owner: s.owner || s.address || 'N/A',
          contact: s.contact || 'N/A'
        })));
      })
      .catch(err => console.error("Error fetching shops:", err));

    fetch('http://localhost:8080/api/products')
      .then(res => res.json())
      .then(data => setProducts(data))
      .catch(err => console.error("Error fetching products:", err));

    fetch('http://localhost:8080/api/orders')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setOrderHistory(data.map(ord => ({
            id: ord.orderNumber || ('ORD-' + ord.id),
            shop: ord.shop || { name: 'Unknown Shop', city: '' },
            date: ord.orderDate || new Date().toLocaleDateString(),
            time: ord.createdAt ? new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
            items: ord.items ? ord.items.map(it => ({
              id: it.id,
              name: it.productName || (it.product ? it.product.name : 'Product'),
              qty: it.quantity,
              free: it.free,
              netRate: it.netRate,
              rate: it.rate,
              taxGst: it.taxGst,
              amount: it.amount
            })) : [],
            totalQty: ord.totalQuantity,
            totalFree: ord.totalFree,
            grandTotal: ord.grandTotal,
            status: ord.status
          })));
        }
      })
      .catch(err => console.error("Error fetching orders:", err));
  }, []);

  // When a product is selected from search dropdown
  const handleSelectProduct = (product) => {
    setSelectedProduct(product);
    const existing = orderItems.find(item => item.id === product.id);
    if (existing) {
      setEntryQty(existing.qty.toString());
      setEntryFree((existing.free ?? 0).toString());
      setEntryRate(existing.netRate != null ? existing.netRate.toString() : (existing.rate ?? 0).toString());
      setEditingItemId(existing.id);
    } else {
      setEntryQty('1');
      setEntryFree('0');
      const initialRate = product.netRate != null ? product.netRate : (product.rate != null ? product.rate : 0);
      setEntryRate(Number(initialRate).toFixed(2));
      setEditingItemId(null);
    }
    setProductSearchTerm('');
    setTimeout(() => {
      qtyInputRef.current?.focus();
      qtyInputRef.current?.select();
    }, 50);
  };

  // When Edit button is clicked on an item in the Order Detail table
  const handleEditRow = (item) => {
    setSelectedProduct(item);
    setEntryQty(item.qty.toString());
    setEntryFree((item.free ?? 0).toString());
    setEntryRate(item.netRate != null ? Number(item.netRate).toFixed(2) : (item.rate != null ? Number(item.rate).toFixed(2) : '0'));
    setEditingItemId(item.id);
    setTimeout(() => {
      qtyInputRef.current?.focus();
      qtyInputRef.current?.select();
    }, 50);
  };

  // Add or update item in order from the input boxes below search
  const handleAddOrUpdateItem = (e) => {
    if (e) e.preventDefault();
    if (!selectedProduct) return;

    const qty = Math.max(1, parseInt(entryQty, 10) || 1);
    const free = Math.max(0, parseInt(entryFree, 10) || 0);
    const netRate = parseFloat(entryRate) || 0;
    const gst = parseFloat(selectedProduct.taxGst || selectedProduct.gst || 0);
    const divisor = 1.0 + (gst / 100.0);
    const baseRate = divisor > 0 ? Math.round((netRate / divisor) * 100) / 100 : netRate;
    const taxAmount = Math.round((netRate - baseRate) * 100) / 100;

    const itemToAdd = {
      ...selectedProduct,
      qty,
      free,
      netRate,
      rate: baseRate,
      taxGst: gst,
      taxAmount
    };

    const existingIndex = orderItems.findIndex(i => i.id === selectedProduct.id);
    if (existingIndex > -1) {
      const updated = [...orderItems];
      updated[existingIndex] = itemToAdd;
      setOrderItems(updated);
    } else {
      setOrderItems([...orderItems, itemToAdd]);
    }

    // Reset entry inputs
    setSelectedProduct(null);
    setEntryQty('1');
    setEntryFree('0');
    setEntryRate('');
    setEditingItemId(null);
    setProductSearchTerm('');

    // Re-focus search for continuous, fast order booking
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 50);
  };

  const handleCancelSelection = () => {
    setSelectedProduct(null);
    setEntryQty('1');
    setEntryFree('0');
    setEntryRate('');
    setEditingItemId(null);
  };

  const removeOrderItem = (id) => {
    setOrderItems(orderItems.filter(item => item.id !== id));
    if (editingItemId === id || selectedProduct?.id === id) {
      handleCancelSelection();
    }
  };

  const handleSubmitOrder = () => {
    if (orderItems.length === 0 || !activeShopForOrder) return;
    const grandTotal = orderItems.reduce((acc, item) => acc + (item.qty * (item.netRate || item.rate || 0)), 0);

    const payload = {
      shopId: activeShopForOrder.id,
      salesRepName: "Sales Rep",
      notes: "Wholesale mobile order booked",
      items: orderItems.map(item => ({
        productId: item.id,
        quantity: item.qty,
        free: item.free || 0,
        netRate: Number(item.netRate || item.rate || 0)
      }))
    };

    fetch('http://localhost:8080/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => {
        if (!res.ok) throw new Error("Server error " + res.status);
        return res.json();
      })
      .then(savedOrder => {
        const mappedOrder = {
          id: savedOrder.orderNumber || ('ORD-' + savedOrder.id),
          shop: savedOrder.shop || activeShopForOrder,
          date: savedOrder.orderDate || new Date().toLocaleDateString(),
          time: savedOrder.createdAt ? new Date(savedOrder.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
          items: savedOrder.items ? savedOrder.items.map(it => ({
            id: it.id,
            name: it.productName || (it.product ? it.product.name : 'Product'),
            qty: it.quantity,
            free: it.free,
            netRate: it.netRate,
            rate: it.rate,
            taxGst: it.taxGst,
            amount: it.amount
          })) : [...orderItems],
          totalQty: savedOrder.totalQuantity,
          totalFree: savedOrder.totalFree,
          grandTotal: savedOrder.grandTotal,
          status: savedOrder.status
        };

        setOrderHistory(prev => [mappedOrder, ...prev]);
        setOrderSuccessMessage(`Order #${mappedOrder.id} for "${activeShopForOrder.name}" saved to database successfully! Grand Total: ₹${savedOrder.grandTotal.toFixed(2)}`);
        setOrderItems([]);
        handleCancelSelection();
      })
      .catch(err => {
        console.error("Order submit error:", err);
        // Fallback to local save if network fails
        const localOrder = {
          id: 'ORD-' + Math.floor(100000 + Math.random() * 900000),
          shop: activeShopForOrder,
          date: new Date().toLocaleDateString(),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          items: [...orderItems],
          totalQty: orderItems.reduce((acc, item) => acc + item.qty, 0),
          totalFree: orderItems.reduce((acc, item) => acc + (item.free || 0), 0),
          grandTotal
        };
        setOrderHistory(prev => [localOrder, ...prev]);
        setOrderSuccessMessage(`Order #${localOrder.id} saved locally. (Backend warning: ${err.message})`);
        setOrderItems([]);
        handleCancelSelection();
      });
  };

  // Live tax calculations for rate box preview
  const currentNetRate = parseFloat(entryRate) || 0;
  const currentGst = parseFloat(selectedProduct?.taxGst || selectedProduct?.gst || 0);
  const currentDivisor = 1.0 + (currentGst / 100.0);
  const currentBaseRate = currentDivisor > 0 ? Math.round((currentNetRate / currentDivisor) * 100) / 100 : currentNetRate;
  const currentTaxAmount = Math.round((currentNetRate - currentBaseRate) * 100) / 100;

  const renderNewOrderFlow = () => {
    if (activeShopForOrder) {
      const filteredProducts = productSearchTerm 
        ? products.filter(p => 
            p.name.toLowerCase().includes(productSearchTerm.toLowerCase()) || 
            (p.hsnCode && p.hsnCode.includes(productSearchTerm))
          )
        : [];

      const grandTotal = orderItems.reduce((acc, item) => acc + (item.qty * (item.netRate || item.rate || 0)), 0);
      const totalQtyCount = orderItems.reduce((acc, item) => acc + item.qty, 0);
      const totalFreeCount = orderItems.reduce((acc, item) => acc + (item.free || 0), 0);

      return (
        <div className="content-section fade-in">
          {/* Header */}
          <div className="section-header" style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <button 
                className="back-btn" 
                onClick={() => { 
                  setActiveShopForOrder(null); 
                  setOrderItems([]); 
                  handleCancelSelection(); 
                  setProductSearchTerm(''); 
                  setOrderSuccessMessage(null);
                }}
              >
                ← Back to Shops
              </button>
              <h2>Order Form</h2>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{activeShopForOrder.name}</div>
              <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                {activeShopForOrder.city} • {new Date().toLocaleDateString()}
              </div>
            </div>
          </div>

          {/* Success Banner */}
          {orderSuccessMessage && (
            <div style={{ 
              background: 'rgba(16, 185, 129, 0.15)', 
              border: '1px solid rgba(16, 185, 129, 0.4)', 
              color: '#34d399', 
              padding: '14px 20px', 
              borderRadius: '12px', 
              marginBottom: '20px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <span>✓ {orderSuccessMessage}</span>
              <button 
                onClick={() => setOrderSuccessMessage(null)}
                style={{ background: 'none', border: 'none', color: '#34d399', cursor: 'pointer', fontSize: '16px' }}
              >
                ✕
              </button>
            </div>
          )}

          {/* ORDER ENTRY PANEL: Search Box & Input Boxes Below */}
          <div className="order-entry-panel">
            {/* Search Box */}
            <div className="order-search-box-wrap">
              <span className="order-search-icon-left">🔍</span>
              <input 
                ref={searchInputRef}
                type="text" 
                placeholder="Search products by name or HSN code to add..." 
                value={productSearchTerm}
                onChange={(e) => setProductSearchTerm(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filteredProducts.length > 0) {
                    e.preventDefault();
                    handleSelectProduct(filteredProducts[0]);
                  }
                }}
                className="order-search-input-field"
              />
              {productSearchTerm && (
                <button 
                  type="button" 
                  className="order-search-clear-btn" 
                  onClick={() => setProductSearchTerm('')}
                  title="Clear search"
                >
                  ✕
                </button>
              )}

              {/* Search Dropdown */}
              {filteredProducts.length > 0 && (
                <div className="order-search-dropdown-menu">
                  {filteredProducts.map(prod => (
                    <div 
                      key={prod.id} 
                      onClick={() => handleSelectProduct(prod)} 
                      className="order-search-item"
                    >
                      <div className="order-search-item-top">
                        <span className="order-search-item-name">{prod.name}</span>
                        <span className="order-search-item-rate">₹{Number(prod.netRate).toFixed(2)}</span>
                      </div>
                      <div className="order-search-item-bottom">
                        <span>HSN: {prod.hsnCode || '—'}</span>
                        <span>•</span>
                        <span>GST: {prod.taxGst}%</span>
                        <span>•</span>
                        <span>Base Rate: ₹{Number(prod.rate).toFixed(2)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Selected Product Card / Helper prompt */}
            {selectedProduct ? (
              <div className="selected-prod-card">
                <div className="selected-prod-info">
                  <span className="selected-prod-tag">{editingItemId ? 'Editing' : 'Selected'}</span>
                  <span className="selected-prod-title">{selectedProduct.name}</span>
                  <span className="selected-prod-meta">HSN: {selectedProduct.hsnCode || '—'}</span>
                  <span className="selected-prod-meta">GST: {selectedProduct.taxGst}%</span>
                  <span className="selected-prod-meta" style={{ color: '#b45309', fontWeight: '600' }}>Catalog Net Rate: ₹{Number(selectedProduct.netRate).toFixed(2)}</span>
                </div>
                <button 
                  type="button" 
                  className="selected-prod-clear-btn" 
                  onClick={handleCancelSelection}
                  title="Cancel selection"
                >
                  ✕ Deselect
                </button>
              </div>
            ) : (
              <div className="empty-selection-hint">
                <span>💡 Search and click any product above to enter quantity, free, and rate</span>
              </div>
            )}

            {/* INPUT BOXES ROW BELOW SEARCH BOX: Quantity box, Free box (right to qty), Rate box (right to free) */}
            <form onSubmit={handleAddOrUpdateItem} className="order-input-row">
              {/* 1. Quantity box */}
              <div className="order-box-group">
                <label className="order-box-label" htmlFor="entry-qty">
                  <span>Quantity <span className="required-star">*</span></span>
                </label>
                <input 
                  id="entry-qty"
                  ref={qtyInputRef}
                  type="number" 
                  min="1" 
                  value={entryQty} 
                  onChange={(e) => setEntryQty(e.target.value)}
                  disabled={!selectedProduct}
                  placeholder="Qty" 
                  className="order-box-input"
                  required
                />
              </div>

              {/* 2. Free box (right to quantity) */}
              <div className="order-box-group">
                <label className="order-box-label" htmlFor="entry-free">
                  <span>Free</span>
                </label>
                <input 
                  id="entry-free"
                  type="number" 
                  min="0" 
                  value={entryFree} 
                  onChange={(e) => setEntryFree(e.target.value)}
                  disabled={!selectedProduct}
                  placeholder="0" 
                  className="order-box-input"
                />
              </div>

              {/* 3. Rate box (right to free to update rate while taking order) */}
              <div className="order-box-group">
                <label className="order-box-label" htmlFor="entry-rate">
                  <span>Rate (₹) <span className="required-star">*</span></span>
                  {selectedProduct && (
                    <span className="rate-tax-badge">GST {currentGst}%</span>
                  )}
                </label>
                <div className="order-rate-input-wrap">
                  <span className="order-rate-prefix">₹</span>
                  <input 
                    id="entry-rate"
                    type="number" 
                    step="0.01" 
                    min="0" 
                    value={entryRate} 
                    onChange={(e) => setEntryRate(e.target.value)}
                    disabled={!selectedProduct}
                    placeholder="0.00" 
                    className="order-box-input order-rate-input"
                    required
                  />
                </div>
                {selectedProduct && entryRate && (
                  <div className="order-rate-breakdown-hint">
                    <span>Base: ₹{currentBaseRate.toFixed(2)}</span>
                    <span>•</span>
                    <span>Tax: ₹{currentTaxAmount.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Action buttons right to rate box */}
              <div className="order-input-actions">
                <button 
                  type="submit" 
                  className="btn-add-order-item" 
                  disabled={!selectedProduct}
                >
                  {editingItemId ? '✓ Update Item' : '+ Add Item'}
                </button>
                {selectedProduct && (
                  <button 
                    type="button" 
                    className="btn-cancel-edit-item" 
                    onClick={handleCancelSelection}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* ORDER DETAILS TABLE (Clean Display - No Inputs Inside Table) */}
          <div className="data-table-container" style={{ marginBottom: '24px' }}>
            <div className="order-detail-header-bar">
              <h3>Order Details</h3>
              <span className="order-detail-items-count">
                {orderItems.length} {orderItems.length === 1 ? 'Product' : 'Products'} added
              </span>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>#</th>
                  <th>Product Name</th>
                  <th>HSN Code</th>
                  <th style={{ textAlign: 'center', width: '90px' }}>Quantity</th>
                  <th style={{ textAlign: 'center', width: '80px' }}>Free</th>
                  <th style={{ textAlign: 'right' }}>Rate / Net (₹)</th>
                  <th style={{ textAlign: 'center' }}>Tax (GST %)</th>
                  <th style={{ textAlign: 'right' }}>Rate (Before Tax)</th>
                  <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                  <th style={{ textAlign: 'center', width: '130px' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {orderItems.length > 0 ? orderItems.map((item, index) => (
                  <tr key={item.id} className={editingItemId === item.id ? 'row-is-editing' : ''}>
                    <td style={{ color: 'var(--text-muted)' }}>{index + 1}</td>
                    <td><strong>{item.name}</strong></td>
                    <td><span className="hsn-badge">{item.hsnCode || '—'}</span></td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="qty-pill-badge">{item.qty}</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {item.free > 0 ? (
                        <span className="free-pill-badge">+{item.free}</span>
                      ) : (
                        <span className="zero-free-text">0</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right', color: '#b45309', fontWeight: '700' }}>
                      ₹{Number(item.netRate || item.rate || 0).toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="gst-tag">{item.taxGst || item.gst || 0}%</span>
                    </td>
                    <td style={{ textAlign: 'right', color: '#059669', fontWeight: '600' }}>
                      ₹{Number(item.rate || 0).toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'right', fontWeight: 'bold', color: 'var(--primary)', fontSize: '15px' }}>
                      ₹{(item.qty * (item.netRate || item.rate || 0)).toFixed(2)}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <div className="table-actions-cell">
                        <button 
                          type="button"
                          className="edit-action-btn" 
                          onClick={() => handleEditRow(item)}
                          title="Edit quantity, free, or rate in input boxes"
                        >
                          Edit
                        </button>
                        <button 
                          type="button"
                          className="delete-action-btn" 
                          onClick={() => removeOrderItem(item.id)}
                          title="Remove item from order"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="10" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                      No products added yet. Search above and enter Quantity, Free, and Rate to add items to this order.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          {/* Order Summary & Submit Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '24px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 15px rgba(180, 83, 9, 0.05)', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '14px', color: 'var(--text-muted)' }}>
                Total Items: <strong style={{ color: 'var(--text-main)' }}>{totalQtyCount}</strong>
                {totalFreeCount > 0 && <span> (+ <strong style={{ color: '#059669' }}>{totalFreeCount}</strong> Free)</span>}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Grand Total</div>
                <div style={{ fontSize: '28px', fontWeight: 'bold', color: 'var(--text-main)' }}>₹{grandTotal.toFixed(2)}</div>
              </div>
              <button 
                type="button"
                className="submit-btn" 
                style={{ margin: 0, padding: '14px 32px', fontSize: '16px' }} 
                disabled={orderItems.length === 0}
                onClick={handleSubmitOrder}
              >
                Submit Order
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (selectedCity) {
      const cityShops = shops
        .filter(s => s.city === selectedCity)
        .filter(s => s.name.toLowerCase().includes(shopSearchTerm.toLowerCase()));
      
      return (
        <div className="content-section fade-in">
          <div className="section-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <button className="back-btn" onClick={() => { setSelectedCity(null); setShopSearchTerm(''); }}>
                ← Back to Cities
              </button>
              <h2>Select a Shop in {selectedCity}</h2>
            </div>
          </div>

          <div className="city-search-container" style={{ marginBottom: '24px' }}>
            <input 
              type="text" 
              placeholder="Search shops..." 
              value={shopSearchTerm}
              onChange={(e) => setShopSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>

          <div className="cities-flex-list">
            {cityShops.length > 0 ? cityShops.map((shop, index) => (
              <div key={shop.id} className="city-list-item" style={{ cursor: 'default' }}>
                <span className="city-index">{index + 1}.</span>
                <div style={{ flex: 1 }}>
                  <div className="city-name" style={{ marginBottom: '4px' }}>{shop.name}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{shop.owner} • {shop.contact}</div>
                </div>
                <button className="submit-btn" style={{ margin: 0, padding: '8px 16px', fontSize: '13px' }} onClick={() => setActiveShopForOrder(shop)}>
                  Start Order
                </button>
              </div>
            )) : (
              <div className="placeholder-box" style={{ width: '100%' }}>
                <p>No shops found matching your search.</p>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="content-section fade-in">
        <div className="section-header">
          <h2>Select a City for New Order</h2>
        </div>
        
        <div className="city-search-container" style={{ marginBottom: '24px' }}>
          <input 
            type="text" 
            placeholder="Search cities..." 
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
                <div key={city} className="city-list-item" onClick={() => setSelectedCity(city)}>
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

  const renderContent = () => {
    switch(activeTab) {
      case 'newOrder':
        return renderNewOrderFlow();
      
      case 'history':
        return (
          <div className="content-section fade-in">
            <div className="section-header">
              <h2>Your Order History</h2>
              <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                {orderHistory.length} {orderHistory.length === 1 ? 'order' : 'orders'} placed today
              </span>
            </div>
            {orderHistory.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {orderHistory.map(ord => (
                  <div key={ord.id} style={{ 
                    background: 'var(--bg-card)', 
                    border: '1px solid var(--border-color)', 
                    borderRadius: '12px', 
                    padding: '20px' 
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                      <div>
                        <div style={{ fontSize: '17px', fontWeight: 'bold' }}>{ord.shop.name}</div>
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                          {ord.shop.city} • Order ID: <span style={{ color: 'var(--primary)' }}>{ord.id}</span> • {ord.date} {ord.time}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#b45309' }}>
                          ₹{ord.grandTotal.toFixed(2)}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {ord.totalQty} items {ord.totalFree > 0 ? `(+ ${ord.totalFree} free)` : ''}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', borderTop: '1px solid rgba(217,119,6,0.14)', paddingTop: '12px' }}>
                      {ord.items.map(it => (
                        <span key={it.id} style={{ 
                          background: '#fbf5ee', 
                          border: '1px solid var(--border-color)', 
                          padding: '4px 10px', 
                          borderRadius: '6px', 
                          fontSize: '12px',
                          color: '#292524'
                        }}>
                          {it.name} × <strong style={{ color: '#b45309' }}>{it.qty}</strong> {it.free > 0 ? `(+${it.free})` : ''} @ ₹{Number(it.netRate).toFixed(2)}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="placeholder-box">
                <p>No orders recorded yet today. Click "Take New Order" to start.</p>
              </div>
            )}
          </div>
        );

      case 'dashboard':
      default: {
        const totalSalesToday = orderHistory.reduce((sum, o) => sum + o.grandTotal, 0);
        const uniqueShopsVisited = new Set(orderHistory.map(o => o.shop.id)).size;

        return (
          <div className="fade-in">
            <div className="stats-grid">
              <div className="stat-card">
                <h3>Orders Taken Today</h3>
                <p className="stat-value">{orderHistory.length}</p>
                <span className="stat-change text-neutral">
                  {orderHistory.length > 0 ? `${orderHistory.length} completed` : 'No orders yet'}
                </span>
              </div>
              <div className="stat-card">
                <h3>Sales Volume Today</h3>
                <p className="stat-value">₹{totalSalesToday.toFixed(2)}</p>
                <span className="stat-change text-neutral">
                  {totalSalesToday > 0 ? 'Today\'s total bookings' : 'No sales yet'}
                </span>
              </div>
              <div className="stat-card">
                <h3>Shops Visited</h3>
                <p className="stat-value">{uniqueShopsVisited}</p>
                <span className="stat-change text-neutral">
                  {uniqueShopsVisited > 0 ? `${uniqueShopsVisited} shop${uniqueShopsVisited !== 1 ? 's' : ''} visited` : 'Route not started'}
                </span>
              </div>
            </div>

            <div className="content-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 style={{ margin: 0 }}>Recent Orders</h2>
                <button 
                  className="submit-btn" 
                  style={{ margin: 0, padding: '8px 16px', fontSize: '14px' }}
                  onClick={() => { setActiveTab('newOrder'); setSelectedCity(null); }}
                >
                  + New Order
                </button>
              </div>
              
              <div className="order-list">
                {orderHistory.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {orderHistory.slice(0, 5).map(ord => (
                      <div key={ord.id} style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center', 
                        background: '#ffffff', 
                        border: '1px solid var(--border-color)', 
                        borderRadius: '10px', 
                        padding: '14px 18px',
                        boxShadow: '0 2px 8px rgba(180, 83, 9, 0.04)' 
                      }}>
                        <div>
                          <strong style={{ fontSize: '15px' }}>{ord.shop.name}</strong>
                          <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                            {ord.shop.city} • {ord.totalQty} items • {ord.time}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontWeight: 'bold', color: '#b45309', fontSize: '16px' }}>
                            ₹{ord.grandTotal.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="placeholder-box" style={{ width: '100%' }}>
                    <p>No recent orders found. Click "+ New Order" to book your first order.</p>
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
    <div className="dashboard-container employee-theme">
      <aside className="sidebar">
        <div className="sidebar-header">
          <h2>Sales Rep Portal</h2>
        </div>
        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            Dashboard
          </button>
          <button 
            className={`nav-item ${activeTab === 'newOrder' ? 'active' : ''}`}
            onClick={() => { setActiveTab('newOrder'); setSelectedCity(null); setActiveShopForOrder(null); }}
          >
            Take New Order
          </button>
          <button 
            className={`nav-item ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            Order History
          </button>
        </nav>
        <div className="sidebar-footer">
          <button className="logout-btn" onClick={onLogout}>Logout</button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <h1>Field Sales Dashboard</h1>
          <div className="user-profile">
            <div className="avatar employee-avatar">SR</div>
            <span>Sales Rep</span>
          </div>
        </header>

        <div className="dashboard-content">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}
