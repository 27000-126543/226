import { ipcMain } from 'electron';
import { getDb } from './database';
import { v4 as uuidv4 } from 'uuid';
import QRCode from 'qrcode';
import dayjs from 'dayjs';

export function registerIpcHandlers() {
  const db = getDb();

  ipcMain.handle('get-facilities', () => {
    return db.prepare('SELECT * FROM facilities ORDER BY created_at DESC').all();
  });

  ipcMain.handle('add-facility', (_e, data) => {
    const id = uuidv4();
    const stmt = db.prepare(`
      INSERT INTO facilities (id, name, type, capacity, duration, height_limit, status, area, x_position, y_position)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, data.name, data.type, data.capacity, data.duration, data.height_limit, data.status, data.area, data.x_position, data.y_position);
    return { id, ...data };
  });

  ipcMain.handle('update-facility', (_e, id, data) => {
    const stmt = db.prepare(`
      UPDATE facilities SET name=?, type=?, capacity=?, duration=?, height_limit=?, status=?, area=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=?
    `);
    stmt.run(data.name, data.type, data.capacity, data.duration, data.height_limit, data.status, data.area, id);
    return { success: true };
  });

  ipcMain.handle('delete-facility', (_e, id) => {
    db.prepare('DELETE FROM facilities WHERE id=?').run(id);
    return { success: true };
  });

  ipcMain.handle('get-operation-plans', (_e, date) => {
    const targetDate = date || dayjs().format('YYYY-MM-DD');
    return db.prepare(`
      SELECT op.*, f.name as facility_name, f.area 
      FROM operation_plans op 
      JOIN facilities f ON op.facility_id = f.id 
      WHERE op.date = ?
      ORDER BY op.start_time
    `).all(targetDate);
  });

  ipcMain.handle('generate-operation-plan', (_e, date) => {
    const facilities = db.prepare('SELECT * FROM facilities WHERE status = ?').all('运行中') as any[];
    const weather = db.prepare('SELECT * FROM weather_forecast WHERE date = ?').get(date) as any;
    const holiday = db.prepare('SELECT * FROM holidays WHERE date = ?').get(date) as any;
    
    const baseMultiplier = holiday ? 1.5 : (weather && weather.condition.includes('雨') ? 0.6 : 1.0);
    
    facilities.forEach(f => {
      const id = uuidv4();
      const startTime = '09:00';
      const endTime = weather && weather.condition.includes('雨') ? '17:00' : '21:00';
      const shifts = Math.ceil((parseInt(endTime) - parseInt(startTime)) / 4);
      const estimatedVisitors = Math.floor((1000 + f.capacity * 50) * baseMultiplier);
      
      db.prepare(`
        INSERT INTO operation_plans (id, date, facility_id, start_time, end_time, shifts, estimated_visitors, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, date, f.id, startTime, endTime, shifts, estimatedVisitors, 'scheduled');
    });
    
    return { success: true, generated: facilities.length };
  });

  ipcMain.handle('get-real-time-traffic', () => {
    return db.prepare(`
      SELECT rtt.*, f.name as facility_name 
      FROM real_time_traffic rtt 
      JOIN facilities f ON rtt.facility_id = f.id
    `).all();
  });

  ipcMain.handle('update-traffic', (_e, data) => {
    const stmt = db.prepare(`
      UPDATE real_time_traffic 
      SET queue_length=?, wait_time=?, current_visitors=?, timestamp=CURRENT_TIMESTAMP
      WHERE facility_id=?
    `);
    stmt.run(data.queue_length, data.wait_time, data.current_visitors, data.facility_id);
    return { success: true };
  });

  ipcMain.handle('get-fast-pass-strategy', () => {
    return db.prepare(`
      SELECT fps.*, f.name as facility_name 
      FROM fast_pass_strategy fps 
      JOIN facilities f ON fps.facility_id = f.id
    `).all();
  });

  ipcMain.handle('update-fast-pass-strategy', (_e, data) => {
    const stmt = db.prepare(`
      UPDATE fast_pass_strategy 
      SET enabled=?, max_passes_per_hour=?, min_wait_time_threshold=?, last_updated=CURRENT_TIMESTAMP
      WHERE facility_id=?
    `);
    stmt.run(data.enabled ? 1 : 0, data.max_passes_per_hour, data.min_wait_time_threshold, data.facility_id);
    return { success: true };
  });

  ipcMain.handle('get-maintenance-orders', () => {
    return db.prepare(`
      SELECT mo.*, f.name as facility_name 
      FROM maintenance_orders mo 
      JOIN facilities f ON mo.facility_id = f.id
      ORDER BY mo.created_at DESC
    `).all();
  });

  ipcMain.handle('create-maintenance-order', (_e, data) => {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO maintenance_orders (id, facility_id, type, priority, description, assigned_team, parts_needed, estimated_duration)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, data.facility_id, data.type, data.priority, data.description, data.assigned_team, data.parts_needed, data.estimated_duration);
    return { id, ...data };
  });

  ipcMain.handle('update-maintenance-order', (_e, id, data) => {
    const updates: string[] = [];
    const values: any[] = [];
    
    if (data.status) {
      updates.push('status=?');
      values.push(data.status);
      if (data.status === 'completed') {
        updates.push('completed_at=CURRENT_TIMESTAMP');
      }
    }
    if (data.assigned_team) {
      updates.push('assigned_team=?');
      values.push(data.assigned_team);
    }
    
    if (updates.length > 0) {
      values.push(id);
      db.prepare(`UPDATE maintenance_orders SET ${updates.join(', ')} WHERE id=?`).run(...values);
    }
    return { success: true };
  });

  ipcMain.handle('get-inventory', () => {
    return db.prepare('SELECT * FROM inventory ORDER BY category').all();
  });

  ipcMain.handle('update-inventory', (_e, id, data) => {
    db.prepare('UPDATE inventory SET quantity=?, min_stock=?, last_updated=CURRENT_TIMESTAMP WHERE id=?')
      .run(data.quantity, data.min_stock, id);
    return { success: true };
  });

  ipcMain.handle('get-employees', () => {
    return db.prepare('SELECT * FROM employees ORDER BY role').all();
  });

  ipcMain.handle('get-schedules', (_e, date) => {
    const targetDate = date || dayjs().format('YYYY-MM-DD');
    return db.prepare(`
      SELECT s.*, e.name as employee_name, e.role, f.name as facility_name
      FROM schedules s 
      JOIN employees e ON s.employee_id = e.id
      LEFT JOIN facilities f ON s.facility_id = f.id
      WHERE s.date = ?
      ORDER BY s.start_time
    `).all(targetDate);
  });

  ipcMain.handle('generate-schedule', (_e, startDate, endDate) => {
    const employees = db.prepare("SELECT * FROM employees WHERE status = 'active'").all() as any[];
    const facilities = db.prepare("SELECT * FROM facilities WHERE status = '运行中'").all() as any[];
    const shiftTypes = [
      { type: '早班', start: '08:00', end: '16:00' },
      { type: '中班', start: '12:00', end: '20:00' },
      { type: '晚班', start: '14:00', end: '22:00' }
    ];
    
    let count = 0;
    const start = dayjs(startDate);
    const end = dayjs(endDate);
    
    for (let d = start; d.isBefore(end) || d.isSame(end); d = d.add(1, 'day')) {
      const dateStr = d.format('YYYY-MM-DD');
      
      employees.forEach((emp, idx) => {
        if (emp.role === '操作员' || emp.role === '安保') {
          const shift = shiftTypes[idx % shiftTypes.length];
          const facility = facilities[idx % facilities.length];
          
          const id = uuidv4();
          db.prepare(`
            INSERT INTO schedules (id, employee_id, date, shift_type, start_time, end_time, area, facility_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).run(id, emp.id, dateStr, shift.type, shift.start, shift.end, facility.area, facility.id);
          count++;
        } else if (emp.role === '演员' || emp.role === '客服') {
          const shift = shiftTypes[idx % 2];
          const id = uuidv4();
          db.prepare(`
            INSERT INTO schedules (id, employee_id, date, shift_type, start_time, end_time, area)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(id, emp.id, dateStr, shift.type, shift.start, shift.end, '全园巡逻');
          count++;
        }
      });
    }
    
    return { success: true, generated: count };
  });

  ipcMain.handle('get-shift-change-requests', () => {
    return db.prepare(`
      SELECT scr.*, e.name as employee_name
      FROM shift_change_requests scr 
      JOIN employees e ON scr.employee_id = e.id
      ORDER BY scr.created_at DESC
    `).all();
  });

  ipcMain.handle('create-shift-change-request', (_e, data) => {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO shift_change_requests (id, employee_id, request_date, requested_shift, reason, status)
      VALUES (?, ?, ?, ?, ?, 'pending')
    `).run(id, data.employee_id, data.request_date, data.requested_shift, data.reason);
    return { id, ...data };
  });

  ipcMain.handle('approve-shift-change', (_e, id, approved) => {
    db.prepare(`
      UPDATE shift_change_requests 
      SET status=?, approver_id='system', created_at=CURRENT_TIMESTAMP
      WHERE id=?
    `).run(approved ? 'approved' : 'rejected', id);
    return { success: true };
  });

  ipcMain.handle('get-safety-monitoring', () => {
    return db.prepare(`
      SELECT sm.*, f.name as facility_name
      FROM safety_monitoring sm 
      JOIN facilities f ON sm.facility_id = f.id
    `).all();
  });

  ipcMain.handle('update-safety-monitoring', (_e, data) => {
    db.prepare(`
      UPDATE safety_monitoring 
      SET rotation_speed=?, current=?, temperature=?, vibration=?, status=?, timestamp=CURRENT_TIMESTAMP
      WHERE facility_id=?
    `).run(data.rotation_speed, data.current, data.temperature, data.vibration, data.status, data.facility_id);
    return { success: true };
  });

  ipcMain.handle('get-alerts', () => {
    return db.prepare('SELECT * FROM alerts ORDER BY created_at DESC LIMIT 50').all();
  });

  ipcMain.handle('create-alert', (_e, data) => {
    const id = uuidv4();
    db.prepare(`
      INSERT INTO alerts (id, type, level, source, message, status)
      VALUES (?, ?, ?, ?, ?, 'active')
    `).run(id, data.type, data.level, data.source, data.message);
    return { id, ...data };
  });

  ipcMain.handle('get-tickets', () => {
    return db.prepare('SELECT * FROM tickets').all();
  });

  ipcMain.handle('update-ticket', (_e, id, data) => {
    db.prepare(`
      UPDATE tickets 
      SET name=?, price=?, total_stock=?, sold_count=?, valid_days=?, description=?
      WHERE id=?
    `).run(data.name, data.price, data.total_stock, data.sold_count, data.valid_days, data.description, id);
    return { success: true };
  });

  ipcMain.handle('generate-qrcode', async (_e, ticketId) => {
    const saleId = uuidv4();
    const qrContent = `TICKET-${ticketId}-${saleId}-${Date.now()}`;
    const qrDataUrl = await QRCode.toDataURL(qrContent);
    
    db.prepare(`
      INSERT INTO ticket_sales (id, ticket_id, qr_code, sale_date, status)
      VALUES (?, ?, ?, ?, 'valid')
    `).run(saleId, ticketId, qrContent, dayjs().format('YYYY-MM-DD'));
    
    return { qrCode: qrDataUrl, saleId };
  });

  ipcMain.handle('get-statistics', (_e, params) => {
    const { facility_id, area, start_date, end_date, period } = params;
    let query = 'SELECT * FROM statistics WHERE 1=1';
    const queryParams: any[] = [];
    
    if (facility_id) {
      query += ' AND facility_id = ?';
      queryParams.push(facility_id);
    }
    if (area) {
      query += ' AND area = ?';
      queryParams.push(area);
    }
    if (start_date) {
      query += ' AND date >= ?';
      queryParams.push(start_date);
    }
    if (end_date) {
      query += ' AND date <= ?';
      queryParams.push(end_date);
    }
    if (period) {
      query += ' AND period = ?';
      queryParams.push(period);
    }
    
    query += ' ORDER BY date DESC';
    return db.prepare(query).all(...queryParams);
  });

  ipcMain.handle('export-pdf-report', (_e, params) => {
    return { success: true, message: 'PDF报告生成功能请在前端使用jsPDF实现' };
  });

  ipcMain.handle('get-map-data', () => {
    const facilities = db.prepare(`
      SELECT f.*, rtt.queue_length, rtt.wait_time, rtt.current_visitors
      FROM facilities f
      LEFT JOIN real_time_traffic rtt ON f.id = rtt.facility_id
    `).all();
    
    return {
      facilities,
      areas: [
        { name: '欢乐时光区', x: 50, y: 50, width: 200, height: 200, color: '#FFE4B5' },
        { name: '冒险世界', x: 270, y: 50, width: 200, height: 250, color: '#FFB6C1' },
        { name: '梦幻王国', x: 490, y: 50, width: 200, height: 200, color: '#E6E6FA' },
        { name: '水上乐园', x: 50, y: 270, width: 180, height: 200, color: '#ADD8E6' },
        { name: '未来科技城', x: 250, y: 320, width: 220, height: 200, color: '#B0E0E6' },
        { name: '童话小镇', x: 490, y: 270, width: 200, height: 200, color: '#FFDAB9' },
        { name: '探险岛', x: 710, y: 50, width: 180, height: 350, color: '#98FB98' }
      ]
    };
  });

  ipcMain.handle('get-weather-forecast', () => {
    return db.prepare('SELECT * FROM weather_forecast ORDER BY date').all();
  });

  ipcMain.handle('get-holidays', () => {
    return db.prepare('SELECT * FROM holidays ORDER BY date').all();
  });

  ipcMain.handle('get-historical-traffic', (_e, days) => {
    const limitDate = dayjs().subtract(days || 7, 'day').format('YYYY-MM-DD');
    return db.prepare(`
      SELECT * FROM historical_traffic 
      WHERE date >= ?
      ORDER BY date DESC, hour
    `).all(limitDate);
  });
}
