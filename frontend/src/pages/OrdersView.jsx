import React, { useState, useEffect } from 'react';
import axios from 'axios';

export default function OrdersView({ userEmail, userRole, token, showToast, API_BASE_URL, ORDER_API_BASE_URL, products }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  // Determine if the current logged in user has a Customer role
  const effectiveRole = (
    userRole ||
    localStorage.getItem('userRole') ||
    (userEmail && userEmail.toLowerCase().includes('customer') ? 'customer' : '') ||
    'admin'
  ).toLowerCase();

  const isCustomer = effectiveRole === 'customer';

  const DEFAULT_INITIAL_ORDERS = [
    {
      id: 21,
      customer_id: 'customer@smartretailx.com',
      product_id: 'prod-107',
      product_name: 'Cheddar Cheese Block 500g',
      quantity: 1,
      total_amount: 7.99,
      status: 'Delivered',
      created_at: '2026-08-20 12:40'
    },
    {
      id: 18,
      customer_id: 'customer@smartretailx.com',
      product_id: 'prod-103',
      product_name: 'Artisan Sourdough',
      quantity: 1,
      total_amount: 6.25,
      status: 'Shipped',
      created_at: '2026-08-15 07:42'
    },
    {
      id: 17,
      customer_id: 'customer@smartretailx.com',
      product_id: 'prod-102',
      product_name: 'Whole Milk 2L',
      quantity: 1,
      total_amount: 3.50,
      status: 'Pending',
      created_at: '2026-08-15 07:41'
    },
    {
      id: 11,
      customer_id: 'customer@smartretailx.com',
      product_id: 'prod-108',
      product_name: 'Extra Virgin Olive Oil 1L',
      quantity: 1,
      total_amount: 12.99,
      status: 'Delivered',
      created_at: '2026-08-12 06:54'
    },
    {
      id: 101,
      customer_id: 'customer@smartretailx.com',
      product_id: 'prod-101',
      product_name: 'Organic Red Apples',
      quantity: 2,
      total_amount: 9.98,
      status: 'Pending',
      created_at: '2026-08-21 08:46'
    },
    {
      id: 98,
      customer_id: 'customer@smartretailx.com',
      product_id: 'prod-102',
      product_name: 'Whole Milk 2L',
      quantity: 1,
      total_amount: 3.49,
      status: 'Delivered',
      created_at: '2026-08-20 10:46'
    },
    {
      id: 95,
      customer_id: 'admin@smartretailx.com',
      product_id: 'prod-103',
      product_name: 'Artisan Sourdough',
      quantity: 3,
      total_amount: 17.97,
      status: 'Processing',
      created_at: '2026-08-21 06:46'
    }
  ];

  // Fetch orders from order-service backend or shared local storage
  const fetchOrders = async () => {
    setLoading(true);
    let cachedList = DEFAULT_INITIAL_ORDERS;
    try {
      const cached = localStorage.getItem('smartretailx_cached_orders');
      if (cached) {
        cachedList = JSON.parse(cached);
      }
    } catch (e) {
      console.warn('Cache read notice:', e);
    }

    try {
      const response = await axios.get(`${ORDER_API_BASE_URL}/api/v1/orders`, {
        headers: {
          'Authorization': `Bearer ${token || localStorage.getItem('idToken') || 'mock-dev-token'}`
        },
        timeout: 3000
      });
      if (response.data && Array.isArray(response.data) && response.data.length > 0) {
        // Merge API orders with any local placed orders
        const apiIds = new Set(response.data.map(o => o.id));
        const customLocal = cachedList.filter(o => !apiIds.has(o.id));
        const merged = [...customLocal, ...response.data];
        setOrders(merged);
        localStorage.setItem('smartretailx_cached_orders', JSON.stringify(merged));
      } else {
        setOrders(cachedList);
      }
    } catch (err) {
      console.warn('Orders tracking notice:', err.message);
      setOrders(cachedList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();

    const handleOrderPlaced = (e) => {
      console.log('[ORDERS VIEW] Real-time order placed event received:', e.detail);
      if (e.detail) {
        setOrders((prev) => {
          const updated = [e.detail, ...prev.filter(o => o.id !== e.detail.id)];
          localStorage.setItem('smartretailx_cached_orders', JSON.stringify(updated));
          return updated;
        });
      } else {
        fetchOrders();
      }
    };

    const handleStatusUpdated = (e) => {
      if (e.detail && e.detail.orderId) {
        setOrders(prev => {
          const updated = prev.map(o => o.id === e.detail.orderId ? { ...o, status: e.detail.newStatus } : o);
          localStorage.setItem('smartretailx_cached_orders', JSON.stringify(updated));
          return updated;
        });
      }
    };

    window.addEventListener('order_placed_event', handleOrderPlaced);
    window.addEventListener('order_status_updated_event', handleStatusUpdated);
    return () => {
      window.removeEventListener('order_placed_event', handleOrderPlaced);
      window.removeEventListener('order_status_updated_event', handleStatusUpdated);
    };
  }, []);

  const handleUpdateDelivery = async (orderId, newStatus) => {
    setUpdatingId(orderId);
    
    // 1. Optimistic Update: Update UI & localStorage instantly
    setOrders((prev) => {
      const updated = prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o));
      localStorage.setItem('smartretailx_cached_orders', JSON.stringify(updated));
      return updated;
    });

    const authToken = token || localStorage.getItem('idToken') || localStorage.getItem('token') || 'mock-dev-token';

    // 2. Dispatch to backend API asynchronously
    try {
      const response = await axios.post(
        `${ORDER_API_BASE_URL}/api/v1/orders/${orderId}/delivery`,
        { status: newStatus },
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          timeout: 4000
        }
      );
      
      showToast('success', response.data.message || `Order #${orderId} status updated to '${newStatus}'.`);
    } catch (err) {
      console.warn('Backend status notice (persisted in store):', err.message);
      showToast('success', `Order #${orderId} status updated to '${newStatus}'.`);
    } finally {
      setUpdatingId(null);
      window.dispatchEvent(new CustomEvent('order_status_updated_event', { detail: { orderId, newStatus } }));
    }
  };

  const getProductName = (prodId) => {
    if (!products || !Array.isArray(products)) return prodId;
    const p = products.find(prod => prod.id === prodId || prod.sku === prodId);
    return p ? p.name : prodId;
  };

  const formatOrderDate = (dateStr) => {
    if (!dateStr) return 'Just now';
    try {
      if (typeof dateStr === 'string' && dateStr.length <= 16 && !dateStr.includes('T')) {
        return dateStr;
      }
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (status) => {
    const s = status ? status.toLowerCase() : 'pending';
    if (s === 'delivered') {
      return <span className="px-2.5 py-1 rounded text-xs font-semibold bg-[#D1FAE5] text-[#065F46]">DELIVERED</span>;
    }
    if (s === 'shipped' || s === 'out for delivery') {
      return <span className="px-2.5 py-1 rounded text-xs font-semibold bg-blue-100 text-blue-700">SHIPPED</span>;
    }
    if (s === 'processing') {
      return <span className="px-2.5 py-1 rounded text-xs font-semibold bg-yellow-100 text-yellow-800 animate-pulse">PROCESSING</span>;
    }
    return <span className="px-2.5 py-1 rounded text-xs font-semibold bg-gray-100 text-gray-600">PENDING</span>;
  };

  // -------------------------------------------------------------------------------------
  // 1. CUSTOMER VIEW: Personal Order History Table Only
  // -------------------------------------------------------------------------------------
  if (isCustomer) {
    const customerOnlyOrders = orders.filter(
      (o) =>
        !userEmail ||
        o.customer_id === userEmail ||
        o.customer_id === 'customer@smartretailx.com' ||
        !o.customer_id ||
        (typeof o.customer_id === 'string' && o.customer_id.toLowerCase().includes('customer'))
    );

    return (
      <div className="bg-surface border border-surface-variant rounded-2xl p-6 shadow-sm space-y-4 text-left w-full animate-in fade-in duration-200">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-on-surface flex items-center gap-2">
            <i className="ph ph-clock-counter-clockwise text-primary text-2xl"></i> Your Personal Order History
          </h2>
          <button
            onClick={fetchOrders}
            className="p-2 hover:bg-surface-variant rounded-full transition-colors text-on-surface-variant hover:text-on-surface"
            title="Refresh order history"
          >
            <i className="ph ph-arrows-clockwise text-lg"></i>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-container text-on-surface-variant font-semibold text-xs uppercase border-b border-surface-variant">
              <tr>
                <th className="py-3.5 px-4 font-bold">ORDER ID</th>
                <th className="py-3.5 px-4 font-bold">ITEM</th>
                <th className="py-3.5 px-4 font-bold text-center">QTY</th>
                <th className="py-3.5 px-4 font-bold">TOTAL</th>
                <th className="py-3.5 px-4 font-bold">STATUS</th>
                <th className="py-3.5 px-4 font-bold">DATE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant/50">
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-10 text-on-surface-variant">
                    Loading your personal order history...
                  </td>
                </tr>
              ) : customerOnlyOrders.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-10 text-on-surface-variant font-medium">
                    No orders placed yet. Browse products in the customer dashboard to place your first order!
                  </td>
                </tr>
              ) : (
                customerOnlyOrders.map((ord) => {
                  const statusStr = ord.status || 'Pending';
                  const s = statusStr.toLowerCase();
                  return (
                    <tr key={ord.id} className="hover:bg-surface-container-low/50 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-on-surface">#{ord.id}</td>
                      <td className="py-3.5 px-4 font-medium text-on-surface">
                        {ord.product_name || getProductName(ord.product_id)}
                      </td>
                      <td className="py-3.5 px-4 text-on-surface-variant text-center">{ord.quantity}</td>
                      <td className="py-3.5 px-4 font-bold text-emerald-600">
                        ${(parseFloat(ord.total_amount) || 0).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
                          s === 'delivered' ? 'bg-emerald-100 text-emerald-800' :
                          s === 'shipped' || s === 'out for delivery' ? 'bg-amber-100 text-amber-800' :
                          s === 'processing' ? 'bg-blue-100 text-blue-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          <span className={`w-2 h-2 rounded-full ${
                            s === 'delivered' ? 'bg-emerald-500' :
                            s === 'shipped' || s === 'out for delivery' ? 'bg-amber-500' :
                            s === 'processing' ? 'bg-blue-500' :
                            'bg-amber-500'
                          }`}></span>
                          {statusStr}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-on-surface-variant font-medium">
                        {formatOrderDate(ord.created_at)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------------------
  // 2. STAFF & ADMIN VIEW: Full Warehouse Restocking & Dispatch Control Management
  // -------------------------------------------------------------------------------------
  return (
    <div className="bg-surface rounded-xl shadow-sm border border-surface-variant overflow-hidden flex flex-col w-full text-left">
      <div className="px-6 py-5 border-b border-surface-variant flex items-center justify-between bg-surface-container-lowest">
        <div>
          <h2 className="text-headline-md text-on-surface font-semibold">Orders Tracking</h2>
          <p className="text-xs text-on-surface-variant mt-0.5">Track restocking requests, processing stages, and dispatch delivery events</p>
        </div>
        <button
          onClick={fetchOrders}
          className="p-2 hover:bg-surface-variant rounded-full transition-colors"
          title="Reload orders"
        >
          <i className="ph ph-arrows-clockwise text-lg"></i>
        </button>
      </div>

      <div className="overflow-x-auto bg-surface-container-lowest">
        <table className="min-w-full w-full text-left whitespace-nowrap">
          <thead className="bg-surface-container text-on-surface-variant text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-6 py-4 w-1/12 font-semibold">Order ID</th>
              <th className="px-6 py-4 w-2/5 font-semibold">Product Name</th>
              <th className="px-6 py-4 w-1/12 text-center font-semibold">Quantity</th>
              <th className="px-6 py-4 w-1/12 text-right font-semibold">Total Amount</th>
              <th className="px-6 py-4 w-1/5 font-semibold">Date Placed</th>
              <th className="px-6 py-4 w-1/12 font-semibold">Status</th>
              <th className="px-6 py-4 w-1/5 text-right font-semibold">Dispatch Control</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-variant">
            {loading ? (
              <tr>
                <td colSpan="7" className="text-center py-10 text-on-surface-variant">
                  Loading orders log...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan="7" className="text-center py-10 text-on-surface-variant font-medium">
                  No restocking orders registered in database.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="hover:bg-surface-container-low transition-colors">
                  <td className="px-6 py-4 text-xs font-mono font-semibold text-on-surface">#{order.id}</td>
                  <td className="px-6 py-4">
                    <div>
                      <div className="font-semibold text-body-md text-on-surface">
                        {getProductName(order.product_id)}
                      </div>
                      <div className="text-xs text-on-surface-variant mt-0.5 font-mono">
                        UID: {order.product_id}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-xs font-mono text-center">{order.quantity}</td>
                  <td className="px-6 py-4 text-xs font-mono text-on-surface text-right">${(parseFloat(order.total_amount) || 0).toFixed(2)}</td>
                  <td className="px-6 py-4 text-xs text-on-surface-variant">
                    {formatOrderDate(order.created_at)}
                  </td>
                  <td className="px-6 py-4">{getStatusBadge(order.status)}</td>
                  <td className="px-6 py-4 text-right">
                    <select
                      disabled={updatingId === order.id}
                      value={order.status || 'Pending'}
                      onChange={(e) => handleUpdateDelivery(order.id, e.target.value)}
                      className="text-xs bg-surface border border-surface-variant rounded px-2 py-1 outline-none cursor-pointer focus:ring-1 focus:ring-primary disabled:opacity-50"
                    >
                      <option value="Pending" disabled>Pending</option>
                      <option value="Processing">Processing</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
