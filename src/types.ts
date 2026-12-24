export type ReleaseChannel = 'regular' | 'pb' | 'gundam_base' | 'other_limited';
export type CurrencyType = 'HKD' | 'RMB';

export interface Kit {
  id: string;
  code: string;
  nameEn: string;
  nameZh: string;
  nameJp?: string;
  imgSrc: string;
  imgHigh: string;
  href?: string;
  series: string;
  seriesZh: string;
  year: number;
  priceYen: number;
  tags: string[];
  grade:
    | 'MG'
    | 'MGEX'
    | 'MGSD'
    | 'RG'
    | 'HG'
    | 'RE/100'
    | 'FM'
    | 'FRS'
    | 'METAL BUILD'
    | '超合金魂'
    | '超合金'
    | 'GUNDAM FIX FIGURATION METAL COMPOSITE'
    | string;
  brand?: string;
  releaseDate?: string;
  channel?: ReleaseChannel;
}

export interface CollectionData {
  owned: string[];
  built: string[];
  wishlist: string[];
  notes: Record<string, string>;
  ratings: Record<string, number>;
  builtDates: Record<string, string>;
  builtImages: Record<string, string>;
  purchaseDates: Record<string, string>;
  purchasePlaces: Record<string, string>;
  purchasePrices: Record<string, number>;
  purchaseCurrencies: Record<string, CurrencyType>;
  hasDecals: Record<string, boolean>;
  kitOverrides: Record<string, Partial<Kit>>;
  customKits: Kit[];
  hiddenKits: string[];
  hkdPerRmb: number;
  updatedAt?: number;
}

export const emptyCollection = (): CollectionData => ({
  owned: [],
  built: [],
  wishlist: [],
  notes: {},
  ratings: {},
  builtDates: {},
  builtImages: {},
  purchaseDates: {},
  purchasePlaces: {},
  purchasePrices: {},
  purchaseCurrencies: {},
  hasDecals: {},
  kitOverrides: {},
  customKits: [],
  hiddenKits: [],
  hkdPerRmb: 1.08,
  updatedAt: 0,
});
