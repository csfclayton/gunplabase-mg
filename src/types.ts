export type ReleaseChannel = 'regular' | 'pb' | 'gundam_base' | 'other_limited';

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
  grade: 'MG' | 'RG' | 'HG' | string;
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
  hasDecals: Record<string, boolean>;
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
  hasDecals: {},
  updatedAt: 0,
});
