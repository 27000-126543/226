import { runQuery, runInsert, runUpdate } from '../database.js';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';

export const SHIFT_TYPES = [
  { type: '早班', start: '08:00', end: '16:00', hours: 8 },
  { type: '中班', start: '12:00', end: '20:00', hours: 8 },
  { type: '晚班', start: '14:00', end: '22:00', hours: 8 }
];

export const ROLE_SKILL_MAP: Record<string, string[]> = {
  '操作员': ['过山车操作', '摩天轮操作', '设备点检', '安全检查', '跳楼机操作', '碰碰车操作', '4D影院操作', '鬼屋操作', '漂流操作', '激流勇进操作'],
  '演员': ['舞蹈表演', '角色扮演', '互动主持', '魔术表演', '巡游表演'],
  '安保': ['巡逻执勤', '人流疏导', '应急处置', '消防检查'],
  '维修工': ['机械维修', '电气维修', '液压系统', 'PLC编程', '传感器校准', '设备安装'],
  '客服': ['游客咨询', '投诉处理', '票务服务', '广播播报']
};

export async function generateSchedule(startDate: string, endDate: string) {
  const employees = runQuery("SELECT * FROM employees WHERE status = 'active'");
  const facilities = runQuery("SELECT * FROM facilities WHERE status = '运行中'");
  
  const existing = runQuery(
    'SELECT id FROM schedules WHERE date >= ? AND date <= ?',
    [startDate, endDate]
  );
  
  if (existing.length > 0) {
    runUpdate('DELETE FROM schedules WHERE date >= ? AND date <= ?', [startDate, endDate]);
  }

  const generated: any[] = [];
  const employeeHours: Record<string, number> = {};
  const employeeShiftCount: Record<string, Record<string, number>> = {};
  
  employees.forEach((emp: any) => {
    employeeHours[emp.id] = 0;
    employeeShiftCount[emp.id] = { '早班': 0, '中班': 0, '晚班': 0 };
  });

  const start = dayjs(startDate);
  const end = dayjs(endDate);
  
  for (let d = start; d.isBefore(end) || d.isSame(end); d = d.add(1, 'day')) {
    const dateStr = d.format('YYYY-MM-DD');
    const dayOfWeek = d.day();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    const shuffledEmployees = [...employees].sort(() => Math.random() - 0.5);
    let facilityIndex = 0;

    shuffledEmployees.forEach((emp: any) => {
      const maxHours = emp.max_hours_per_week;
      if (employeeHours[emp.id] + 8 > maxHours) {
        return;
      }

      let shiftType = getFairShift(emp.id, employeeShiftCount);
      
      if (isWeekend && emp.role === '安保') {
        shiftType = '中班';
      }

      const shift = SHIFT_TYPES.find(s => s.type === shiftType)!;
      
      let area: string | null = null;
      let facilityId: string | null = null;

      if (emp.role === '操作员') {
        const facility = facilities[facilityIndex % facilities.length];
        facilityId = facility.id;
        area = facility.area;
        facilityIndex++;
      } else if (emp.role === '安保') {
        const areas = ['欢乐时光区', '冒险世界', '梦幻王国', '水上乐园', '未来科技城', '童话小镇', '探险岛'];
        area = areas[Math.floor(Math.random() * areas.length)];
      } else if (emp.role === '演员' || emp.role === '客服') {
        area = '全园巡逻';
      }

      const id = uuidv4();
      runInsert(
        `INSERT INTO schedules (id, employee_id, date, shift_type, start_time, end_time, area, facility_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, emp.id, dateStr, shiftType, shift.start, shift.end, area, facilityId]
      );

      employeeHours[emp.id] += shift.hours;
      employeeShiftCount[emp.id][shiftType]++;

      generated.push({
        id,
        employee_id: emp.id,
        employee_name: emp.name,
        role: emp.role,
        date: dateStr,
        shift_type: shiftType,
        start_time: shift.start,
        end_time: shift.end,
        area,
        facility_id: facilityId
      });
    });
  }

  return {
    success: true,
    generated: generated.length,
    schedules: generated,
    message: `成功生成 ${generated.length} 条排班记录`
  };
}

function getFairShift(employeeId: string, shiftCount: Record<string, Record<string, number>>): string {
  const counts = shiftCount[employeeId];
  const shifts = Object.keys(counts) as ('早班' | '中班' | '晚班')[];
  
  shifts.sort((a, b) => counts[a] - counts[b]);
  
  const minCount = counts[shifts[0]];
  const candidates = shifts.filter(s => counts[s] === minCount);
  
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export async function getSchedules(date: string) {
  return runQuery(
    `SELECT s.*, e.name as employee_name, e.role, f.name as facility_name
     FROM schedules s 
     JOIN employees e ON s.employee_id = e.id
     LEFT JOIN facilities f ON s.facility_id = f.id
     WHERE s.date = ?
     ORDER BY s.start_time, e.role`,
    [date]
  );
}

export async function getSchedulesRange(startDate: string, endDate: string) {
  return runQuery(
    `SELECT s.*, e.name as employee_name, e.role, f.name as facility_name
     FROM schedules s 
     JOIN employees e ON s.employee_id = e.id
     LEFT JOIN facilities f ON s.facility_id = f.id
     WHERE s.date >= ? AND s.date <= ?
     ORDER BY s.date, s.start_time`,
    [startDate, endDate]
  );
}

export async function createShiftChangeRequest(data: {
  employee_id: string;
  request_date: string;
  requested_shift?: string;
  reason?: string;
  original_schedule_id?: string;
}) {
  const id = uuidv4();
  runInsert(
    `INSERT INTO shift_change_requests (id, employee_id, original_schedule_id, request_date, requested_shift, reason, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [id, data.employee_id, data.original_schedule_id || null, data.request_date, data.requested_shift || null, data.reason || null]
  );
  return { id, ...data, status: 'pending' };
}

export async function approveShiftChange(requestId: string, approved: boolean, approverId?: string) {
  const request = runQuery('SELECT * FROM shift_change_requests WHERE id = ?', [requestId])[0];
  
  if (!request) {
    throw new Error('调班申请不存在');
  }

  runUpdate(
    `UPDATE shift_change_requests 
     SET status = ?, approver_id = ?
     WHERE id = ?`,
    [approved ? 'approved' : 'rejected', approverId || 'system', requestId]
  );

  if (approved && request.original_schedule_id) {
    if (request.requested_shift) {
      const newShift = SHIFT_TYPES.find(s => s.type === request.requested_shift);
      if (newShift) {
        runUpdate(
          `UPDATE schedules 
           SET shift_type = ?, start_time = ?, end_time = ?
           WHERE id = ?`,
          [request.requested_shift, newShift.start, newShift.end, request.original_schedule_id]
        );
      }
    }
  }

  return { success: true };
}

export async function getShiftChangeRequests() {
  return runQuery(
    `SELECT scr.*, e.name as employee_name
     FROM shift_change_requests scr 
     JOIN employees e ON scr.employee_id = e.id
     ORDER BY 
       CASE scr.status 
         WHEN 'pending' THEN 1 
         WHEN 'approved' THEN 2 
         WHEN 'rejected' THEN 3 
       END,
       scr.created_at DESC`
  );
}

export async function getEmployees() {
  return runQuery('SELECT * FROM employees ORDER BY role, name');
}

export function validateEmployeeSkills(role: string, skills: string[]): boolean {
  const allowedSkills = ROLE_SKILL_MAP[role] || [];
  return skills.every(skill => allowedSkills.includes(skill));
}
