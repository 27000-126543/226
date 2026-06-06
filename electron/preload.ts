import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  getFacilities: () => ipcRenderer.invoke('get-facilities'),
  addFacility: (data: any) => ipcRenderer.invoke('add-facility', data),
  updateFacility: (id: string, data: any) => ipcRenderer.invoke('update-facility', id, data),
  deleteFacility: (id: string) => ipcRenderer.invoke('delete-facility', id),
  
  getOperationPlans: (date?: string) => ipcRenderer.invoke('get-operation-plans', date),
  generateOperationPlan: (date: string) => ipcRenderer.invoke('generate-operation-plan', date),
  
  getRealTimeTraffic: () => ipcRenderer.invoke('get-real-time-traffic'),
  updateTraffic: (data: any) => ipcRenderer.invoke('update-traffic', data),
  getFastPassStrategy: () => ipcRenderer.invoke('get-fast-pass-strategy'),
  updateFastPassStrategy: (data: any) => ipcRenderer.invoke('update-fast-pass-strategy', data),
  
  getMaintenanceOrders: () => ipcRenderer.invoke('get-maintenance-orders'),
  createMaintenanceOrder: (data: any) => ipcRenderer.invoke('create-maintenance-order', data),
  updateMaintenanceOrder: (id: string, data: any) => ipcRenderer.invoke('update-maintenance-order', id, data),
  getInventory: () => ipcRenderer.invoke('get-inventory'),
  updateInventory: (id: string, data: any) => ipcRenderer.invoke('update-inventory', id, data),
  
  getEmployees: () => ipcRenderer.invoke('get-employees'),
  getSchedules: (date?: string) => ipcRenderer.invoke('get-schedules', date),
  generateSchedule: (startDate: string, endDate: string) => ipcRenderer.invoke('generate-schedule', startDate, endDate),
  getShiftChangeRequests: () => ipcRenderer.invoke('get-shift-change-requests'),
  createShiftChangeRequest: (data: any) => ipcRenderer.invoke('create-shift-change-request', data),
  approveShiftChange: (id: string, approved: boolean) => ipcRenderer.invoke('approve-shift-change', id, approved),
  
  getSafetyMonitoring: () => ipcRenderer.invoke('get-safety-monitoring'),
  updateSafetyMonitoring: (data: any) => ipcRenderer.invoke('update-safety-monitoring', data),
  getAlerts: () => ipcRenderer.invoke('get-alerts'),
  createAlert: (data: any) => ipcRenderer.invoke('create-alert', data),
  
  getTickets: () => ipcRenderer.invoke('get-tickets'),
  updateTicket: (id: string, data: any) => ipcRenderer.invoke('update-ticket', id, data),
  generateQRCode: (ticketId: string) => ipcRenderer.invoke('generate-qrcode', ticketId),
  
  getStatistics: (params: any) => ipcRenderer.invoke('get-statistics', params),
  exportPDFReport: (params: any) => ipcRenderer.invoke('export-pdf-report', params),
  
  getMapData: () => ipcRenderer.invoke('get-map-data'),
  
  getWeatherForecast: () => ipcRenderer.invoke('get-weather-forecast'),
  getHolidays: () => ipcRenderer.invoke('get-holidays'),
  getHistoricalTraffic: (days: number) => ipcRenderer.invoke('get-historical-traffic', days)
});
