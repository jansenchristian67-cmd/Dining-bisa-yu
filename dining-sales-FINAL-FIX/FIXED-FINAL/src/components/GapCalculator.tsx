import React, { useState, useEffect } from 'react';
import { Commodity, Tier, ProductDef } from '../types';
import { PRODUCT_CATALOG } from '../constants';
import { Calculator, ChevronRight, RefreshCw, AlertCircle, Box, Layers } from 'lucide-react';

interface GapCalculatorProps {
  gapAmount: number;
}

const GapCalculator: React.FC<GapCalculatorProps> = ({ gapAmount }) => {
  const [strategy, setStrategy] = useState<'volume' | 'value' | 'balanced'>('balanced');
  const [suggestions, setSuggestions] = useState<{ product: ProductDef, quantity: number }[]>([]);

  const calculateMix = () => {
    if (gapAmount <= 0) {
      setSuggestions([]);
      return;
    }

    let remainingGap = gapAmount;
    const mix: { product: ProductDef, quantity: number }[] = [];
    
    // Sort catalog based on strategy
    const sortedCatalog = [...PRODUCT_CATALOG].sort((a, b) => {
      if (strategy === 'value') return b.avgPrice - a.avgPrice; // Prefer expensive
      if (strategy === 'volume') return a.avgPrice - b.avgPrice; // Prefer cheap
      return 0.5 - Math.random(); // Random mix for balanced
    });

    // Simple greedy algorithm for demo purposes
    for (const prod of sortedCatalog) {
        if (remainingGap <= 0) break;
        
        const maxTake = Math.floor(remainingGap / prod.avgPrice);
        
        if (maxTake > 0) {
            const quantity = strategy === 'balanced' ? Math.min(maxTake, Math.max(1, Math.ceil(maxTake * 0.4))) : maxTake;
            
            if (quantity > 0) {
                mix.push({ product: prod, quantity });
                remainingGap -= (quantity * prod.avgPrice);
            }
        }
    }

    setSuggestions(mix);
  };

  useEffect(() => {
    calculateMix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gapAmount, strategy]);

  if (gapAmount <= 0) return null;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 mt-6 relative overflow-hidden">
       {/* Background Decoration */}
       <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50 rounded-full -mr-12 -mt-12 opacity-50"></div>

      <div className="flex items-center gap-2 mb-4 relative z-10">
        <div className="p-1.5 bg-indigo-100 rounded text-indigo-700">
            <Calculator className="w-4 h-4" />
        </div>
        <h3 className="font-bold text-slate-800 text-sm">Strategi Penjualan (Calculator)</h3>
      </div>
      
      <p className="text-xs text-slate-500 mb-4 relative z-10 leading-relaxed">
        Target <span className="font-bold text-rose-600">Rp {gapAmount.toLocaleString('id-ID')}</span> dapat dicapai dengan kombinasi:
      </p>

      {/* Modern Pill Switcher */}
      <div className="flex p-1 bg-slate-100 rounded-lg mb-5 relative z-10">
        <button 
            onClick={() => setStrategy('volume')}
            className={`flex-1 py-1.5 text-[10px] font-semibold rounded-md transition-all ${strategy === 'volume' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
            Volume (Qty)
        </button>
        <button 
            onClick={() => setStrategy('balanced')}
            className={`flex-1 py-1.5 text-[10px] font-semibold rounded-md transition-all ${strategy === 'balanced' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
            Balanced
        </button>
        <button 
            onClick={() => setStrategy('value')}
            className={`flex-1 py-1.5 text-[10px] font-semibold rounded-md transition-all ${strategy === 'value' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
            High Value
        </button>
      </div>

      <div className="space-y-2 relative z-10">
        {suggestions.map((item, idx) => (
          <div key={`${item.product.tier}-${item.product.commodity}-${idx}`} className="flex items-center justify-between bg-slate-50 p-2.5 rounded-lg border border-slate-100 hover:border-indigo-100 transition-colors">
            <div className="flex items-center gap-3">
               <div className={`p-1.5 rounded-md ${item.product.tier === 'High' ? 'bg-purple-100 text-purple-600' : item.product.tier === 'Medium' ? 'bg-blue-100 text-blue-600' : 'bg-slate-200 text-slate-600'}`}>
                   {item.product.tier === 'High' ? <Layers className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
               </div>
               <div className="flex flex-col">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{item.product.tier} Tier</span>
                  <span className="text-xs font-semibold text-slate-800">{item.product.commodity}</span>
               </div>
            </div>
            <div className="text-right">
                <div className="text-lg font-bold text-indigo-600 leading-none">{item.quantity} <span className="text-[10px] font-normal text-slate-400">unit</span></div>
                <div className="text-[10px] text-slate-400">@ Rp {(item.product.avgPrice/1000000).toFixed(1)}jt</div>
            </div>
          </div>
        ))}
      </div>
      
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2 text-[10px] text-slate-400 relative z-10">
        <RefreshCw className="w-3 h-3 cursor-pointer hover:text-indigo-500 transition-colors" onClick={calculateMix} />
        <p>
            *Estimasi menggunakan Average Selling Price (ASP).
        </p>
      </div>
    </div>
  );
};

export default GapCalculator;
