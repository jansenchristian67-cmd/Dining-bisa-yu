import { ProductDef, Commodity, Tier } from './types';

// Based on user prompt. 
// Note: Prompt had identical ranges for Core and Medium. 
// I have adjusted Medium slightly to be logical "middle" ground for the calculator functionality, 
// while keeping Core and High exactly as specified or inferred averages.

export const PRODUCT_CATALOG: ProductDef[] = [
  // CORE
  {
    commodity: Commodity.Chair,
    tier: Tier.Core,
    minPrice: 300000,
    maxPrice: 700000,
    avgPrice: 500000
  },
  {
    commodity: Commodity.Table,
    tier: Tier.Core,
    minPrice: 1500000,
    maxPrice: 2500000,
    avgPrice: 2000000
  },
  {
    commodity: Commodity.DiningSet,
    tier: Tier.Core,
    minPrice: 3000000,
    maxPrice: 5000000,
    avgPrice: 4000000
  },
  // MEDIUM (Interpolated/Estimated based on business logic since prompt was ambiguous)
  {
    commodity: Commodity.Chair,
    tier: Tier.Medium,
    minPrice: 700000,
    maxPrice: 1000000,
    avgPrice: 850000
  },
  {
    commodity: Commodity.Table,
    tier: Tier.Medium,
    minPrice: 2500000,
    maxPrice: 4000000,
    avgPrice: 3250000
  },
  {
    commodity: Commodity.DiningSet,
    tier: Tier.Medium,
    minPrice: 5000000,
    maxPrice: 8000000,
    avgPrice: 6500000
  },
  // HIGH
  {
    commodity: Commodity.Chair,
    tier: Tier.High,
    minPrice: 800000,
    maxPrice: 1400000,
    avgPrice: 1100000
  },
  {
    commodity: Commodity.Table,
    tier: Tier.High,
    minPrice: 4000000,
    maxPrice: 9000000,
    avgPrice: 6500000
  },
  {
    commodity: Commodity.DiningSet,
    tier: Tier.High,
    minPrice: 5000000,
    maxPrice: 9000000,
    avgPrice: 7000000
  }
];

export const MOCK_DATA = [
  { id: 'S01', name: 'Andi Saputra', target: 150000000, achieved: 125000000, lastUpdate: '2023-10-25' },
  { id: 'S02', name: 'Budi Santoso', target: 150000000, achieved: 65000000, lastUpdate: '2023-10-25' },
  { id: 'S03', name: 'Citra Lestari', target: 120000000, achieved: 118000000, lastUpdate: '2023-10-25' },
  { id: 'S04', name: 'Dewi Anggraini', target: 120000000, achieved: 45000000, lastUpdate: '2023-10-25' },
  { id: 'S05', name: 'Eko Prasetyo', target: 100000000, achieved: 95000000, lastUpdate: '2023-10-25' },
];
