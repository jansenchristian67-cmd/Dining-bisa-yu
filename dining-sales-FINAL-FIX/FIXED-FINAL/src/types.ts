
export enum Commodity {
  Chair = 'Chair',
  Table = 'Table',
  DiningSet = 'Dining Set'
}

export enum Tier {
  Core = 'Core',
  Medium = 'Medium',
  High = 'High'
}

export interface ProductDef {
  commodity: Commodity;
  tier: Tier;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
}

export interface CMHBreakdown {
  core: number;
  medium: number;
  high: number;
}

export interface SoldProduct {
  id: string;
  article?: string; // New: Article Number / SKU
  name: string;
  price: number;
  quantity: number; // Added Qty
  commodity: Commodity;
  tier: Tier;
  incentive: number; // Restored: Read directly from sheet
  salesPersonId?: string; // To link product to person for logic/stats
  salesPersonName?: string; // New: Raw name from sheet for display
  date?: string; // Optional, if date column exists
  material?: string; // New: Product Material
}

export interface SalesPerson {
  id: string;
  name: string;
  target: number;
  achieved: number;
  totalIncentive: number; // Restored: Aggregate from sheet
  lastUpdate: string;
  // New Analytics Fields
  salesLY: number; // Last Year (Same Month)
  salesLMLY: number; // Last Month of Last Year
  cmh: CMHBreakdown;
  cmhLY?: CMHBreakdown; // CMH Last Year (Optional comparison)
}

export interface DashboardState {
  salesPeople: SalesPerson[];
  departmentTarget: number;
  lastSync: string;
}

export interface TimeConfig {
  month: number; // 0-11
  year: number;
  totalWorkingDays: number;
  daysElapsed: number;
}
