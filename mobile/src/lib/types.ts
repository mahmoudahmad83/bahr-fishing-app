// Mirrors the API's JSON. Speeds are km/h, heights metres, temperatures °C, times ISO strings in UTC.

export type SpotType = 'shore' | 'pier' | 'boat';
export type WindRelation = 'none' | 'onshore' | 'offshore' | 'cross';

export interface Me {
  email: string;
  displayName: string;
  language: 'ar' | 'en';
  units: 'kmh' | 'knots';
  maxWindKmh: number;
  maxWaveM: number;
}

export interface Spot {
  id: string;
  name: string;
  lat: number;
  lon: number;
  type: SpotType;
  shoreFacingDeg: number | null;
  isPrivate: boolean;
  notes: string | null;
  isMine: boolean;
  ownerName: string | null;
}

export type SaveSpot = Omit<Spot, 'id' | 'isMine' | 'ownerName'>;

export interface HourlyPoint {
  time: string;
  airTempC: number | null;
  pressureHpa: number | null;
  windKmh: number | null;
  windFromDeg: number | null;
  gustKmh: number | null;
  precipMm: number | null;
  cloudPct: number | null;
  waveM: number | null;
  waveFromDeg: number | null;
  wavePeriodS: number | null;
  swellM: number | null;
  swellFromDeg: number | null;
  swellPeriodS: number | null;
  seaTempC: number | null;
  seaLevelM: number | null;
  currentKmh: number | null;
  currentToDeg: number | null;
}

export interface Reason {
  code: string;
  kind: 'good' | 'bad' | 'info';
  values?: Record<string, number> | null;
}

export interface ScoredHour {
  hour: HourlyPoint;
  windRelation: WindRelation;
  pressureChange3h: number | null;
  overLimit: boolean;
  score: number;
  reasons: Reason[];
}

export interface FishingWindow {
  start: string;
  end: string;
  score: number;
  reasons: Reason[];
}

export interface DayOutlook {
  date: string;
  /** 1 = today. */
  dayNumber: number;
  /** Days 1 to 3 are "firm"; later days are "early" guesses that may change. */
  confidence: 'firm' | 'early';
  sunrise: string | null;
  sunset: string | null;
  bestScore: number;
  bestHour: string | null;
  windows: FishingWindow[];
}

export interface Conditions {
  spot: Spot;
  cellId: string;
  fetchedAt: string;
  stale: boolean;
  limits: { maxWindKmh: number; maxWaveM: number };
  now: ScoredHour | null;
  hours: ScoredHour[];
  days: DayOutlook[];
  attribution: string;
}

export interface SpeciesItem {
  id: number;
  nameEn: string;
  nameAr: string;
  scientificName: string | null;
}

export interface Catch {
  id: string;
  spotId: string | null;
  spotName: string | null;
  caughtAt: string;
  lat: number;
  lon: number;
  speciesId: number | null;
  speciesEn: string | null;
  speciesAr: string | null;
  lengthCm: number | null;
  weightKg: number | null;
  baitOrMethod: string | null;
  released: boolean;
  hasPhoto: boolean;
  notes: string | null;
  conditions: ScoredHour | null;
}

export interface SaveCatch {
  spotId: string | null;
  caughtAt: string | null;
  lat: number | null;
  lon: number | null;
  speciesId: number | null;
  lengthCm: number | null;
  weightKg: number | null;
  baitOrMethod: string | null;
  released: boolean;
  notes: string | null;
}
