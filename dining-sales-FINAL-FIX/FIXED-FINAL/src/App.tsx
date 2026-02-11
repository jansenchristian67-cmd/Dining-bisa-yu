
import React, { useState, useEffect } from 'react';
import { Users, LayoutDashboard, BrainCircuit, Check, Settings, RefreshCw, Clock, Lock, Unlock, Calendar, Edit3, ChevronRight, X, ShieldCheck, History, Coins, Save, AlertTriangle, Folder, FolderOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { SalesPerson, TimeConfig, SoldProduct, Commodity, Tier, CMHBreakdown } from './types'; 
import { MOCK_DATA, PRODUCT_CATALOG } from './constants';
import SummaryCard from './components/SummaryCard';
import GapCalculator from './components/GapCalculator';
import DataSourceConfig from './components/DataSourceConfig';
import TargetPacingCard from './components/TargetPacingCard'; 
import SPVDashboard from './components/SPVDashboard';
import SMTSalesTable from './components/SMTSalesTable';
import { generateSalesAdvice } from './services/geminiService';

// --- Helpers ---

const getDaysInMonth = (year: number, month: number) => {
  return new Date(year, month + 1, 0).getDate();
};

const detectDelimiter = (text: string): string => {
  const firstLine = text.split('\n')[0];
  const commas = (firstLine.match(/,/g) || []).length;
  const semicolons = (firstLine.match(/;/g) || []).length;
  const tabs = (firstLine.match(/\t/g) || []).length;
  
  if (tabs > commas && tabs > semicolons) return '\t';
  if (semicolons > commas) return ';';
  return ',';
};

const parseCSVLine = (text: string, delimiter: string): string[] => {
  const result: string[] = [];
  let current = '';
  let inQuote = false;
  
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (inQuote && text[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuote = !inQuote;
      }
    } else if (char === delimiter && !inQuote) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
};

const cleanCurrencyValue = (val: string): number => {
  if (!val) return 0;
  let s = val.replace(/^"|"$/g, '').trim();
  // Filter out Excel errors or blanks
  if (!s || s === '-' || s.toLowerCase() === '#n/a' || s.toLowerCase() === 'n/a' || s.toLowerCase() === 'nan') return 0;
  
  let multiplier = 1;
  const lower = s.toLowerCase();
  
  if (lower.includes('rb') || lower.includes('ribuan')) {
    multiplier = 1000;
    s = s.replace(/rb|ribuan/gi, '');
  } else if (lower.includes('jt') || lower.includes('juta')) {
    multiplier = 1000000;
    s = s.replace(/jt|juta/gi, '');
  } else if (lower.includes('m') || lower.includes('milyar')) {
    multiplier = 1000000000;
    s = s.replace(/m|milyar/gi, '');
  }

  s = s.replace(/Rp\.?\s?/gi, '').replace(/\s/g, '');

  const hasDot = s.includes('.');
  const hasComma = s.includes(',');

  if (hasDot && hasComma) {
    if (s.lastIndexOf('.') < s.lastIndexOf(',')) {
      s = s.replace(/\./g, '').replace(/,/g, '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (hasDot) {
    const dotsCount = (s.match(/\./g) || []).length;
    if (dotsCount > 1) {
       s = s.replace(/\./g, '');
    } else {
       if (multiplier > 1) {
           // keep dot
       } else {
           const parts = s.split('.');
           if (parts[1] && parts[1].length === 3) {
               s = s.replace(/\./g, '');
           }
       }
    }
  } else if (hasComma) {
    const commasCount = (s.match(/,/g) || []).length;
    if (commasCount > 1) {
       s = s.replace(/,/g, '');
    } else {
       if (multiplier > 1) {
           s = s.replace(/,/g, '.');
       } else {
           const parts = s.split(',');
           if (parts[1] && parts[1].length === 3) {
               s = s.replace(/,/g, '');
           } else {
               s = s.replace(/,/g, '.');
           }
       }
    }
  }

  const num = parseFloat(s);
  return isNaN(num) ? 0 : num * multiplier;
};

// Fuzzy Name Matcher
const isNameMatch = (name1: string, name2: string): boolean => {
    const n1 = name1.toLowerCase().trim();
    const n2 = name2.toLowerCase().trim();
    if (n1 === n2) return true;
    if (n1.includes(n2) || n2.includes(n1)) return true;
    return false;
};

// --- Classification Logic ---

const classifyProduct = (name: string, price: number): { commodity: Commodity, tier: Tier } => {
    const lowerName = name.toLowerCase();
    let commodity = Commodity.Table; // Default fallback

    // 1. Determine Commodity
    if (lowerName.includes('set') || lowerName.includes('dining set') || lowerName.includes('bundling')) {
        commodity = Commodity.DiningSet;
    } else if (lowerName.includes('chair') || lowerName.includes('kursi') || lowerName.includes('dudukan') || lowerName.includes('bangku') || lowerName.includes('armchair')) {
        commodity = Commodity.Chair;
    } else if (lowerName.includes('table') || lowerName.includes('meja') || lowerName.includes('desk')) {
        commodity = Commodity.Table;
    }

    // 2. Determine Tier based on Price & Commodity using constants.ts Catalog
    let tier = Tier.Medium; // Default
    
    // Find matching definition ranges
    const defs = PRODUCT_CATALOG.filter(d => d.commodity === commodity);
    
    // Check ranges.
    const highDef = defs.find(d => d.tier === Tier.High);
    const coreDef = defs.find(d => d.tier === Tier.Core);
    const medDef = defs.find(d => d.tier === Tier.Medium);

    if (highDef && price >= highDef.minPrice) {
        tier = Tier.High;
    } 
    
    if (coreDef && price <= coreDef.maxPrice) {
        tier = Tier.Core;
    } else if (medDef && price >= medDef.minPrice && price <= medDef.maxPrice) {
        tier = Tier.Medium;
    }

    return { commodity, tier };
};

// --- Extended Type for internal usage ---
interface ExtendedSalesPerson extends SalesPerson {
    todaysInput?: number;
    todaysIncentive?: number;
}

// --- Matching Logic for Products to Sales ---
const matchProductsToSalesPeople = (people: ExtendedSalesPerson[], products: SoldProduct[]): { updatedPeople: ExtendedSalesPerson[], updatedProducts: SoldProduct[] } => {
    const updatedPeople = people.map(p => ({ ...p }));
    const updatedProducts = products.map(p => ({ ...p })); // Shallow copy of products

    const isMatch = (target: number, current: number) => Math.abs(target - current) < 5000; // Tolerance 5000 rupiah

    updatedPeople.forEach(person => {
        if (!person.todaysInput || person.todaysInput <= 0) return;
        
        const target = person.todaysInput;
        
        // Calculate what's already assigned to this person via 'SMT' column
        const alreadyAssignedSum = updatedProducts
            .filter(p => p.salesPersonId === person.id)
            .reduce((sum, p) => sum + (p.price * p.quantity), 0);

        let remainingTarget = target - alreadyAssignedSum;
        if (remainingTarget <= 5000) return; 

        let foundIndices: number[] = [];

        // Strategy 1: Contiguous Block of Unassigned Products
        for (let i = 0; i < updatedProducts.length; i++) {
            if (updatedProducts[i].salesPersonId) continue; 
            
            // STRICT SECURITY:
            // If product has INCENTIVE > 0, it is STRICTLY FORBIDDEN to auto-match it.
            // Incentives must be explicitly assigned via the 'SMT' column in the source table.
            if (updatedProducts[i].incentive > 0) continue;

            let currentSum = 0;
            let currentIndices: number[] = [];

            for (let j = i; j < updatedProducts.length; j++) {
                if (updatedProducts[j].salesPersonId) break; 
                // Stop block if we hit an incentivized item
                if (updatedProducts[j].incentive > 0) break; 

                const itemTotal = updatedProducts[j].price * updatedProducts[j].quantity;
                currentSum += itemTotal;
                currentIndices.push(j);

                if (isMatch(remainingTarget, currentSum)) {
                    foundIndices = currentIndices;
                    break;
                }
                if (currentSum > remainingTarget + 5000) break; 
            }
            if (foundIndices.length > 0) break;
        }

        // Strategy 2: Single Item Match 
        if (foundIndices.length === 0) {
            for (let i = 0; i < updatedProducts.length; i++) {
                if (updatedProducts[i].salesPersonId) continue;
                
                // STRICT SECURITY:
                if (updatedProducts[i].incentive > 0) continue;

                const itemTotal = updatedProducts[i].price * updatedProducts[i].quantity;
                if (isMatch(remainingTarget, itemTotal)) {
                    foundIndices = [i];
                    break;
                }
            }
        }

        // Apply Assignment for automatically matched items
        if (foundIndices.length > 0) {
            foundIndices.forEach(idx => {
                updatedProducts[idx].salesPersonId = person.id;
            });
        }
    });

    return { updatedPeople, updatedProducts };
};


// --- Main Component ---

const App: React.FC = () => {
  const [salesData, setSalesData] = useState<ExtendedSalesPerson[]>([]);
  const [soldProducts, setSoldProducts] = useState<SoldProduct[]>([]);
  const [departmentStats, setDepartmentStats] = useState<{ ly: number, lmly: number }>({ ly: 0, lmly: 0 });
  const [globalTarget, setGlobalTarget] = useState<number>(0);
  const [accumulatedCMH, setAccumulatedCMH] = useState<CMHBreakdown>({ core: 0, medium: 0, high: 0 });
  
  const [selectedSalesPerson, setSelectedSalesPerson] = useState<ExtendedSalesPerson | null>(null);
  const [aiAdvice, setAiAdvice] = useState<string>('');
  const [loadingAdvice, setLoadingAdvice] = useState(false);
  const [isConfigOpen, setIsConfigOpen] = useState(false);
  const [isUsingMock, setIsUsingMock] = useState(true);
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('');
  const [isTeamListExpanded, setIsTeamListExpanded] = useState(false);
  
  const [detectedColumns, setDetectedColumns] = useState<string[]>([]);
  const [isSupervisor, setIsSupervisor] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showTimeSettings, setShowTimeSettings] = useState(false);
  
  const [timeConfig, setTimeConfig] = useState<TimeConfig>(() => {
      const now = new Date();
      return {
          month: now.getMonth(),
          year: now.getFullYear(),
          totalWorkingDays: getDaysInMonth(now.getFullYear(), now.getMonth()),
          daysElapsed: now.getDate()
      };
  });

  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [editTargetValue, setEditTargetValue] = useState('');

  // Enhance Mock Data
  const enhancedMockData = MOCK_DATA.map(p => ({
      ...p,
      salesLY: p.achieved * (0.8 + Math.random() * 0.4),
      salesLMLY: p.achieved * (0.7 + Math.random() * 0.3),
      totalIncentive: 0, // Mock default
      cmh: {
          core: Math.floor(Math.random() * 20) + 10,
          medium: Math.floor(Math.random() * 10) + 5,
          high: Math.floor(Math.random() * 5)
      },
      cmhLY: {
          core: Math.floor(Math.random() * 20) + 8,
          medium: Math.floor(Math.random() * 10) + 2,
          high: Math.floor(Math.random() * 5)
      }
  }));

  const mockSoldProducts: SoldProduct[] = [
      { id: 'm1', article: '2023.01.001', name: 'Kursi Jati Minimalis', price: 500000, quantity: 4, commodity: Commodity.Chair, tier: Tier.Core, salesPersonId: 'S01', salesPersonName: 'Andi Saputra', incentive: 50000, material: 'Kayu Solid' },
      { id: 'm2', article: '2023.02.055', name: 'Meja Makan 4 Seater', price: 3500000, quantity: 1, commodity: Commodity.Table, tier: Tier.Medium, salesPersonId: 'S02', salesPersonName: 'Budi Santoso', incentive: 100000, material: 'Kayu & MDF' },
      { id: 'm3', article: '2023.03.102', name: 'Set Meja Keluarga', price: 9500000, quantity: 1, commodity: Commodity.DiningSet, tier: Tier.High, salesPersonId: 'S01', salesPersonName: 'Andi Saputra', incentive: 250000, material: 'Kayu Jati' },
      { id: 'm4', article: '2023.01.008', name: 'Kursi Bar', price: 900000, quantity: 2, commodity: Commodity.Chair, tier: Tier.Medium, salesPersonName: '-', incentive: 0, material: 'Besi & Kulit' },
      { id: 'm5', article: '2023.02.012', name: 'Meja Lipat', price: 1500000, quantity: 5, commodity: Commodity.Table, tier: Tier.Core, salesPersonId: 'S03', salesPersonName: 'Citra Lestari', incentive: 25000, material: 'Plastik' },
  ];

  useEffect(() => {
    const savedUrl = localStorage.getItem('dining_dashboard_sheet_url');
    if (savedUrl) {
      handleLoadSheetData(savedUrl).catch(() => {
        setSalesData(enhancedMockData);
        setSoldProducts(mockSoldProducts);
        setGlobalTarget(0);
      });
    } else {
      setSalesData(enhancedMockData);
      setSoldProducts(mockSoldProducts);
    }
  }, []);

  const commitTodayToHistory = () => {
      if (isUsingMock) return;

      const today = new Date();
      const dateKey = today.toISOString().split('T')[0];
      const storageKey = `sales_history_${today.getFullYear()}_${today.getMonth()}`;
      const cmhDailyKey = `cmh_daily_history_${today.getFullYear()}_${today.getMonth()}`;

      let history: Record<string, Record<string, { achieved: number, incentive: number }>> = {};
      try {
          const saved = localStorage.getItem(storageKey);
          if (saved) history = JSON.parse(saved);
      } catch (e) { }

      const todaySnapshot: Record<string, { achieved: number, incentive: number }> = {};
      salesData.forEach(p => {
          todaySnapshot[p.id] = {
              achieved: p.todaysInput || 0,
              incentive: p.todaysIncentive || 0
          };
      });

      history[dateKey] = todaySnapshot;
      localStorage.setItem(storageKey, JSON.stringify(history));

      let dailyCMHHistory: Record<string, CMHBreakdown> = {};
      try {
          const saved = localStorage.getItem(cmhDailyKey);
          if(saved) dailyCMHHistory = JSON.parse(saved);
      } catch(e) {}

      const todayCMH = soldProducts.reduce((acc, curr) => ({
          core: acc.core + (curr.tier === Tier.Core ? curr.quantity : 0),
          medium: acc.medium + (curr.tier === Tier.Medium ? curr.quantity : 0),
          high: acc.high + (curr.tier === Tier.High ? curr.quantity : 0)
      }), { core: 0, medium: 0, high: 0 });

      dailyCMHHistory[dateKey] = todayCMH;
      localStorage.setItem(cmhDailyKey, JSON.stringify(dailyCMHHistory));

      alert(`Data tanggal ${dateKey} berhasil disimpan ke History! Besok saat sheet dikosongkan, nilai ini akan tetap muncul sebagai akumulasi.`);
  };

  const saveDailyCMH = (currentProducts: SoldProduct[]) => {
      const today = new Date();
      const cmhDailyKey = `cmh_daily_history_${today.getFullYear()}_${today.getMonth()}`;
      let dailyCMHHistory: Record<string, CMHBreakdown> = {};
      try {
          const saved = localStorage.getItem(cmhDailyKey);
          if(saved) dailyCMHHistory = JSON.parse(saved);
      } catch(e) {}
      
      const dateKey = today.toISOString().split('T')[0];
      
      let accCore = 0, accMedium = 0, accHigh = 0;
      
      Object.keys(dailyCMHHistory).forEach(date => {
          if (date !== dateKey) {
             accCore += dailyCMHHistory[date].core || 0;
             accMedium += dailyCMHHistory[date].medium || 0;
             accHigh += dailyCMHHistory[date].high || 0;
          }
      });
      
      const currentCMH = currentProducts.reduce((acc, curr) => ({
          core: acc.core + (curr.tier === Tier.Core ? curr.quantity : 0),
          medium: acc.medium + (curr.tier === Tier.Medium ? curr.quantity : 0),
          high: acc.high + (curr.tier === Tier.High ? curr.quantity : 0)
      }), { core: 0, medium: 0, high: 0 });

      setAccumulatedCMH({
          core: accCore + currentCMH.core,
          medium: accMedium + currentCMH.medium,
          high: accHigh + currentCMH.high
      });
  };

  // --- ROBUST SHEET PARSER V2 (LONGEST LIST + LY/LMLY SCAN) ---
  const handleLoadSheetData = async (url: string) => {
    setIsDataLoading(true);
    setDetectedColumns([]);
    
    try {
      let text = '';
      try {
        const fetchUrl = url.includes('?') ? `${url}&t=${Date.now()}` : `${url}?t=${Date.now()}`;
        const response = await fetch(fetchUrl);
        if (!response.ok) throw new Error(`Direct fetch failed: ${response.status}`);
        text = await response.text();
      } catch (directError) {
        console.warn("Direct fetch failed, attempting via Proxy...");
        const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}&t=${Date.now()}`;
        const proxyResponse = await fetch(proxyUrl);
        if (!proxyResponse.ok) throw new Error("Gagal mengambil data. Pastikan link 'Publish to Web' benar.");
        text = await proxyResponse.text();
      }
      
      const delimiter = detectDelimiter(text);
      const rowsRaw = text.split(/\r?\n/).filter(line => line.trim() !== '');
      if (rowsRaw.length === 0) throw new Error("Data kosong.");
      const grid = rowsRaw.map(line => parseCSVLine(line, delimiter));

      // Helper: Find a keyword in any cell
      const findKeyword = (keyword: string) => {
          for (let r = 0; r < grid.length; r++) {
              for (let c = 0; c < grid[r].length; c++) {
                  if ((grid[r][c] || '').toLowerCase().includes(keyword.toLowerCase())) {
                      return { r, c };
                  }
              }
          }
          return null;
      };

      const foundCols: string[] = [];
      let rosterMap = new Map<string, ExtendedSalesPerson>();

      // 1. MASTER ROSTER SCAN
      const potentialNameHeaders = ['nama smt', 'nama sales', 'sales person', 'daftar nama', 'list smt', 'nama karyawan'];
      let bestRosterSize = 0;
      let bestRoster = new Map<string, ExtendedSalesPerson>();

      // Scan every cell to find the best list
      for (let r = 0; r < grid.length; r++) {
          for (let c = 0; c < grid[r].length; c++) {
              const cellVal = (grid[r][c] || '').toLowerCase().trim();
              
              if (potentialNameHeaders.some(h => cellVal.includes(h))) {
                  let lyIdx = -1;
                  let lmlyIdx = -1;
                  
                  // Scan columns in this row
                  for (let k = 0; k < grid[r].length; k++) {
                      const hVal = (grid[r][k] || '').toLowerCase();
                      if (hVal.includes('ly') && !hVal.includes('lmly')) lyIdx = k;
                      if (hVal.includes('lmly') || (hVal.includes('last month') && hVal.includes('last year'))) lmlyIdx = k;
                  }

                  const tempRoster = new Map<string, ExtendedSalesPerson>();
                  let emptyCount = 0;

                  for (let k = r + 1; k < grid.length; k++) {
                      const nameStr = (grid[k][c] || '').trim();
                      if (nameStr.toLowerCase().startsWith('grand total')) break;
                      if (nameStr.toLowerCase().startsWith('total')) continue; 
                      if (!nameStr) {
                          emptyCount++;
                          if (emptyCount > 15) break; 
                          continue;
                      }
                      emptyCount = 0;

                      if (nameStr.length > 2 && !nameStr.toLowerCase().includes('target') && !nameStr.toLowerCase().includes('nama')) {
                          const valLY = lyIdx !== -1 ? cleanCurrencyValue(grid[k][lyIdx]) : 0;
                          const valLMLY = lmlyIdx !== -1 ? cleanCurrencyValue(grid[k][lmlyIdx]) : 0;

                          tempRoster.set(nameStr.toLowerCase(), {
                              id: `SP-${k}`,
                              name: nameStr,
                              target: 0,
                              achieved: 0,
                              totalIncentive: 0,
                              lastUpdate: new Date().toISOString().split('T')[0],
                              salesLY: valLY, 
                              salesLMLY: valLMLY, 
                              cmh: {core:0, medium:0, high:0},
                              todaysInput: 0,
                              todaysIncentive: 0
                          });
                      }
                  }

                  if (tempRoster.size > bestRosterSize) {
                      bestRoster = tempRoster;
                      bestRosterSize = tempRoster.size;
                      foundCols.push(`Found Table at Row ${r+1}: ${bestRosterSize} names`);
                  }
              }
          }
      }

      if (bestRosterSize > 0) {
          rosterMap = bestRoster;
          foundCols.push('Table: Daftar SMT (Auto-Detected Longest)');
      }

      // 2. TARGET BULAN INI
      const targetLoc = findKeyword('Target Bulan Ini');
      let globalTarget = 0;
      if (targetLoc) {
          foundCols.push('Table: Target');
          if (grid[targetLoc.r][targetLoc.c + 1]) globalTarget = cleanCurrencyValue(grid[targetLoc.r][targetLoc.c + 1]);
          else if (grid[targetLoc.r + 1] && grid[targetLoc.r + 1][targetLoc.c]) globalTarget = cleanCurrencyValue(grid[targetLoc.r + 1][targetLoc.c]);
      }
      setGlobalTarget(globalTarget);
      
      const individualTarget = rosterMap.size > 0 ? (globalTarget > 0 ? globalTarget / rosterMap.size : 0) : 0;
      rosterMap.forEach(p => p.target = individualTarget);

      // 3. PENJUALAN DEPARTMEN HARIAN (Daily Sales)
      // NOTE: This section finds daily sales input to calculate "Today's Input" but does NOT look for incentives here.
      let dailySalesLoc = findKeyword('Penjualan Departmen Harian') || findKeyword('Penjualan Harian') || findKeyword('Daily Sales');
      
      if (dailySalesLoc) {
          foundCols.push('Table: Penjualan Harian');
          let nameIdx = -1;
          let salesIdx = -1;
          let startRow = -1;

          for (let i = 1; i <= 5; i++) {
              const r = dailySalesLoc.r + i;
              if (r >= grid.length) break;
              const row = grid[r].map(c => (c || '').toLowerCase());
              
              if (row.some(c => c.includes('nama'))) {
                  nameIdx = row.findIndex(c => c.includes('nama'));
                  salesIdx = row.findIndex(c => c.includes('sales') || c.includes('amount') || c.includes('total') || (c.includes('hari') && c.includes('ini')) || c.includes('actual'));
                  
                  if (salesIdx !== -1) {
                      startRow = r + 1;
                      break;
                  }
              }
          }

          if (nameIdx !== -1 && salesIdx !== -1) {
              for (let r = startRow; r < grid.length; r++) {
                  const row = grid[r];
                  if (!row) break;
                  
                  const nameStr = (row[nameIdx] || '').trim();
                  if (!nameStr) continue;
                  if (nameStr.toLowerCase().includes('total')) break;

                  // Simple Match
                  let matchedPerson = rosterMap.get(nameStr.toLowerCase());
                  
                  if (!matchedPerson) {
                       for (const [key, person] of rosterMap.entries()) {
                          if (isNameMatch(key, nameStr)) {
                              matchedPerson = person;
                              break;
                          }
                       }
                  }

                  if (matchedPerson) {
                      let salesAmount = cleanCurrencyValue(row[salesIdx]);
                      if (salesAmount === 0 && row[salesIdx + 1]) salesAmount = cleanCurrencyValue(row[salesIdx + 1]); 
                      matchedPerson.todaysInput = salesAmount;
                  }
              }
          }
      }

      // 4. CMH PRODUCTS / INCENTIVE TABLE
      // STRICT SEARCH: Must match "Penjualan Kategori CMH" specifically first.
      const cmhHeaderKeywords = ['penjualan kategori cmh'];
      let cmhLoc = null;

      // Find the section header
      for (let r = 0; r < grid.length; r++) {
          for (let c = 0; c < grid[r].length; c++) {
              if (cmhHeaderKeywords.some(k => (grid[r][c] || '').toLowerCase().includes(k))) {
                  cmhLoc = { r, c };
                  break;
              }
          }
          if (cmhLoc) break;
      }

      const rawProducts: SoldProduct[] = [];

      if (cmhLoc) {
          foundCols.push('Table: Penjualan Kategori CMH');
          let startRow = -1;
          let colMap = {
              article: -1,
              name: -1,
              qty: -1,
              price: -1,
              smt: -1,
              incentive: -1,
              material: -1
          };

          // Look for headers in the next few rows
          for (let i = 1; i <= 5; i++) {
              const r = cmhLoc.r + i;
              if (r >= grid.length) break;
              const row = grid[r].map(c => (c || '').toLowerCase().trim());

              // Check for key columns to identify the header row
              // Must contain 'nama product' or 'nama barang' AND ('smt' OR 'penjual' OR 'sales')
              const hasName = row.some(c => c.includes('nama product') || c.includes('nama barang'));
              const hasSMT = row.some(c => c.includes('smt') || c.includes('penjual') || c.includes('sales'));

              if (hasName || (row.includes('harga') && hasSMT)) {
                  startRow = r + 1;
                  
                  row.forEach((col, idx) => {
                      if (col.includes('article')) colMap.article = idx;
                      if (col.includes('nama product') || col.includes('nama barang')) colMap.name = idx;
                      if (col.includes('quantity') || col.includes('qty')) colMap.qty = idx;
                      if (col.includes('harga') || col.includes('price')) colMap.price = idx;
                      
                      // Update SMT detection to prioritize 'Penjual', then fallback to others
                      if (col.includes('penjual')) colMap.smt = idx; // Strongest match
                      else if ((col.includes('smt') || col.includes('sales')) && colMap.smt === -1) colMap.smt = idx; // Fallback
                      
                      if (col.includes('insentif')) colMap.incentive = idx;
                      if (col.includes('material') || col.includes('bahan')) colMap.material = idx;
                  });
                  break;
              }
          }

          if (startRow !== -1 && colMap.name !== -1 && colMap.price !== -1) {
              for (let r = startRow; r < grid.length; r++) {
                  const row = grid[r];
                  if (!row) break;

                  // Check if end of table (empty name or Total)
                  const nameVal = row[colMap.name];
                  if (!nameVal || nameVal.toLowerCase() === 'total' || nameVal.trim() === '') {
                      // Safety check: is it really empty?
                      if (!row[colMap.price] && !row[colMap.smt]) {
                           // Try looking ahead one row in case of blank line
                           if (r + 1 < grid.length) {
                               const nextRow = grid[r+1];
                               if (!nextRow[colMap.name]) break; 
                           } else {
                               break;
                           }
                           continue; 
                      }
                      continue;
                  }

                  // Extract Data
                  const rawName = nameVal.trim();
                  if (rawName === '#N/A') continue;
                  
                  const rawPrice = cleanCurrencyValue(row[colMap.price]);
                  const rawQty = colMap.qty !== -1 ? cleanCurrencyValue(row[colMap.qty]) : 1;
                  const quantity = rawQty > 0 ? rawQty : 1;
                  
                  const rawArticle = colMap.article !== -1 ? (row[colMap.article] || '').trim() : '';
                  
                  // SMT & Incentive
                  let rawSMT = colMap.smt !== -1 ? (row[colMap.smt] || '').trim() : '';
                  // Explicitly handle #N/A errors in SMT column
                  if (['#n/a', 'n/a', 'nan', '-', '0'].includes(rawSMT.toLowerCase())) rawSMT = '';

                  let rawIncentive = 0;
                  if (colMap.incentive !== -1) {
                      const incVal = row[colMap.incentive];
                      // Explicitly handle #N/A for Incentive to return 0
                      if (incVal && !['#n/a', 'n/a', 'nan'].includes(incVal.toLowerCase())) {
                          rawIncentive = cleanCurrencyValue(incVal);
                      }
                  }

                  // Material
                  let rawMaterial = colMap.material !== -1 ? (row[colMap.material] || '').trim() : '-';
                  if (['#n/a', 'n/a', 'nan', '0', ''].includes(rawMaterial.toLowerCase())) rawMaterial = '-';

                  // Sales Person Handling
                  let assignedId = undefined;
                  if (rawSMT) {
                       // Try to match with existing roster
                       let person = rosterMap.get(rawSMT.toLowerCase());
                       
                       // If not exact match, try fuzzy
                       if (!person) {
                           for (const [key, p] of rosterMap.entries()) {
                               if (isNameMatch(key, rawSMT)) {
                                   person = p;
                                   break;
                               }
                           }
                       }

                       // If still not found, CREATE NEW PERSON (e.g. Putri, Muhammad Dava)
                       if (!person) {
                           const newId = `SP-ADD-${Object.keys(rosterMap).length + 1}`;
                           person = {
                               id: newId,
                               name: rawSMT.toUpperCase(), // Normalize name
                               target: 0, // No target info for these likely
                               achieved: 0,
                               totalIncentive: 0,
                               lastUpdate: new Date().toISOString().split('T')[0],
                               salesLY: 0,
                               salesLMLY: 0,
                               cmh: { core: 0, medium: 0, high: 0 },
                               todaysInput: 0,
                               todaysIncentive: 0
                           };
                           
                           // Set target to average if available, or 0
                           if (globalTarget > 0) {
                               person.target = globalTarget / (rosterMap.size + 1);
                           }
                           
                           rosterMap.set(rawSMT.toLowerCase(), person);
                       }

                       assignedId = person.id;
                       if (rawIncentive > 0) {
                           person.todaysIncentive = (person.todaysIncentive || 0) + rawIncentive;
                       }
                  }

                  const { commodity, tier } = classifyProduct(rawName, rawPrice);

                  rawProducts.push({
                      id: `P-${r}`,
                      article: rawArticle,
                      name: rawName,
                      price: rawPrice,
                      quantity: quantity,
                      commodity,
                      tier,
                      incentive: rawIncentive,
                      salesPersonId: assignedId,
                      salesPersonName: rawSMT,
                      material: rawMaterial
                  });
              }
          }
      }

      // 5. MATCHING (AUTO-ASSIGNMENT)
      // Only run this for products that DO NOT have an SMT assigned (salesPersonId is undefined)
      const { updatedPeople, updatedProducts } = matchProductsToSalesPeople(Array.from(rosterMap.values()), rawProducts);
      
      updatedPeople.forEach(p => {
          rosterMap.set(p.name.toLowerCase(), p); 
      });

      // 6. HISTORY & AGGREGATION
      const today = new Date();
      const storageKey = `sales_history_${today.getFullYear()}_${today.getMonth()}`;
      let historyData: Record<string, Record<string, { achieved: number, incentive: number }>> = {};
      try { const s = localStorage.getItem(storageKey); if (s) historyData = JSON.parse(s); } catch(e){}

      rosterMap.forEach(p => {
          let hAch = 0;
          let hInc = 0;
          const todayKey = today.toISOString().split('T')[0];
          Object.keys(historyData).forEach(date => {
              if (date !== todayKey && historyData[date][p.id]) {
                  hAch += historyData[date][p.id].achieved || 0;
                  hInc += historyData[date][p.id].incentive || 0;
              }
          });
          p.achieved = hAch + (p.todaysInput || 0);
          p.totalIncentive = hInc + (p.todaysIncentive || 0);
      });

      setDetectedColumns(foundCols);
      const finalRoster = Array.from(rosterMap.values()).sort((a,b) => b.achieved - a.achieved);
      
      if (finalRoster.length > 0) {
          setSalesData(finalRoster);
          setSoldProducts(updatedProducts);
          setIsUsingMock(false);
          setLastSyncTime(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
          saveDailyCMH(updatedProducts);
      } else {
          throw new Error("Gagal membaca Data. Pastikan format tabel sesuai (Judul > Header > Data).");
      }

    } catch (error: any) {
      console.error(error);
      throw new Error(error.message || "Gagal memuat data sheet.");
    } finally {
      setIsDataLoading(false);
    }
  };

  const calculatedTotalTarget = salesData.reduce((acc, curr) => acc + curr.target, 0);
  // Use Global Target if parsed, otherwise fallback to sum
  const displayTotalTarget = globalTarget > 0 ? globalTarget : calculatedTotalTarget;

  const totalAchieved = salesData.reduce((acc, curr) => acc + curr.achieved, 0);
  const totalGap = displayTotalTarget - totalAchieved;
  const percentage = displayTotalTarget > 0 ? Math.round((totalAchieved / displayTotalTarget) * 100) : 0;

  const handleSelectPerson = async (person: ExtendedSalesPerson) => {
    setSelectedSalesPerson(person);
    setAiAdvice('');
    setIsEditingTarget(false);
    
    if (person.target > person.achieved) {
        setLoadingAdvice(true);
        const advice = await generateSalesAdvice(person, person.target - person.achieved);
        setAiAdvice(advice);
        setLoadingAdvice(false);
    }
  };

  const handleLogin = (e: React.FormEvent) => {
      e.preventDefault();
      if (passwordInput === 'admin123') {
          setIsSupervisor(true);
          setShowAuthModal(false);
          setPasswordInput('');
      } else {
          alert('Password salah!');
      }
  };

  const handleUpdateTarget = (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedSalesPerson) return;
      const newTarget = parseFloat(editTargetValue);
      if (!isNaN(newTarget)) {
          const updatedPerson = { ...selectedSalesPerson, target: newTarget };
          const updatedList = salesData.map(p => p.id === selectedSalesPerson.id ? updatedPerson : p);
          updatedList.sort((a, b) => b.achieved - a.achieved);
          setSalesData(updatedList);
          setSelectedSalesPerson(updatedPerson);
          setIsEditingTarget(false);
      }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 font-sans text-slate-900">
      <DataSourceConfig 
        isOpen={isConfigOpen} 
        onClose={() => setIsConfigOpen(false)} 
        onLoadData={handleLoadSheetData}
        detectedColumns={detectedColumns}
      />

      {/* Auth Modal */}
      {showAuthModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <form onSubmit={handleLogin} className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-sm ring-1 ring-black/5">
                  <div className="flex flex-col items-center mb-6">
                      <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center mb-3">
                          <Lock className="w-6 h-6 text-indigo-600" />
                      </div>
                      <h3 className="font-bold text-xl text-slate-800">Akses Supervisor</h3>
                      <p className="text-sm text-slate-500 mt-1 text-center">Masukkan kode otorisasi untuk membuka fitur manajemen department.</p>
                  </div>
                  
                  <input 
                    type="password" 
                    placeholder="Masukkan Password" 
                    className="w-full border border-slate-300 p-3 rounded-lg mb-4 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                    value={passwordInput}
                    onChange={e => setPasswordInput(e.target.value)}
                    autoFocus
                  />
                  <div className="flex justify-end gap-3">
                      <button type="button" onClick={() => setShowAuthModal(false)} className="px-5 py-2.5 text-slate-600 hover:bg-slate-50 rounded-lg transition-colors text-sm font-medium">Batal</button>
                      <button type="submit" className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-lg shadow-indigo-200 transition-all text-sm font-medium">Buka Akses</button>
                  </div>
              </form>
          </div>
      )}

      {/* Time Settings Modal */}
      {showTimeSettings && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
              <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm ring-1 ring-black/5">
                  <div className="flex items-center gap-3 mb-5 border-b border-slate-100 pb-4">
                     <div className="p-2 bg-indigo-50 rounded-lg">
                        <Calendar className="w-5 h-5 text-indigo-600" />
                     </div>
                     <h3 className="font-bold text-lg text-slate-800">Pengaturan Kalender</h3>
                  </div>
                  
                  <div className="space-y-4">
                      <div className="p-3 bg-blue-50 text-blue-800 text-xs rounded-lg mb-4 leading-relaxed border border-blue-100">
                          Sistem otomatis mendeteksi hari berdasarkan kalender berjalan. Anda dapat menyesuaikannya jika diperlukan (misal: libur panjang).
                      </div>
                      <div>
                          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Total Hari Kerja (Bulan Ini)</label>
                          <input 
                            type="number" 
                            className="w-full border border-slate-300 p-2.5 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            value={timeConfig.totalWorkingDays}
                            onChange={e => setTimeConfig({...timeConfig, totalWorkingDays: Number(e.target.value)})}
                          />
                      </div>
                      <div>
                          <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Hari Berjalan (Current Day)</label>
                          <input 
                            type="number" 
                            className="w-full border border-slate-300 p-2.5 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                            value={timeConfig.daysElapsed}
                            onChange={e => setTimeConfig({...timeConfig, daysElapsed: Number(e.target.value)})}
                          />
                      </div>
                  </div>

                  <div className="flex justify-end gap-2 mt-8">
                      <button onClick={() => {
                          setShowTimeSettings(false)
                      }} className="w-full px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors">Simpan Pengaturan</button>
                  </div>
              </div>
          </div>
      )}

      {/* Navbar */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-18 py-3">
            <div className="flex items-center gap-4">
              <div className="bg-gradient-to-br from-indigo-600 to-violet-600 p-2.5 rounded-xl shadow-lg shadow-indigo-200">
                <LayoutDashboard className="w-5 h-5 text-white" />
              </div>
              <div className="flex flex-col justify-center">
                  <span className="font-bold text-lg text-slate-900 leading-tight hidden sm:block tracking-tight">Dining Command Center</span>
                  <span className="font-bold text-lg text-slate-900 leading-tight sm:hidden tracking-tight">Dining CMD</span>
                  <span className="text-[10px] text-slate-500 font-medium tracking-wide uppercase">Sales Performance Monitor</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
               {!isUsingMock && lastSyncTime && (
                   <div className="hidden md:flex items-center gap-2 text-xs font-medium text-slate-500 mr-2 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
                       <Clock className="w-3.5 h-3.5 text-slate-400" />
                       <span>Update: {lastSyncTime}</span>
                   </div>
               )}
               {isSupervisor ? (
                   <>
                       {!isUsingMock && (
                            <button 
                                onClick={commitTodayToHistory}
                                className="flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors shadow-sm"
                                title="Simpan data hari ini ke history agar tidak hilang saat sheet direset besok"
                            >
                                <Save className="w-4 h-4" />
                                <span className="hidden lg:inline">Simpan Data Harian</span>
                            </button>
                       )}
                       <button 
                         onClick={() => setShowTimeSettings(true)}
                         className="flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-violet-50 text-violet-700 rounded-lg hover:bg-violet-100 transition-colors border border-violet-100"
                       >
                           <Calendar className="w-4 h-4" />
                           <span className="hidden sm:inline">Kalender</span>
                       </button>
                       <button 
                         onClick={() => setIsSupervisor(false)}
                         className="p-2 text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors border border-indigo-100"
                         title="Logout Supervisor"
                       >
                           <Unlock className="w-5 h-5" />
                       </button>
                   </>
               ) : (
                   <button 
                     onClick={() => setShowAuthModal(true)}
                     className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-all shadow-sm"
                     title="Login Supervisor"
                   >
                       <Lock className="w-4 h-4" />
                       <span className="hidden sm:inline">Akses SPV</span>
                   </button>
               )}
               <button 
                onClick={() => setIsConfigOpen(true)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                title="Pengaturan Data"
               >
                 <Settings className="w-5 h-5" />
               </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header Section */}
        <div className="mb-8 flex flex-col md:flex-row md:justify-between md:items-end gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Dashboard Penjualan</h1>
                {isSupervisor && (
                    <div className="flex items-center gap-1.5 bg-violet-600 text-white text-[10px] uppercase font-bold px-2.5 py-1 rounded-full shadow-md shadow-violet-200">
                        <ShieldCheck className="w-3 h-3" />
                        <span>SPV Mode Active</span>
                    </div>
                )}
            </div>
            <p className="text-slate-500">Monitor pencapaian tim dan strategi pemenuhan target harian.</p>
          </div>
          {isUsingMock && (
             <button 
                onClick={() => setIsConfigOpen(true)}
                className="text-sm font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1 md:hidden"
             >
                <Settings className="w-3.5 h-3.5" />
                Hubungkan Data Sheet
             </button>
          )}
        </div>

        {/* Info Banner regarding Daily Save */}
        {!isUsingMock && isSupervisor && (
            <div className="mb-6 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3 text-sm text-amber-800">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                    <p className="font-bold">Penting: Simpan Data Harian</p>
                    <p className="text-xs mt-0.5 opacity-90">
                        Pastikan Anda menekan tombol <strong>Simpan Data Harian</strong> di pojok kanan atas sebelum data di Google Sheet dihapus/direset untuk hari esok. 
                        Data yang disimpan akan diakumulasikan secara otomatis.
                    </p>
                </div>
            </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <SummaryCard 
            title="Total Target" 
            value={`Rp ${displayTotalTarget.toLocaleString('id-ID')}`} 
            type="neutral" 
          />
          <SummaryCard 
            title="Pencapaian (Akumulasi)" 
            value={`Rp ${totalAchieved.toLocaleString('id-ID')}`} 
            subtitle={`${percentage}% dari Target`}
            type={percentage >= 100 ? 'positive' : 'warning'} 
          />
          <SummaryCard 
            title="Kekurangan (Gap)" 
            value={`Rp ${Math.max(0, totalGap).toLocaleString('id-ID')}`} 
            type={totalGap > 0 ? 'negative' : 'positive'} 
          />
           <SummaryCard 
            title="Tim Aktif" 
            value={salesData.length.toString()} 
            type="neutral"
            icon={<Users className="w-6 h-6" />} 
            subtitle="Sales Person"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Chart Section */}
          <div className="lg:col-span-2 space-y-8">
            {/* SMT List - Now Collapsible Folder Style */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div 
                    className="px-6 py-5 border-b border-slate-100 flex justify-between items-center bg-white cursor-pointer hover:bg-slate-50 transition-colors group select-none"
                    onClick={() => setIsTeamListExpanded(!isTeamListExpanded)}
                >
                    <div className="flex items-center gap-4">
                        <div className={`p-2.5 rounded-xl transition-colors duration-300 ${isTeamListExpanded ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200'}`}>
                            {isTeamListExpanded ? <FolderOpen size={24} /> : <Folder size={24} />}
                        </div>
                        <div className="flex flex-col">
                            <h3 className="font-bold text-lg text-slate-800">Detail Tim (SMT)</h3>
                            <p className="text-[10px] text-slate-400 font-medium">
                                {isTeamListExpanded ? 'Menampilkan detail perorangan' : `${salesData.length} Personil Terdaftar • Klik untuk membuka`}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        {/* Status / Toggle Icon */}
                         {!isTeamListExpanded && (
                             <span className="hidden sm:inline-block text-xs font-medium text-slate-400 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-100">
                                 {salesData.length} Items Hidden
                             </span>
                         )}
                        {isTeamListExpanded ? <ChevronUp className="text-slate-400" /> : <ChevronDown className="text-slate-400" />}
                    </div>
                </div>

                {/* Expanded Content */}
                {isTeamListExpanded && (
                    <div className="animate-in slide-in-from-top-2 duration-300">
                        {/* Refresh Control Row (Only visible when expanded) */}
                        <div className="px-6 py-2 bg-slate-50/50 flex justify-end items-center border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                {isDataLoading && <span className="text-xs font-medium text-slate-400 animate-pulse">Syncing...</span>}
                                {!isUsingMock && (
                                    <button 
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            const url = localStorage.getItem('dining_dashboard_sheet_url');
                                            if(url) handleLoadSheetData(url);
                                        }}
                                        className={`p-2 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-all ${isDataLoading ? 'animate-spin text-indigo-600' : ''}`}
                                        title="Refresh Data Sekarang"
                                    >
                                        <RefreshCw className="w-4 h-4" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="divide-y divide-slate-50 max-h-[600px] overflow-y-auto">
                            {salesData.map((person) => {
                                const personPercentage = person.target > 0 ? Math.round((person.achieved / person.target) * 100) : 0;
                                const isSelected = selectedSalesPerson?.id === person.id;
                                
                                return (
                                    <button 
                                        key={person.id}
                                        onClick={() => handleSelectPerson(person)}
                                        className={`w-full px-6 py-4 flex items-center justify-between hover:bg-slate-50 transition-all text-left group ${isSelected ? 'bg-indigo-50/60 hover:bg-indigo-50/80 ring-1 ring-inset ring-indigo-200' : ''}`}
                                    >
                                        <div className="flex items-center gap-5">
                                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 transition-transform group-hover:scale-105 shadow-sm ${personPercentage >= 100 ? 'bg-gradient-to-br from-emerald-100 to-green-200 text-emerald-700' : 'bg-white border border-slate-200 text-slate-600'}`}>
                                                {person.name.split(' ').map(n => n[0]).join('')}
                                            </div>
                                            <div>
                                                <p className="font-semibold text-slate-900 text-base">{person.name}</p>
                                                <div className="flex items-center gap-3 mt-1.5">
                                                    <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                                                        <div 
                                                            className={`h-full rounded-full transition-all duration-1000 ${personPercentage >= 100 ? 'bg-emerald-500' : 'bg-indigo-500'}`} 
                                                            style={{ width: `${Math.min(100, personPercentage)}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-xs font-medium text-slate-500">{personPercentage}%</span>
                                                </div>
                                                {person.todaysInput !== undefined && person.todaysInput > 0 && (
                                                    <div className="flex items-center gap-1 mt-1 text-[10px] text-indigo-500 bg-indigo-50 w-fit px-1.5 py-0.5 rounded">
                                                        <History className="w-3 h-3" />
                                                        <span>Input Hari Ini: Rp {person.todaysInput.toLocaleString('id-ID')}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-bold text-slate-900">Rp {person.achieved.toLocaleString('id-ID')}</p>
                                            <p className="text-xs text-slate-500 mt-0.5">Target: Rp {person.target.toLocaleString('id-ID')}</p>
                                            {person.totalIncentive > 0 && (
                                                <p className="text-[10px] text-emerald-600 font-medium mt-1 flex items-center justify-end gap-0.5">
                                                    <Coins className="w-3 h-3" />
                                                    <span>Inc: Rp {person.totalIncentive.toLocaleString('id-ID')}</span>
                                                </p>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
          </div>

          {/* Sidebar / Detail Panel */}
          <div className="lg:col-span-1">
            {selectedSalesPerson ? (
              <div className="sticky top-28 space-y-6 animate-in slide-in-from-right-4 duration-300">
                <div className="bg-white p-6 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 relative overflow-hidden">
                   <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500"></div>
                   
                   <div className="flex justify-between items-start mb-6 mt-2">
                        <div className="flex-1">
                            <h2 className="text-xl font-bold text-slate-900 truncate">{selectedSalesPerson.name}</h2>
                            <p className="text-sm text-slate-500">Individual Performance</p>
                        </div>
                        <button 
                            onClick={() => setSelectedSalesPerson(null)} 
                            className="p-1.5 hover:bg-slate-100 rounded-full text-slate-400 transition-colors"
                            title="Tutup"
                        >
                            <X className="w-5 h-5" />
                        </button>
                   </div>
                   
                   <div className="space-y-4 mb-6 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500 font-medium">Target Bulan Ini</span>
                            {isEditingTarget ? (
                                <form onSubmit={handleUpdateTarget} className="flex gap-1">
                                    <input 
                                      type="number" 
                                      className="w-28 text-right border rounded px-1 text-sm focus:ring-1 focus:ring-indigo-500"
                                      value={editTargetValue}
                                      onChange={e => setEditTargetValue(e.target.value)}
                                      autoFocus
                                    />
                                    <button type="submit" className="text-emerald-600 bg-emerald-50 p-1 rounded hover:bg-emerald-100"><Check className="w-3 h-3" /></button>
                                </form>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-900">
                                        Rp {selectedSalesPerson.target.toLocaleString('id-ID')}
                                    </span>
                                    {isSupervisor && (
                                        <button 
                                          onClick={() => {
                                              setEditTargetValue(selectedSalesPerson.target.toString());
                                              setIsEditingTarget(true);
                                          }}
                                          className="text-slate-400 hover:text-indigo-600 transition-colors"
                                        >
                                            <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-500 font-medium">Pencapaian (Total)</span>
                            <span className="font-bold text-indigo-600">
                                Rp {selectedSalesPerson.achieved.toLocaleString('id-ID')}
                            </span>
                        </div>
                         {selectedSalesPerson.totalIncentive > 0 && (
                             <div className="flex justify-between text-sm bg-emerald-100/50 p-2 -mx-2 rounded-lg">
                                <span className="text-emerald-800 font-medium flex items-center gap-1.5">
                                    <Coins className="w-4 h-4" /> Total Insentif
                                </span>
                                <span className="font-bold text-emerald-700">
                                    Rp {selectedSalesPerson.totalIncentive.toLocaleString('id-ID')}
                                </span>
                            </div>
                        )}
                        {selectedSalesPerson.todaysInput !== undefined && selectedSalesPerson.todaysInput > 0 && (
                             <div className="flex justify-between text-xs text-indigo-400">
                                <span>Input Sheet Hari Ini</span>
                                <span>+ Rp {selectedSalesPerson.todaysInput.toLocaleString('id-ID')}</span>
                            </div>
                        )}
                        <div className="flex justify-between text-sm pt-3 border-t border-slate-200/60">
                            <span className="text-slate-500 font-medium">Kekurangan</span>
                            <span className="font-bold text-rose-600">
                                {selectedSalesPerson.target > selectedSalesPerson.achieved 
                                    ? `Rp ${(selectedSalesPerson.target - selectedSalesPerson.achieved).toLocaleString('id-ID')}`
                                    : 'Rp 0'}
                            </span>
                        </div>
                   </div>

                    <TargetPacingCard 
                        target={selectedSalesPerson.target} 
                        achieved={selectedSalesPerson.achieved}
                        config={timeConfig}
                        isSupervisor={isSupervisor}
                        salesPersonName={selectedSalesPerson.name}
                    />
                    
                    {selectedSalesPerson.target > selectedSalesPerson.achieved && (
                        <GapCalculator gapAmount={selectedSalesPerson.target - selectedSalesPerson.achieved} />
                    )}

                   {selectedSalesPerson.target > selectedSalesPerson.achieved && (
                       <div className="mt-6">
                           <div className="flex items-center gap-2 mb-3">
                                <BrainCircuit className="w-5 h-5 text-violet-600" />
                                <h3 className="font-bold text-slate-800 text-sm">AI Smart Advisor</h3>
                           </div>
                           
                           {loadingAdvice ? (
                               <div className="space-y-3 p-4 border border-slate-100 rounded-xl">
                                   <div className="h-2 bg-slate-100 rounded w-full animate-pulse"></div>
                                   <div className="h-2 bg-slate-100 rounded w-5/6 animate-pulse"></div>
                                   <div className="h-2 bg-slate-100 rounded w-4/6 animate-pulse"></div>
                               </div>
                           ) : (
                               <div className="bg-gradient-to-br from-violet-50 to-purple-50 p-5 rounded-xl text-sm text-slate-700 leading-relaxed border border-violet-100 shadow-sm relative">
                                   <div className="absolute top-0 right-0 p-1.5 opacity-10">
                                       <BrainCircuit className="w-12 h-12" />
                                   </div>
                                   {aiAdvice ? aiAdvice : "Pilih strategi di atas untuk melihat saran."}
                               </div>
                           )}
                       </div>
                   )}
                </div>
              </div>
            ) : (
              // DEPARTMENT OVERVIEW (Default when no person selected)
              isSupervisor ? (
              <div className="sticky top-28 space-y-6 animate-in fade-in duration-500">
                <div className="bg-white p-6 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 relative overflow-hidden">
                   <div className="absolute top-0 left-0 w-full h-1.5 bg-slate-800"></div>
                   
                   <div className="flex items-center gap-3 mb-6 mt-2">
                        <div className="p-2 bg-slate-100 rounded-lg">
                            <Users className="w-5 h-5 text-slate-700" />
                        </div>
                        <h2 className="text-lg font-bold text-slate-900">Total Department</h2>
                   </div>
                   
                   <div className="space-y-4 mb-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-500 font-medium">Department Target</span>
                            <span className="font-bold text-slate-900">Rp {displayTotalTarget.toLocaleString('id-ID')}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                            <span className="text-slate-500 font-medium">Total Achieved</span>
                            <span className="font-bold text-indigo-600">Rp {totalAchieved.toLocaleString('id-ID')}</span>
                        </div>
                        <div className="flex justify-between text-sm pt-3 border-t border-slate-200">
                            <span className="text-slate-500 font-medium">Total Gap</span>
                            <span className="font-bold text-rose-600">
                                {totalGap > 0 ? `Rp ${totalGap.toLocaleString('id-ID')}` : 'Achieved!'}
                            </span>
                        </div>
                   </div>
                    
                   {/* NEW SPV ANALYTICS DASHBOARD with SoldProducts Data */}
                   <SPVDashboard 
                      data={salesData} 
                      soldProducts={soldProducts}
                      totalTarget={displayTotalTarget} 
                      totalAchieved={totalAchieved}
                      departmentStats={departmentStats}
                      accumulatedCMH={accumulatedCMH}
                   />

                   <div className="mt-6 pt-6 border-t border-slate-100">
                       <TargetPacingCard 
                            target={displayTotalTarget} 
                            achieved={totalAchieved}
                            config={timeConfig}
                            isSupervisor={isSupervisor}
                            salesPersonName={null}
                        />
                   </div>

                   <div className="mt-6 p-4 bg-indigo-50/50 rounded-xl text-xs text-indigo-600 border border-indigo-100">
                      <div className="flex gap-3">
                          <ChevronRight className="w-4 h-4 shrink-0 mt-0.5" />
                          <p>Pilih salah satu <strong>Sales Person</strong> dari daftar di kiri untuk melihat detail individu dan strategi perbaikan personal.</p>
                      </div>
                   </div>
                </div>
              </div>
              ) : (
                  <div className="sticky top-28">
                     <SMTSalesTable products={soldProducts} />
                 </div>
              )
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

export default App;
