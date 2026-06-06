const API_BASE = '/api';

async function request<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    ...options
  });
  
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  
  const result = await response.json();
  return (result.data !== undefined ? result.data : result) as T;
}

export const api = {
  facilities: {
    getAll: () => request<any>('/facilities'),
    create: (data: any) => request<any>('/facilities', { method: 'POST', body: JSON.stringify(data) }),
    update: (id: string, data: any) => request<any>(`/facilities/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    delete: (id: string) => request<any>(`/facilities/${id}`, { method: 'DELETE' })
  },

  operationPlans: {
    getByDate: (date: string) => request<any>(`/operation-plans?date=${date}`),
    generate: (date: string) => request<any>('/operation-plans/generate', { method: 'POST', body: JSON.stringify({ date }) })
  },

  traffic: {
    getAll: () => request<any>('/traffic'),
    update: (facilityId: string, data: any) => request<any>(`/traffic/${facilityId}`, { method: 'PUT', body: JSON.stringify(data) }),
    simulate: () => request<any>('/traffic/simulate', { method: 'POST' }),
    getAreaCapacity: () => request<any>('/traffic/area-capacity')
  },

  fastPass: {
    getAll: () => request<any>('/fast-pass'),
    update: (facilityId: string, data: any) => request<any>(`/fast-pass/${facilityId}`, { method: 'PUT', body: JSON.stringify(data) }),
    allocate: (facilityId: string) => request<any>(`/fast-pass/${facilityId}/allocate`, { method: 'POST' })
  },

  maintenance: {
    getOrders: () => request<any>('/maintenance/orders'),
    createOrder: (data: any) => request<any>('/maintenance/orders', { method: 'POST', body: JSON.stringify(data) }),
    updateOrderStatus: (id: string, status: string) => request<any>(`/maintenance/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
    checkGenerate: () => request<any>('/maintenance/check-generate', { method: 'POST' }),
    getInventory: () => request<any>('/maintenance/inventory'),
    updateInventory: (id: string, data: any) => request<any>(`/maintenance/inventory/${id}`, { method: 'PUT', body: JSON.stringify(data) })
  },

  employees: {
    getAll: () => request<any>('/employees')
  },

  schedules: {
    getByDate: (date: string) => request<any>(`/schedules?date=${date}`),
    getByRange: (startDate: string, endDate: string) => request<any>(`/schedules?startDate=${startDate}&endDate=${endDate}`),
    generate: (startDate: string, endDate: string) => request<any>('/schedules/generate', { method: 'POST', body: JSON.stringify({ startDate, endDate }) })
  },

  shiftChanges: {
    getAll: () => request<any>('/shift-changes'),
    create: (data: any) => request<any>('/shift-changes', { method: 'POST', body: JSON.stringify(data) }),
    approve: (id: string, approved: boolean) => request<any>(`/shift-changes/${id}/approve`, { method: 'PUT', body: JSON.stringify({ approved }) })
  },

  safety: {
    getMonitoring: () => request<any>('/safety/monitoring'),
    updateParameter: (facilityId: string, data: any) => request<any>(`/safety/monitoring/${facilityId}`, { method: 'PUT', body: JSON.stringify(data) }),
    simulate: () => request<any>('/safety/simulate', { method: 'POST' }),
    triggerEvacuation: (reason: string) => request<any>('/safety/evacuation/trigger', { method: 'POST', body: JSON.stringify({ reason }) }),
    cancelEvacuation: () => request<any>('/safety/evacuation/cancel', { method: 'POST' }),
    getProcedure: () => request<any>('/safety/evacuation/procedure'),
    getThresholds: (facilityId?: string) => request<any>(facilityId ? `/safety/thresholds?facilityId=${facilityId}` : '/safety/thresholds')
  },

  alerts: {
    getAll: (limit?: number) => request<any>(limit ? `/alerts?limit=${limit}` : '/alerts'),
    resolve: (id: string, resolvedBy?: string) => request<any>(`/alerts/${id}/resolve`, { method: 'PUT', body: JSON.stringify({ resolvedBy }) })
  },

  tickets: {
    getAll: () => request<any>('/tickets'),
    update: (id: string, data: any) => request<any>(`/tickets/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    generateQRCode: (id: string) => request<any>(`/tickets/${id}/qrcode`, { method: 'POST' }),
    verify: (qrCode: string) => request<any>('/tickets/verify', { method: 'POST', body: JSON.stringify({ qrCode }) }),
    redeem: (qrCode: string) => request<any>('/tickets/redeem', { method: 'POST', body: JSON.stringify({ qrCode }) }),
    getSales: (ticketId?: string) => request<any>(ticketId ? `/tickets/sales?ticketId=${ticketId}` : '/tickets/sales'),
    getStatistics: (startDate?: string, endDate?: string) => {
      let url = '/tickets/statistics';
      if (startDate && endDate) {
        url += `?startDate=${startDate}&endDate=${endDate}`;
      }
      return request<any>(url);
    }
  },

  statistics: {
    get: (params: any = {}) => {
      const query = new URLSearchParams(params).toString();
      return request<any>(`/statistics${query ? `?${query}` : ''}`);
    },
    downloadPDF: (year: number, month: number) => {
      window.open(`${API_BASE}/statistics/report/pdf?year=${year}&month=${month}`, '_blank');
    }
  },

  dashboard: {
    getData: () => request<any>('/dashboard')
  },

  weather: {
    getForecast: () => request<any>('/weather')
  },

  holidays: {
    getAll: () => request<any>('/holidays')
  },

  map: {
    getData: () => request<any>('/map-data')
  },

  health: () => request<any>('/health')
};

export default api;
