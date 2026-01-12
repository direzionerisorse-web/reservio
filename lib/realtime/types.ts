// lib/realtime/types.ts

export interface CockpitLiveSnapshot {
  generatedAt: string;
  generatedAtHuman: string;
  date: string;
  weekdayLabel: string;

  global: any;
  slots: any[];
  waitingList: any[];

  tableSummary: any;
  liveTables: CockpitTableItem[];

  checkins: any;

  history7d: CockpitHistoryPoint[];

  areaBreakdown: any[];
  channelBreakdown: any[];
  arrivalTimeline: any[];

  areaBreakdownSimple: any[];
  channelBreakdownSimple: any[];
  checkinFeed: any[];
  alerts: any[];

  serviceQueue: CockpitServiceQueueItem[];
}

export interface CockpitTableItem {
  id: string;
  table_number: number;
  status?: string;
  capacity?: number;
  guests_count?: number;
  minutesOccupied?: number;
  check_in_time?: string | null;
  estimated_check_out?: string | null;

  fully_seated?: boolean;
  fully_seated_at?: string | null;
}

export interface CockpitHistoryPoint {
  label: string;
  totalPax: number;
  arrivedPax: number;
  noShowPax: number;
}

export interface CockpitArrivalTimelineItem {
  id: string;
  checkInTime: string;
  reservationTime: string;
  name?: string | null;
  tableNumber?: number | null;
  seatingStatus?: "partial" | "full" | null;
}

export interface CockpitServiceQueueItem {
  tableId: string;
  tableNumber: number;
  name?: string | null;
  pax?: number | null;
  fullySeatedAt: string;
  waitingMinutes: number;
}
