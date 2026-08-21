import React from 'react';
import KpiCards from '../components/KpiCards';
import SreTelemetry from '../components/SreTelemetry';

export default function DashboardView({
  products,
  loading,
  isBreakerTripped,
  onToggleOutage,
  sreMetrics,
  orderItems,
  onRemoveItem,
  onPlaceOrder,
  isSubmitting,
  onAddToOrder,
}) {
  // Stock status helper
  const getStockBadge = (qty) => {
    if (qty === 0) {
      return <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold bg-[#F3F4F6] text-[#1F2937]">OUT OF STOCK</span>;
    }
    if (qty < 10) {
      return (
        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold bg-error text-on-error shadow-sm">
          <i className="ph ph-warning-circle mr-1 text-xs"></i> CRITICAL
        </span>
      );
    }
    if (qty < 50) {
      return <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold" style={{ background: '#FEF3C7', color: '#92400E', border: '1px solid #FDE68A' }}>LOW</span>;
    }
    return <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-bold bg-secondary-container text-on-secondary-container">GOOD</span>;
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full text-left">
      {/* KPIs Display */}
      <KpiCards products={products} loading={loading} />

      {/* SRE Cockpit */}
      <SreTelemetry
        isBreakerTripped={isBreakerTripped}
        onToggleOutage={onToggleOutage}
        sreMetrics={sreMetrics}
      />

      {/* Live Inventory Monitoring Table — full width now that AI/Flow panels are removed */}
      <div className="bg-surface rounded-xl shadow-sm border border-surface-variant overflow-hidden flex flex-col">
        <div className="px-6 py-4 border-b border-surface-variant flex items-center justify-between bg-surface-container-lowest">
          <h2 className="text-headline-md text-on-surface font-semibold">Live Inventory Monitoring</h2>
        </div>
        <div className="overflow-x-auto flex-1 bg-surface-container-lowest">
          <table className="min-w-full w-full text-left whitespace-nowrap">
            <thead className="bg-surface-container text-on-surface-variant text-[11px] font-bold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-4 w-2/5 font-semibold">Product Name</th>
                <th className="px-6 py-4 w-1/5 font-semibold">SKU</th>
                <th className="px-6 py-4 w-1/5 font-semibold">Category</th>
                <th className="px-6 py-4 w-1/12 text-right font-semibold">Price</th>
                <th className="px-6 py-4 w-1/12 font-semibold">Stock Level</th>
                <th className="px-6 py-4 w-1/12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-variant">
              {loading ? (
                <tr>
                  <td colSpan="6" className="text-center py-10 text-on-surface-variant">
                    Loading catalogue data...
                  </td>
                </tr>
              ) : (
                products.slice(0, 8).map((product) => (
                  <tr key={product.id} className="hover:bg-surface-container-low transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-4">
                        <img
                          alt={product.name}
                          className="w-10 h-10 rounded-lg object-cover border border-surface-variant shadow-sm"
                          src={product.image}
                        />
                        <span className="font-semibold text-body-lg text-on-surface group-hover:text-primary transition-colors">
                          {product.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs font-mono text-on-surface-variant">{product.sku}</td>
                    <td className="px-6 py-4 text-body-md text-on-surface-variant">{product.category}</td>
                    <td className="px-6 py-4 text-xs font-mono text-on-surface text-right">${(parseFloat(product.price) || 0).toFixed(2)}</td>
                    <td className="px-6 py-4">{getStockBadge(parseInt(product.quantity) || 0)}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => onAddToOrder(product)}
                        className="text-primary font-bold text-xs hover:underline cursor-pointer"
                      >
                        Select
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
