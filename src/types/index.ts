export interface Facility {
  id: string;
  name: string;
  type: string;
  capacity: number;
  duration: number;
  height_limit: number;
  status: string;
  area: string;
  x_position: number;
  y_position: number;
  total_runs: number;
  total_runtime: number;
  last_maintenance_date?: string;
  next_maintenance_date?: string;
  queue_length?: number;
  wait_time?: number;
  current_visitors?: number;
}

export interface OperationPlan {
  id: string;
  date: string;
  facility_id: string;
  facility_name: string;
  area: string;
  start_time: string;
  end_time: string;
  shifts: number;
  estimated_visitors: number;
  status: string;
}

export interface RealTimeTraffic {
  id: string;
  facility_id: string;
  facility_name: string;
  timestamp: string;
  queue_length: number;
  wait_time: number;
  current_visitors: number;
  area: string;
}

export interface FastPassStrategy {
  id: string;
  facility_id: string;
  facility_name: string;
  enabled: number;
  max_passes_per_hour: number;
  min_wait_time_threshold: number;
  current_allocated: number;
  last_updated: string;
}

export interface MaintenanceOrder {
  id: string;
  facility_id: string;
  facility_name: string;
  type: string;
  priority: string;
  description: string;
  assigned_team?: string;
  status: string;
  parts_needed?: string;
  estimated_duration?: number;
  created_at: string;
  completed_at?: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  min_stock: number;
  unit: string;
  last_updated: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  skills: string;
  max_hours_per_week: number;
  current_hours: number;
  status: string;
}

export interface Schedule {
  id: string;
  employee_id: string;
  employee_name: string;
  role: string;
  date: string;
  shift_type: string;
  start_time: string;
  end_time: string;
  area?: string;
  facility_id?: string;
  facility_name?: string;
}

export interface ShiftChangeRequest {
  id: string;
  employee_id: string;
  employee_name: string;
  original_schedule_id?: string;
  request_date: string;
  requested_shift?: string;
  reason?: string;
  status: string;
  approver_id?: string;
  created_at: string;
}

export interface SafetyMonitoring {
  id: string;
  facility_id: string;
  facility_name: string;
  timestamp: string;
  rotation_speed?: number;
  current?: number;
  temperature?: number;
  vibration?: number;
  status: string;
}

export interface Alert {
  id: string;
  type: string;
  level: string;
  source: string;
  message: string;
  status: string;
  created_at: string;
  resolved_at?: string;
  resolved_by?: string;
}

export interface Ticket {
  id: string;
  type: string;
  name: string;
  price: number;
  total_stock: number;
  sold_count: number;
  valid_days: number;
  description?: string;
  created_at: string;
}

export interface Statistic {
  id: string;
  date: string;
  facility_id?: string;
  area?: string;
  total_visitors: number;
  avg_wait_time: number;
  utilization_rate: number;
  revenue: number;
  period: string;
}

export interface WeatherForecast {
  id: string;
  date: string;
  condition: string;
  temperature_min: number;
  temperature_max: number;
  precipitation: number;
  wind_speed: number;
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
  type: string;
}

export interface HistoricalTraffic {
  id: string;
  date: string;
  hour: number;
  facility_id?: string;
  area?: string;
  visitor_count: number;
}

export interface MapArea {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}

export interface MapData {
  facilities: Facility[];
  areas: MapArea[];
}

declare global {
  interface Window {
    electronAPI: {
      getFacilities: () => Promise<Facility[]>;
      addFacility: (data: Partial<Facility>) => Promise<Facility>;
      updateFacility: (id: string, data: Partial<Facility>) => Promise<{ success: boolean }>;
      deleteFacility: (id: string) => Promise<{ success: boolean }>;
      
      getOperationPlans: (date?: string) => Promise<OperationPlan[]>;
      generateOperationPlan: (date: string) => Promise<{ success: boolean; generated: number }>;
      
      getRealTimeTraffic: () => Promise<RealTimeTraffic[]>;
      updateTraffic: (data: any) => Promise<{ success: boolean }>;
      getFastPassStrategy: () => Promise<FastPassStrategy[]>;
      updateFastPassStrategy: (data: any) => Promise<{ success: boolean }>;
      
      getMaintenanceOrders: () => Promise<MaintenanceOrder[]>;
      createMaintenanceOrder: (data: any) => Promise<MaintenanceOrder>;
      updateMaintenanceOrder: (id: string, data: any) => Promise<{ success: boolean }>;
      getInventory: () => Promise<InventoryItem[]>;
      updateInventory: (id: string, data: any) => Promise<{ success: boolean }>;
      
      getEmployees: () => Promise<Employee[]>;
      getSchedules: (date?: string) => Promise<Schedule[]>;
      generateSchedule: (startDate: string, endDate: string) => Promise<{ success: boolean; generated: number }>;
      getShiftChangeRequests: () => Promise<ShiftChangeRequest[]>;
      createShiftChangeRequest: (data: any) => Promise<ShiftChangeRequest>;
      approveShiftChange: (id: string, approved: boolean) => Promise<{ success: boolean }>;
      
      getSafetyMonitoring: () => Promise<SafetyMonitoring[]>;
      updateSafetyMonitoring: (data: any) => Promise<{ success: boolean }>;
      getAlerts: () => Promise<Alert[]>;
      createAlert: (data: any) => Promise<Alert>;
      
      getTickets: () => Promise<Ticket[]>;
      updateTicket: (id: string, data: any) => Promise<{ success: boolean }>;
      generateQRCode: (ticketId: string) => Promise<{ qrCode: string; saleId: string }>;
      
      getStatistics: (params: any) => Promise<Statistic[]>;
      exportPDFReport: (params: any) => Promise<{ success: boolean; message: string }>;
      
      getMapData: () => Promise<MapData>;
      
      getWeatherForecast: () => Promise<WeatherForecast[]>;
      getHolidays: () => Promise<Holiday[]>;
      getHistoricalTraffic: (days: number) => Promise<HistoricalTraffic[]>;
    };
  }
}
