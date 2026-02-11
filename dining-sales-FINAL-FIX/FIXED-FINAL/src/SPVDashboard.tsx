
import React from 'react';
import { SalesPerson, SoldProduct, Commodity, Tier, CMHBreakdown } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { TrendingUp, TrendingDown, Layers, History, PieChart as PieIcon, Armchair, Table2, LayoutGrid, Box, CalendarDays, CalendarRange, Coins, Hammer } from 'lucide-react';

interface SPVDashboardProps {
  data: SalesPerson[];
  soldProducts: SoldProduct[];
  departmentStats?: {
      ly: number;
      lmly: number;
  };
  totalTarget: number;
  totalAchieved: number;
  accumulatedCMH?: CMHBreakdown;
}

const COLORS = {
  core: '#94a3b8', // Slate 400
  medium: '#6366f1', // Indigo 500
  high: '#8b5cf6', // Violet 500
  current: '#10b981', // Emerald 500
  ly: '#64748b', // Slate 500
  lmly: '#cbd5e1' // Slate 300
};

// Colors for materials
const MAT_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444', '#64748b'];

const SPVDashboard: React.FC<SPVDashboardProps> = ({ data, soldProducts, totalTarget, totalAchieved, departmentStats, accumulatedCMH }) => {
  
  // 1. Calculate Aggregates
  const totalLY = departmentStats?.ly || data.reduce((acc, curr) => acc + (curr.salesLY || 0), 0);
  const totalLMLY = departmentStats?.lmly || data.reduce((acc, curr) => acc + (curr.salesLMLY || 0), 0);
  
  // Calculate CMH: Priority -> Accumulated History -> Current Sold Products -> SalesPerson Summary
  let totalCMH = { core: 0, medium: 0, high: 0 };
  
  if (accumulatedCMH && (accumulatedCMH.core > 0 || accumulatedCMH.medium > 0 || accumulatedCMH.high > 0)) {
     totalCMH = accumulatedCMH;
  } else if (soldProducts.length > 0) {
      totalCMH = soldProducts.reduce((acc, curr) => ({
          core: acc.core + (curr.tier === Tier.Core ? curr.quantity : 0),
          medium: acc.medium + (curr.tier === Tier.Medium ? curr.quantity : 0),
          high: acc.high + (curr.tier === Tier.High ? curr.quantity : 0)
      }), { core: 0, medium: 0, high: 0 });
  } else {
      totalCMH = data.reduce((acc, curr) => ({
        core: acc.core + (curr.cmh?.core || 0),
        medium: acc.medium + (curr.cmh?.medium || 0),
        high: acc.high + (curr.cmh?.high || 0)
      }), { core: 0, medium: 0, high: 0 });
  }

  // Calculate CMH Percentages
  const totalQty = totalCMH.core + totalCMH.medium + totalCMH.high;
  const getPercent = (val: number) => totalQty > 0 ? ((val / totalQty) * 100).toFixed(1) + '%' : '0%';

  // Calculate Material Composition
  const materialCounts = soldProducts.reduce((acc, curr) => {
    const mat = curr.material && curr.material !== '-' ? curr.material : 'Lainnya';
    acc[mat] = (acc[mat] || 0) + curr.quantity;
    return acc;
  }, {} as Record<string, number>);

  const materialData = Object.keys(materialCounts).map((key, index) => ({
    name: key,
    value: materialCounts[key],
    color: MAT_COLORS[index % MAT_COLORS.length]
  })).sort((a, b) => b.value - a.value);

  // Simulate LY CMH if missing
  const totalCMH_LY = data.reduce((acc, curr) => ({
    core: acc.core + (curr.cmhLY?.core || Math.round((curr.salesLY / 1500000))), 
    medium: acc.medium + (curr.cmhLY?.medium || Math.round((curr.salesLY / 4000000))),
    high: acc.high + (curr.cmhLY?.high || Math.round((curr.salesLY / 8000000)))
  }), { core: 0, medium: 0, high: 0 });

  // 2. Prepare Chart Data - SPLIT into 2 Charts
  
  // Chart A: Month Comparison (LMLY vs Current Month)
  const lmlyData = [
    { name: 'LMLY', label: 'Last Month (LY)', amount: totalLMLY, fill: COLORS.lmly },
    { name: 'Current', label: 'Current Month', amount: totalAchieved, fill: COLORS.current },
  ];

  // Chart B: Year-Over-Year (LY vs Current Month)
  const lyData = [
    { name: 'Last Year', label: 'Last Year', amount: totalLY, fill: COLORS.ly },
    { name: 'Current', label: 'Current Month', amount: totalAchieved, fill: COLORS.current },
  ];

  const cmhData = [
    { name: `Core (${getPercent(totalCMH.core)})`, value: totalCMH.core, color: COLORS.core },
    { name: `Medium (${getPercent(totalCMH.medium)})`, value: totalCMH.medium, color: COLORS.medium },
    { name: `High (${getPercent(totalCMH.high)})`, value: totalCMH.high, color: COLORS.high },
  ];

  const cmhComparisonData = [
    { name: 'Core', current: totalCMH.core, lastYear: totalCMH_LY.core },
    { name: 'Medium', current: totalCMH.medium, lastYear: totalCMH_LY.medium },
    { name: 'High', current: totalCMH.high, lastYear: totalCMH_LY.high },
  ];

  // Growth Calculation
  const growthYoY = totalLY > 0 ? ((totalAchieved - totalLY) / totalLY) * 100 : 0;
  const growthLMLY = totalLMLY > 0 ? ((totalAchieved - totalLMLY) / totalLMLY) * 100 : 0;

  // Icon Helper for product list
  const getCommodityIcon = (c: Commodity) => {
      if (c === Commodity.Chair) return <Armchair className="w-4 h-4 text-slate-500" />;
      if (c === Commodity.DiningSet) return <LayoutGrid className="w-4 h-4 text-slate-500" />;
      return <Table2 className="w-4 h-4 text-slate-500" />;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-slate-200 shadow-xl rounded-xl text-xs">
          <p className="font-bold mb-1 text-slate-800">{label}</p>
          {payload.map((p: any, idx: number) => (
             <p key={idx} style={{ color: p.fill || p.color }}>
                {p.name.split('(')[0].trim()}: {typeof p.value === 'number' && p.value > 1000 ? `Rp ${p.value.toLocaleString('id-ID')}` : p.value}
             </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
      
      {/* 1. Split Comparison Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Card A: Month Comparison */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
             <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                        <CalendarDays className="w-4 h-4" />
                    </div>
                    <div>
                        <h3 className="font-bold text-sm text-slate-800">Vs Last Month (LY)</h3>
                        <p className="text-[10px] text-slate-500">Comparison with Last Month Last Year</p>
                    </div>
                </div>
                <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${growthLMLY >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {growthLMLY >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    <span>{Math.abs(growthLMLY).toFixed(1)}%</span>
                </div>
            </div>
            <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={lmlyData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={80} tick={{fontSize: 10, fill: '#64748b'}} />
                        <Tooltip cursor={{fill: 'transparent'}} content={<CustomTooltip />} />
                        <Bar dataKey="amount" radius={[0, 4, 4, 0]} barSize={24}>
                            {lmlyData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="mt-2 flex justify-between text-xs px-2">
                <div>
                   <span className="text-slate-400 block text-[10px]">LMLY</span>
                   <span className="font-bold text-slate-600">Rp {(totalLMLY/1000000).toFixed(1)}jt</span>
                </div>
                <div className="text-right">
                   <span className="text-slate-400 block text-[10px]">Current</span>
                   <span className="font-bold text-emerald-600">Rp {(totalAchieved/1000000).toFixed(1)}jt</span>
                </div>
            </div>
        </div>

        {/* Card B: Year Comparison */}
        <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100">
             <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-violet-50 text-violet-600 rounded-lg">
                        <CalendarRange className="w-4 h-4" />
                    </div>
                    <div>
                        <h3 className="font-bold text-sm text-slate-800">Vs Last Year (YoY)</h3>
                        <p className="text-[10px] text-slate-500">Comparison with Same Month Last Year</p>
                    </div>
                </div>
                <div className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold ${growthYoY >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                    {growthYoY >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    <span>{Math.abs(growthYoY).toFixed(1)}%</span>
                </div>
            </div>
            <div className="h-40">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={lyData} layout="vertical" margin={{ top: 5, right: 30, left: 10, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis type="number" hide />
                        <YAxis dataKey="name" type="category" width={80} tick={{fontSize: 10, fill: '#64748b'}} />
                        <Tooltip cursor={{fill: 'transparent'}} content={<CustomTooltip />} />
                        <Bar dataKey="amount" radius={[0, 4, 4, 0]} barSize={24}>
                            {lyData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="mt-2 flex justify-between text-xs px-2">
                <div>
                   <span className="text-slate-400 block text-[10px]">Last Year</span>
                   <span className="font-bold text-slate-600">Rp {(totalLY/1000000).toFixed(1)}jt</span>
                </div>
                <div className="text-right">
                   <span className="text-slate-400 block text-[10px]">Current</span>
                   <span className="font-bold text-emerald-600">Rp {(totalAchieved/1000000).toFixed(1)}jt</span>
                </div>
            </div>
        </div>

      </div>

      {/* 2. Charts Section (Now includes Material) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Pie Chart: CMH */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-violet-50 text-violet-600 rounded-lg">
                    <PieIcon className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-bold text-lg text-slate-800">Komposisi (CMH)</h3>
                    <p className="text-xs text-slate-500">Unit Terjual (Akumulasi)</p>
                </div>
            </div>
            <div className="h-56 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <Pie
                            data={cmhData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={70}
                            paddingAngle={5}
                            dataKey="value"
                        >
                            {cmhData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" height={36} iconSize={8} wrapperStyle={{fontSize: '10px'}}/>
                    </PieChart>
                </ResponsiveContainer>
            </div>
          </div>

           {/* Pie Chart: Material */}
           <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-pink-50 text-pink-600 rounded-lg">
                    <Hammer className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-bold text-lg text-slate-800">Komposisi Material</h3>
                    <p className="text-xs text-slate-500">Unit Terjual per Bahan</p>
                </div>
            </div>
            <div className="h-56 flex items-center justify-center">
                {materialData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={materialData}
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={70}
                                paddingAngle={2}
                                dataKey="value"
                            >
                                {materialData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                ))}
                            </Pie>
                            <Tooltip />
                            <Legend verticalAlign="bottom" height={36} iconSize={8} wrapperStyle={{fontSize: '10px'}}/>
                        </PieChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="flex items-center justify-center h-full text-slate-400 text-xs italic">
                        Tidak ada data material
                    </div>
                )}
            </div>
          </div>

          {/* CMH vs LY Comparison */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                    <Layers className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-bold text-lg text-slate-800">Trend CMH</h3>
                    <p className="text-xs text-slate-500">vs Last Month Last Year</p>
                </div>
            </div>
            <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={cmhComparisonData} margin={{ top: 20, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#64748b'}} />
                        <YAxis hide />
                        <Tooltip cursor={{fill: '#f8fafc'}} content={<CustomTooltip />} />
                        <Legend iconType="circle" wrapperStyle={{fontSize: '10px', paddingTop: '10px'}} />
                        <Bar dataKey="current" name="Now" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={20} />
                        <Bar dataKey="lastYear" name="LMLY" fill="#cbd5e1" radius={[4, 4, 0, 0]} barSize={20} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
          </div>

      </div>

      {/* 3. Sold Products List */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                    <Box className="w-5 h-5" />
                </div>
                <div>
                    <h3 className="font-bold text-lg text-slate-800">Detail Penjualan Produk</h3>
                    <p className="text-xs text-slate-500">Klasifikasi Otomatis (Nama Barang, Harga, & Qty)</p>
                </div>
            </div>
        </div>
        <div className="max-h-80 overflow-y-auto">
            {soldProducts.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                    Tidak ada data item barang yang terdeteksi. Pastikan ada kolom "Nama Barang" dan "Harga" di Sheet.
                </div>
            ) : (
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 sticky top-0 z-10 text-xs uppercase text-slate-500 font-semibold tracking-wider">
                        <tr>
                            <th className="px-6 py-3 border-b border-slate-200 w-24">Article</th>
                            <th className="px-6 py-3 border-b border-slate-200">Barang</th>
                            <th className="px-6 py-3 border-b border-slate-200">Material</th>
                            <th className="px-6 py-3 border-b border-slate-200">Kategori</th>
                            <th className="px-6 py-3 border-b border-slate-200 text-right">Harga</th>
                            <th className="px-6 py-3 border-b border-slate-200 text-center">Qty</th>
                            <th className="px-6 py-3 border-b border-slate-200 text-center">Tier</th>
                            <th className="px-6 py-3 border-b border-slate-200">Penjual</th>
                            <th className="px-6 py-3 border-b border-slate-200 text-right">Insentif</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {soldProducts.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                                <td className="px-6 py-3 font-mono text-xs text-slate-500">{item.article || '-'}</td>
                                <td className="px-6 py-3 font-medium text-slate-800">{item.name}</td>
                                <td className="px-6 py-3 text-xs text-slate-600">{item.material || '-'}</td>
                                <td className="px-6 py-3">
                                    <div className="flex items-center gap-2 text-slate-500">
                                        {getCommodityIcon(item.commodity)}
                                        <span>{item.commodity}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-3 text-right font-mono text-slate-600">
                                    Rp {(item.price/1000).toLocaleString('id-ID')}k
                                </td>
                                <td className="px-6 py-3 text-center font-bold text-slate-700">
                                    {item.quantity}
                                </td>
                                <td className="px-6 py-3 text-center">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase
                                        ${item.tier === Tier.High ? 'bg-violet-100 text-violet-700' : 
                                          item.tier === Tier.Medium ? 'bg-indigo-100 text-indigo-700' : 
                                          'bg-slate-100 text-slate-600'}`}>
                                        {item.tier}
                                    </span>
                                </td>
                                <td className="px-6 py-3 text-sm text-slate-600 font-medium">
                                    {item.salesPersonName}
                                </td>
                                <td className="px-6 py-3 text-right font-medium text-emerald-600">
                                    {item.incentive > 0 ? `Rp ${item.incentive.toLocaleString('id-ID')}` : '-'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
      </div>

    </div>
  );
};

export default SPVDashboard;
