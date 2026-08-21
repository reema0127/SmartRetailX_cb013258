import React from 'react';

export default function Sidebar({ activeView, setActiveView, onSyncCatalog, userEmail, userRole }) {
  const role = userRole || 'admin';

  // Role-based navigation items — labels updated per redesign spec
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'ph-squares-four', roles: ['admin', 'staff', 'driver', 'customer'] },
    { id: 'customer_dashboard', label: 'Customers', icon: 'ph-shopping-bag', roles: ['customer', 'admin'] },
    { id: 'driver_dashboard', label: 'Delivery & Drivers', icon: 'ph-truck', roles: ['driver', 'admin'] },
    { id: 'staff_dashboard', label: 'Store Operations', icon: 'ph-package', roles: ['staff', 'admin'] },
    { id: 'admin_dashboard', label: 'Administration', icon: 'ph-crown', roles: ['admin'] },
    { id: 'inventory', label: 'Products & Inventory', icon: 'ph-barcode', roles: ['admin', 'staff'] },
    { id: 'orders', label: 'Orders', icon: 'ph-shopping-cart', roles: ['admin', 'staff', 'customer'] },
    { id: 'system', label: 'System Status', icon: 'ph-cpu', roles: ['admin'] },
  ];

  const visibleItems = navItems.filter((item) => item.roles.includes(role));

  return (
    <aside className="w-64 flex flex-col justify-between hidden md:flex shrink-0 z-20 h-screen fixed left-0 top-0"
      style={{ background: '#1E3A8A', borderRight: '1px solid #172554' }}>
      <div>
        {/* Brand / Store Info */}
        <div className="p-6 flex items-center space-x-3" style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
            style={{ background: 'rgba(255,255,255,0.15)' }}>
            <i className="ph ph-storefront text-xl text-white"></i>
          </div>
          <div>
            <h1 className="font-bold leading-tight text-white" style={{ fontSize: '15px' }}>SmartRetailX</h1>
            <p className="text-xs font-semibold capitalize flex items-center gap-1" style={{ color: '#93C5FD' }}>
              <span className="w-2 h-2 rounded-full" style={{ background: '#22C55E' }}></span>
              Role: {role}
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="px-3 py-4 space-y-0.5">
          {visibleItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveView(item.id)}
                className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg font-medium transition-all text-left"
                style={isActive ? {
                  background: 'rgba(255,255,255,0.15)',
                  color: '#FFFFFF',
                  fontWeight: '700',
                  borderLeft: '3px solid #60A5FA',
                  paddingLeft: '9px',
                } : {
                  color: '#BFDBFE',
                  borderLeft: '3px solid transparent',
                }}
                onMouseEnter={(e) => { if (!isActive) { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = '#FFFFFF'; } }}
                onMouseLeave={(e) => { if (!isActive) { e.currentTarget.style.background = ''; e.currentTarget.style.color = '#BFDBFE'; } }}
              >
                <i className={`ph ${item.icon} text-lg shrink-0`}></i>
                <span style={{ fontSize: '13.5px' }}>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>


    </aside>
  );
}
