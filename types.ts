import type { PlantSpot } from './supabase/functions/push-reminders/weatherRules';
export type { PlantSpot } from './supabase/functions/push-reminders/weatherRules';

export interface GrowthEntry {
  id: string;
  date: string; // ISO date string
  height: number; // in cm
  notes?: string;
}

export interface Plant {
  id:string;
  name: string;
  nickname?: string;
  wateringFrequency: number; // in days
  sunlight: string; // e.g., 'Bright, indirect light'
  temperature: string; // e.g., '18-29°C'
  lastWatered: string; // ISO date string
  imageUrl: string;            // URL to show the photo (a temporary signed link from Supabase Storage)
  photoPath?: string;          // where the photo is stored in Supabase Storage
  wateringHistory: string[]; // Array of ISO date strings
  notes?: string; // User-specific notes
  growthHistory?: GrowthEntry[];

  // --- Peave V1: extra AI care profile (all optional so old saved plants still work) ---
  scientificName?: string;
  condition?: string;          // e.g. "Healthy, slight yellowing on lower leaves"
  placement?: string;          // where to keep it in the home
  companionPlants?: string[];  // plants that grow well next to it
  history?: string;            // short origin / background
  rotateEveryDays?: number;    // turn the pot so all sides get light
  repotEveryMonths?: number;   // move to a bigger pot
  addedAt?: string;            // ISO date the plant joined the garden
  lastRotated?: string;        // ISO date
  lastRepotted?: string;       // ISO date
  spot?: PlantSpot;            // where it lives: indoors, balcony (shade/sun), rooftop
}

// Everything the AI returns about a plant's care (used when adding a plant).
export interface PlantCareProfile {
  wateringFrequency: number;
  sunlight: string;
  temperature: string;
  scientificName?: string;
  placement?: string;
  companionPlants?: string[];
  history?: string;
  rotateEveryDays?: number;
  repotEveryMonths?: number;
}

// Result of "Identify with AI" on a photo.
export interface PlantIdentification extends PlantCareProfile {
  isPlant: boolean;
  name: string;
  confidence: number;   // 0-100
  condition: string;
  notPlantMessage?: string;
}

export type ReminderType = 'water' | 'rotate' | 'repot';

export interface Reminder {
  plantId: string;
  plantName: string;
  type: ReminderType;
  dueDate: Date;
  daysLeft: number;     // negative = overdue
  note?: string;        // weather advice, e.g. "37°C today: water a day early, in the evening"
  skip?: boolean;       // rain will water it today
}

export interface Nursery {
  id: string;
  name: string;
  lat: number;
  lon: number;
  distanceKm: number;
  address?: string;
  phone?: string;
  website?: string;
  openingHours?: string;
  kind: string;          // "Plant nursery", "Garden centre", "Florist"
}

export interface ExplorePlant {
  name: string;
  wiki?: string; // Wikipedia page for the photo, if it isn't the same as the name
  description: string;
  sunlight: string;
  watering: string;
  temperature: string;
  imageUrl: string;
}

export interface AiCareTip {
  isMatch: boolean;
  mismatchMessage?: string;
  tips?: string[];
}

export interface BoundingBox {
  x1: number; // top-left x (normalized 0-1)
  y1: number; // top-left y (normalized 0-1)
  x2: number; // bottom-right x (normalized 0-1)
  y2: number; // bottom-right y (normalized 0-1)
}

export interface AiHealthReport {
  isMatch: boolean;
  mismatchMessage?: string;
  healthScore?: number; // A score from 1-100
  overallAssessment?: string; // e.g., 'Healthy', 'Showing signs of stress'
  positiveSigns?: string[]; // e.g., ["Vibrant green leaves", "New growth is visible"]
  potentialIssues?: {
    issue: string; // e.g., "Yellowing Leaves"
    possibleCause: string; // e.g., "Overwatering or nutrient deficiency"
    boundingBox?: BoundingBox;
  }[];
  recommendations?: string[]; // Actionable recommendations
}


export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}
export type Page = 'dashboard' | 'explore' | 'nurseries' | 'plans' | 'settings' | 'payments';

// ---------- Payments (JazzCash / Raast, checked by the owner) ----------
export interface PaymentOverview {
  enabled: boolean;
  accountKind: 'till' | 'mobile';
  accountNumber: string;
  accountTitle: string;
  expiresAt: string | null; // when the paid plan ends
  latest: {
    id: string;
    planId: string;
    period: 'month' | 'year';
    amountPkr: number;
    transactionId: string;
    status: 'pending' | 'approved' | 'rejected';
    note: string | null;
    createdAt: string;
  } | null;
  isAdmin: boolean;
  waiting: number; // payments the owner still has to check
}

export interface AdminPayment {
  id: string;
  name: string | null;
  email: string | null;
  planId: string;
  period: 'month' | 'year';
  amountPkr: number;
  transactionId: string;
  status: 'pending' | 'approved' | 'rejected';
  note: string | null;
  createdAt: string;
  decidedAt: string | null;
  planUntil: string | null;
}

// ---------- Plans (Free / Plus / Pro) ----------
export interface Plan {
  id: string;
  name: string;
  pricePkr: number;
  yearlyPricePkr?: number;
  plantLimit: number | null; // null = unlimited
  monthlyScans: number;
  monthlyHealthChecks?: number | null; // null = no separate limit
  features: string[];
}

export interface PlanStatus {
  plan: Plan;
  plans: Plan[];
  scansUsedThisMonth: number;
  healthChecksUsedThisMonth?: number;
  waitlistPlanId: string | null;
}

// ---------- Plant pages (Explore → tap a plant) ----------

export interface PlantGuide {
  isPlant: boolean;
  scientificName?: string;
  otherNames?: string[];
  family?: string;
  origin?: string;
  overview?: string;
  difficulty?: string;
  petSafety?: string;
  light?: string;
  watering?: string;
  seasons?: { summer?: string; monsoon?: string; winter?: string };
  soilAndPot?: string;
  waterQuality?: string;
  commonProblems?: { problem: string; cause: string; fix: string }[];
  propagation?: string;
  tips?: string[];
  funFacts?: string[];
}

export interface PlantPageData {
  name: string;
  notAPlant?: boolean;
  guide?: PlantGuide | null;
  guideError?: string | null;
  guideUpdatedAt?: string | null;
  wiki?: { title: string; extract: string; url: string; image: string | null } | null;
}
