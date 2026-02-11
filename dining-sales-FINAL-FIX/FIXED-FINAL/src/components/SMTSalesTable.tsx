
import React from 'react';
import { SoldProduct } from '../types';
import { Box, Coins, ListChecks } from 'lucide-react';

interface SMTSalesTableProps {
  products: SoldProduct[];
}

const SMTSalesTable: React.FC<SMTSalesTableProps> = ({ products }) => {
  return (
    <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden animate-in fade-in duration-500">
      <div className="absolute top-0 left-0 w-full h-1.5 bg-emerald-500"></div>

      {/* Header */}
      <div className="p-6 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
            <ListChecks className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-slate-800">Monitoring Insentif & Penjualan</h3>
            <p className="text-xs text-slate-500">Data Real-time Unit Terjual & Insentif SMT</p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="max-h-[600px] overflow-y-auto">
        {products.length === 0 ? (
          <div className="p-12 text-center flex flex-col items-center justify-center text-slate-400">
            <Box className="w-12 h-12 mb-3 opacity-20" />
            <p className="text-sm">Belum ada data penjualan yang masuk hari ini.</p>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 sticky top-0 z-10 text-xs uppercase text-slate-500 font-semibold tracking-wider shadow-sm">
              <tr>
                <th className="px-6 py-4 border-b border-slate-200 w-32">Article</th>
                <th className="px-6 py-4 border-b border-slate-200">Barang</th>
                <th className="px-6 py-4 border-b border-slate-200 text-center w-20">Qty</th>
                <th className="px-6 py-4 border-b border-slate-200">Penjual</th>
                <th className="px-6 py-4 border-b border-slate-200 text-right">Insentif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-6 py-3 font-mono text-xs text-slate-500 group-hover:text-slate-700">
                    {item.article || '-'}
                  </td>
                  <td className="px-6 py-3 font-medium text-slate-800">
                    {item.name}
                  </td>
                  <td className="px-6 py-3 text-center font-bold text-slate-700 bg-slate-50/50">
                    {item.quantity}
                  </td>
                  <td className="px-6 py-3 text-sm text-slate-600">
                    {item.salesPersonName || '-'}
                  </td>
                  <td className="px-6 py-3 text-right font-medium text-emerald-600 bg-emerald-50/30">
                    {item.incentive > 0 ? (
                      <div className="flex items-center justify-end gap-1">
                        <span>Rp {item.incentive.toLocaleString('id-ID')}</span>
                        <Coins className="w-3 h-3 opacity-50" />
                      </div>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
       <div className="p-3 bg-slate-50 border-t border-slate-100 text-[10px] text-slate-400 text-center italic">
          *Data ini sinkron otomatis dengan Detail Penjualan Produk Utama
       </div>
    </div>
  );
};

export default SMTSalesTable;
