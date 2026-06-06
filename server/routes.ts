import { Router, Request, Response } from 'express';
import { runQuery, runInsert, runUpdate } from './database.js';
import { v4 as uuidv4 } from 'uuid';
import { generateOperationPlan, getOperationPlans } from './services/operationPlanService.js';
import { 
  getRealTimeTraffic, 
  updateTraffic, 
  updateFastPassStrategy, 
  allocateFastPass,
  simulateTrafficUpdate,
  AREA_CAPACITY
} from './services/trafficService.js';
import {
  checkAndGenerateMaintenanceOrders,
  createMaintenanceOrder,
  updateMaintenanceOrderStatus,
  getMaintenanceOrders,
  getInventory,
  updateInventory
} from './services/maintenanceService.js';
import {
  generateSchedule,
  getSchedules,
  getSchedulesRange,
  createShiftChangeRequest,
  approveShiftChange,
  getShiftChangeRequests,
  getEmployees
} from './services/employeeService.js';
import {
  getSafetyMonitoring,
  updateSafetyParameter,
  triggerEvacuation,
  cancelEvacuation,
  getAlerts,
  resolveAlert,
  getEvacuationProcedure,
  simulateSafetyParameters,
  getThresholds
} from './services/safetyService.js';
import {
  getTickets,
  updateTicket,
  generateTicketQRCode,
  verifyTicketQRCode,
  redeemTicket,
  getTicketSales,
  getTicketStatistics
} from './services/ticketService.js';
import {
  getStatistics,
  generateMonthlyReportPDF,
  getRealTimeDashboardData
} from './services/statisticsService.js';

const router = Router();

// Facilities
router.get('/facilities', async (_req: Request, res: Response) => {
  try {
    const facilities = runQuery('SELECT * FROM facilities ORDER BY created_at DESC');
    res.json({ success: true, data: facilities });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/facilities', async (req: Request, res: Response) => {
  try {
    const id = uuidv4();
    const data = req.body;
    runInsert(
      `INSERT INTO facilities (id, name, type, capacity, duration, height_limit, status, area, x_position, y_position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, data.name, data.type, data.capacity, data.duration, data.height_limit, data.status, data.area, data.x_position || 0, data.y_position || 0]
    );
    res.json({ success: true, data: { id, ...data } });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/facilities/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const data = req.body;
    runUpdate(
      `UPDATE facilities SET name=?, type=?, capacity=?, duration=?, height_limit=?, status=?, area=?, updated_at=CURRENT_TIMESTAMP
       WHERE id=?`,
      [data.name, data.type, data.capacity, data.duration, data.height_limit, data.status, data.area, id]
    );
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.delete('/facilities/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    runUpdate('DELETE FROM facilities WHERE id=?', [id]);
    res.json({ success: true });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Operation Plans
router.get('/operation-plans', async (req: Request, res: Response) => {
  try {
    const date = req.query.date as string || new Date().toISOString().split('T')[0];
    const plans = await getOperationPlans(date);
    res.json({ success: true, data: plans });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/operation-plans/generate', async (req: Request, res: Response) => {
  try {
    const { date } = req.body;
    const result = await generateOperationPlan(date);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Traffic
router.get('/traffic', async (_req: Request, res: Response) => {
  try {
    const data = await getRealTimeTraffic();
    res.json({ success: true, data });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/traffic/:facilityId', async (req: Request, res: Response) => {
  try {
    const { facilityId } = req.params;
    const result = await updateTraffic(facilityId, req.body);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/traffic/simulate', async (_req: Request, res: Response) => {
  try {
    const data = await simulateTrafficUpdate();
    res.json({ success: true, data });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/traffic/area-capacity', (_req: Request, res: Response) => {
  res.json({ success: true, data: AREA_CAPACITY });
});

// Fast Pass
router.get('/fast-pass', async (_req: Request, res: Response) => {
  try {
    const strategies = runQuery(
      `SELECT fps.*, f.name as facility_name 
       FROM fast_pass_strategy fps 
       JOIN facilities f ON fps.facility_id = f.id`
    );
    res.json({ success: true, data: strategies });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/fast-pass/:facilityId', async (req: Request, res: Response) => {
  try {
    const { facilityId } = req.params;
    const result = await updateFastPassStrategy(facilityId, req.body);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/fast-pass/:facilityId/allocate', async (req: Request, res: Response) => {
  try {
    const { facilityId } = req.params;
    const result = await allocateFastPass(facilityId);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Maintenance
router.get('/maintenance/orders', async (_req: Request, res: Response) => {
  try {
    const orders = await getMaintenanceOrders();
    res.json({ success: true, data: orders });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/maintenance/orders', async (req: Request, res: Response) => {
  try {
    const order = await createMaintenanceOrder(req.body);
    res.json({ success: true, data: order });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/maintenance/orders/:id/status', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const result = await updateMaintenanceOrderStatus(id, status);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/maintenance/check-generate', async (_req: Request, res: Response) => {
  try {
    const result = await checkAndGenerateMaintenanceOrders();
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/maintenance/inventory', async (_req: Request, res: Response) => {
  try {
    const items = await getInventory();
    res.json({ success: true, data: items });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/maintenance/inventory/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await updateInventory(id, req.body);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Employees
router.get('/employees', async (_req: Request, res: Response) => {
  try {
    const employees = await getEmployees();
    res.json({ success: true, data: employees });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/schedules', async (req: Request, res: Response) => {
  try {
    const date = req.query.date as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;
    
    if (startDate && endDate) {
      const schedules = await getSchedulesRange(startDate, endDate);
      res.json({ success: true, data: schedules });
    } else {
      const schedules = await getSchedules(date || new Date().toISOString().split('T')[0]);
      res.json({ success: true, data: schedules });
    }
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/schedules/generate', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.body;
    const result = await generateSchedule(startDate, endDate);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/shift-changes', async (_req: Request, res: Response) => {
  try {
    const requests = await getShiftChangeRequests();
    res.json({ success: true, data: requests });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/shift-changes', async (req: Request, res: Response) => {
  try {
    const request = await createShiftChangeRequest(req.body);
    res.json({ success: true, data: request });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/shift-changes/:id/approve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { approved } = req.body;
    const result = await approveShiftChange(id, approved);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Safety
router.get('/safety/monitoring', async (_req: Request, res: Response) => {
  try {
    const data = await getSafetyMonitoring();
    res.json({ success: true, data });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/safety/monitoring/:facilityId', async (req: Request, res: Response) => {
  try {
    const { facilityId } = req.params;
    const result = await updateSafetyParameter(facilityId, req.body);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/safety/simulate', async (_req: Request, res: Response) => {
  try {
    const results = await simulateSafetyParameters();
    res.json({ success: true, data: results });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/safety/evacuation/trigger', async (req: Request, res: Response) => {
  try {
    const { reason } = req.body;
    const result = await triggerEvacuation(reason);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/safety/evacuation/cancel', async (_req: Request, res: Response) => {
  try {
    const result = await cancelEvacuation();
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/safety/evacuation/procedure', async (_req: Request, res: Response) => {
  try {
    const procedure = await getEvacuationProcedure();
    res.json({ success: true, data: procedure });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/safety/thresholds', async (req: Request, res: Response) => {
  try {
    const facilityId = req.query.facilityId as string | undefined;
    const thresholds = await getThresholds(facilityId);
    res.json({ success: true, data: thresholds });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/alerts', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const alerts = await getAlerts(limit);
    res.json({ success: true, data: alerts });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/alerts/:id/resolve', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await resolveAlert(id, req.body.resolvedBy);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Tickets
router.get('/tickets', async (_req: Request, res: Response) => {
  try {
    const tickets = await getTickets();
    res.json({ success: true, data: tickets });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.put('/tickets/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await updateTicket(id, req.body);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/tickets/:id/qrcode', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await generateTicketQRCode(id);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/tickets/verify', async (req: Request, res: Response) => {
  try {
    const { qrCode } = req.body;
    const result = await verifyTicketQRCode(qrCode);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.post('/tickets/redeem', async (req: Request, res: Response) => {
  try {
    const { qrCode } = req.body;
    const result = await redeemTicket(qrCode);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/tickets/sales', async (req: Request, res: Response) => {
  try {
    const ticketId = req.query.ticketId as string | undefined;
    const sales = await getTicketSales(ticketId);
    res.json({ success: true, data: sales });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/tickets/statistics', async (req: Request, res: Response) => {
  try {
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;
    const stats = await getTicketStatistics(startDate, endDate);
    res.json({ success: true, data: stats });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Statistics
router.get('/statistics', async (req: Request, res: Response) => {
  try {
    const result = await getStatistics(req.query as any);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/statistics/report/pdf', async (req: Request, res: Response) => {
  try {
    const year = parseInt(req.query.year as string) || new Date().getFullYear();
    const month = parseInt(req.query.month as string) || new Date().getMonth() + 1;
    
    const pdfBuffer = await generateMonthlyReportPDF(year, month);
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="amusement-park-report-${year}-${month}.pdf"`);
    res.send(pdfBuffer);
  } catch (e: any) {
    console.error('PDF Generation Error:', e);
    res.status(500).json({ success: false, message: e.message, stack: e.stack });
  }
});

router.get('/dashboard', async (_req: Request, res: Response) => {
  try {
    const data = await getRealTimeDashboardData();
    res.json({ success: true, data });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Weather & Holidays
router.get('/weather', async (_req: Request, res: Response) => {
  try {
    const weather = runQuery('SELECT * FROM weather_forecast ORDER BY date');
    res.json({ success: true, data: weather });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

router.get('/holidays', async (_req: Request, res: Response) => {
  try {
    const holidays = runQuery('SELECT * FROM holidays ORDER BY date');
    res.json({ success: true, data: holidays });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

// Map Data
router.get('/map-data', async (_req: Request, res: Response) => {
  try {
    const facilities = runQuery(
      `SELECT f.*, rtt.queue_length, rtt.wait_time, rtt.current_visitors
       FROM facilities f
       LEFT JOIN real_time_traffic rtt ON f.id = rtt.facility_id`
    );
    
    const areas = [
      { name: '欢乐时光区', x: 50, y: 50, width: 200, height: 200, color: '#FFE4B5' },
      { name: '冒险世界', x: 270, y: 50, width: 200, height: 250, color: '#FFB6C1' },
      { name: '梦幻王国', x: 490, y: 50, width: 200, height: 200, color: '#E6E6FA' },
      { name: '水上乐园', x: 50, y: 270, width: 180, height: 200, color: '#ADD8E6' },
      { name: '未来科技城', x: 250, y: 320, width: 220, height: 200, color: '#B0E0E6' },
      { name: '童话小镇', x: 490, y: 270, width: 200, height: 200, color: '#FFDAB9' },
      { name: '探险岛', x: 710, y: 50, width: 180, height: 350, color: '#98FB98' }
    ];
    
    res.json({ success: true, data: { facilities, areas } });
  } catch (e: any) {
    res.status(500).json({ success: false, message: e.message });
  }
});

export default router;
