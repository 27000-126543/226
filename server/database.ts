import initSqlJs, { Database } from 'sql.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, '..', 'data', 'amusement-park.db');

let db: Database | null = null;

export async function initDatabase(): Promise<Database> {
  const SQL = await initSqlJs();
  
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
    createTables(db);
    insertInitialData(db);
  }
  
  saveDatabase();
  return db;
}

function saveDatabase() {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, buffer);
}

export function getDb(): Database {
  if (!db) throw new Error('Database not initialized');
  return db;
}

export function runQuery(query: string, params: any[] = []): any[] {
  if (!db) throw new Error('Database not initialized');
  try {
    const stmt = db.prepare(query);
    stmt.bind(params);
    const results: any[] = [];
    while (stmt.step()) {
      results.push(stmt.getAsObject());
    }
    stmt.free();
    saveDatabase();
    return results;
  } catch (e) {
    console.error('Query error:', e, query, params);
    throw e;
  }
}

export function runInsert(query: string, params: any[] = []): string {
  if (!db) throw new Error('Database not initialized');
  try {
    db.run(query, params);
    saveDatabase();
    return params[0] as string;
  } catch (e) {
    console.error('Insert error:', e, query, params);
    throw e;
  }
}

export function runUpdate(query: string, params: any[] = []): number {
  if (!db) throw new Error('Database not initialized');
  try {
    db.run(query, params);
    saveDatabase();
    return db.getRowsModified();
  } catch (e) {
    console.error('Update error:', e, query, params);
    throw e;
  }
}

function createTables(db: Database) {
  const tables = `
    CREATE TABLE IF NOT EXISTS facilities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      duration INTEGER NOT NULL,
      height_limit INTEGER NOT NULL,
      status TEXT NOT NULL,
      area TEXT NOT NULL,
      x_position REAL NOT NULL,
      y_position REAL NOT NULL,
      total_runs INTEGER DEFAULT 0,
      total_runtime INTEGER DEFAULT 0,
      last_maintenance_date TEXT,
      next_maintenance_date TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS operation_plans (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      facility_id TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      shifts INTEGER NOT NULL,
      estimated_visitors INTEGER NOT NULL,
      status TEXT DEFAULT 'scheduled',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (facility_id) REFERENCES facilities(id)
    );

    CREATE TABLE IF NOT EXISTS real_time_traffic (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      queue_length INTEGER NOT NULL,
      wait_time INTEGER NOT NULL,
      current_visitors INTEGER NOT NULL,
      area TEXT NOT NULL,
      FOREIGN KEY (facility_id) REFERENCES facilities(id)
    );

    CREATE TABLE IF NOT EXISTS fast_pass_strategy (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      enabled INTEGER DEFAULT 1,
      max_passes_per_hour INTEGER NOT NULL,
      min_wait_time_threshold INTEGER NOT NULL,
      current_allocated INTEGER DEFAULT 0,
      last_updated TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (facility_id) REFERENCES facilities(id)
    );

    CREATE TABLE IF NOT EXISTS maintenance_orders (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      type TEXT NOT NULL,
      priority TEXT NOT NULL,
      description TEXT NOT NULL,
      assigned_team TEXT,
      status TEXT DEFAULT 'pending',
      parts_needed TEXT,
      estimated_duration INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      completed_at TEXT,
      FOREIGN KEY (facility_id) REFERENCES facilities(id)
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      min_stock INTEGER NOT NULL,
      unit TEXT NOT NULL,
      last_updated TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS inventory_logs (
      id TEXT PRIMARY KEY,
      inventory_id TEXT NOT NULL,
      change_quantity INTEGER NOT NULL,
      reason TEXT NOT NULL,
      related_order_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (inventory_id) REFERENCES inventory(id)
    );

    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      skills TEXT NOT NULL,
      max_hours_per_week INTEGER NOT NULL,
      current_hours INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      date TEXT NOT NULL,
      shift_type TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      area TEXT,
      facility_id TEXT,
      FOREIGN KEY (employee_id) REFERENCES employees(id),
      FOREIGN KEY (facility_id) REFERENCES facilities(id)
    );

    CREATE TABLE IF NOT EXISTS shift_change_requests (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      original_schedule_id TEXT,
      request_date TEXT NOT NULL,
      requested_shift TEXT,
      reason TEXT,
      status TEXT DEFAULT 'pending',
      approver_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (employee_id) REFERENCES employees(id)
    );

    CREATE TABLE IF NOT EXISTS safety_monitoring (
      id TEXT PRIMARY KEY,
      facility_id TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      rotation_speed REAL,
      current REAL,
      temperature REAL,
      vibration REAL,
      status TEXT DEFAULT 'normal',
      FOREIGN KEY (facility_id) REFERENCES facilities(id)
    );

    CREATE TABLE IF NOT EXISTS safety_thresholds (
      id TEXT PRIMARY KEY,
      facility_id TEXT,
      parameter TEXT NOT NULL,
      warning_value REAL NOT NULL,
      danger_value REAL NOT NULL,
      FOREIGN KEY (facility_id) REFERENCES facilities(id)
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      level TEXT NOT NULL,
      source TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      resolved_at TEXT,
      resolved_by TEXT
    );

    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      total_stock INTEGER NOT NULL,
      sold_count INTEGER DEFAULT 0,
      valid_days INTEGER NOT NULL,
      description TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS ticket_sales (
      id TEXT PRIMARY KEY,
      ticket_id TEXT NOT NULL,
      qr_code TEXT UNIQUE,
      sale_date TEXT NOT NULL,
      status TEXT DEFAULT 'valid',
      used_date TEXT,
      FOREIGN KEY (ticket_id) REFERENCES tickets(id)
    );

    CREATE TABLE IF NOT EXISTS statistics (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      facility_id TEXT,
      area TEXT,
      total_visitors INTEGER DEFAULT 0,
      avg_wait_time REAL DEFAULT 0,
      utilization_rate REAL DEFAULT 0,
      revenue REAL DEFAULT 0,
      period TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS weather_forecast (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      condition TEXT NOT NULL,
      temperature_min INTEGER,
      temperature_max INTEGER,
      precipitation INTEGER,
      wind_speed INTEGER
    );

    CREATE TABLE IF NOT EXISTS holidays (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS historical_traffic (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      hour INTEGER NOT NULL,
      facility_id TEXT,
      area TEXT,
      visitor_count INTEGER NOT NULL,
      FOREIGN KEY (facility_id) REFERENCES facilities(id)
    );

    CREATE TABLE IF NOT EXISTS evacuation_procedures (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      steps TEXT NOT NULL,
      contact_info TEXT,
      is_active INTEGER DEFAULT 1
    );
  `;
  
  tables.split(';').forEach(sql => {
    if (sql.trim()) {
      db.run(sql);
    }
  });
}

function insertInitialData(db: Database) {
  const facilityData = [
    { name: '雷霆过山车', type: '过山车', capacity: 24, duration: 5, height_limit: 140, status: '运行中', area: '冒险世界', x: 150, y: 120 },
    { name: '梦幻摩天轮', type: '摩天轮', capacity: 120, duration: 15, height_limit: 0, status: '运行中', area: '梦幻王国', x: 400, y: 100 },
    { name: '旋转木马', type: '旋转木马', capacity: 40, duration: 8, height_limit: 0, status: '运行中', area: '童话小镇', x: 600, y: 150 },
    { name: '激流探险', type: '激流勇进', capacity: 20, duration: 10, height_limit: 120, status: '运行中', area: '水上乐园', x: 200, y: 300 },
    { name: '太空坠落', type: '跳楼机', capacity: 16, duration: 3, height_limit: 130, status: '运行中', area: '未来科技城', x: 700, y: 250 },
    { name: '疯狂大摆锤', type: '大摆锤', capacity: 30, duration: 6, height_limit: 130, status: '运行中', area: '冒险世界', x: 100, y: 250 },
    { name: '加勒比海盗', type: '海盗船', capacity: 50, duration: 8, height_limit: 110, status: '运行中', area: '探险岛', x: 500, y: 350 },
    { name: '欢乐碰碰车', type: '碰碰车', capacity: 20, duration: 10, height_limit: 100, status: '运行中', area: '欢乐时光区', x: 350, y: 280 },
    { name: '星际探险', type: '4D影院', capacity: 60, duration: 12, height_limit: 0, status: '运行中', area: '未来科技城', x: 650, y: 400 },
    { name: '惊魂鬼屋', type: '鬼屋', capacity: 10, duration: 15, height_limit: 120, status: '运行中', area: '冒险世界', x: 250, y: 450 },
    { name: '大峡谷漂流', type: '漂流', capacity: 30, duration: 20, height_limit: 110, status: '运行中', area: '探险岛', x: 450, y: 500 },
    { name: '小飞象', type: '小飞象', capacity: 32, duration: 5, height_limit: 90, status: '运行中', area: '童话小镇', x: 150, y: 550 },
    { name: '旋转咖啡杯', type: '旋转杯', capacity: 24, duration: 6, height_limit: 0, status: '运行中', area: '欢乐时光区', x: 550, y: 200 },
    { name: '垂直过山车', type: '云霄飞车', capacity: 20, duration: 4, height_limit: 140, status: '维护中', area: '冒险世界', x: 300, y: 380 },
    { name: '太空梭', type: '太空梭', capacity: 12, duration: 2, height_limit: 130, status: '运行中', area: '未来科技城', x: 750, y: 500 }
  ];

  facilityData.forEach(f => {
    const id = uuidv4();
    db.run(
      `INSERT INTO facilities (id, name, type, capacity, duration, height_limit, status, area, x_position, y_position, total_runs, total_runtime, next_maintenance_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, f.name, f.type, f.capacity, f.duration, f.height_limit, f.status, f.area, f.x, f.y, 
       Math.floor(Math.random() * 1000) + 100, 
       Math.floor(Math.random() * 5000) + 500,
       dayjs().add(30, 'day').format('YYYY-MM-DD')]
    );
    
    const trafficId = uuidv4();
    db.run(
      `INSERT INTO real_time_traffic (id, facility_id, timestamp, queue_length, wait_time, current_visitors, area)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [trafficId, id, new Date().toISOString(), 
       Math.floor(Math.random() * 80) + 5, 
       Math.floor(Math.random() * 60) + 10, 
       Math.floor(Math.random() * 200) + 50, f.area]
    );
    
    const fpId = uuidv4();
    db.run(
      `INSERT INTO fast_pass_strategy (id, facility_id, max_passes_per_hour, min_wait_time_threshold)
       VALUES (?, ?, ?, ?)`,
      [fpId, id, Math.floor(Math.random() * 50) + 20, Math.floor(Math.random() * 20) + 15]
    );
    
    const safetyId = uuidv4();
    db.run(
      `INSERT INTO safety_monitoring (id, facility_id, timestamp, rotation_speed, current, temperature, vibration, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'normal')`,
      [safetyId, id, new Date().toISOString(), 
       Math.random() * 80 + 40, 
       Math.random() * 40 + 10, 
       Math.random() * 20 + 25, 
       Math.random() * 3 + 0.5]
    );
  });

  const inventoryItems = [
    { name: '轴承', category: '机械零件', quantity: 50, min_stock: 20, unit: '个' },
    { name: '液压油', category: '润滑油', quantity: 100, min_stock: 30, unit: '升' },
    { name: '保险丝', category: '电气元件', quantity: 200, min_stock: 50, unit: '个' },
    { name: '传动皮带', category: '机械零件', quantity: 30, min_stock: 10, unit: '条' },
    { name: '电机碳刷', category: '电气元件', quantity: 40, min_stock: 15, unit: '副' },
    { name: '安全压杆', category: '安全装置', quantity: 20, min_stock: 5, unit: '个' },
    { name: '密封圈', category: '密封件', quantity: 100, min_stock: 30, unit: '个' },
    { name: 'PLC模块', category: '电子元件', quantity: 10, min_stock: 3, unit: '块' },
    { name: '传感器', category: '电子元件', quantity: 25, min_stock: 8, unit: '个' },
    { name: '润滑油', category: '润滑油', quantity: 80, min_stock: 25, unit: '升' }
  ];

  inventoryItems.forEach(item => {
    const id = uuidv4();
    db.run(
      `INSERT INTO inventory (id, name, category, quantity, min_stock, unit)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, item.name, item.category, item.quantity, item.min_stock, item.unit]
    );
  });

  const employeeData = [
    { name: '张伟', role: '操作员', skills: ['过山车操作', '设备点检', '安全检查'], maxHours: 44 },
    { name: '李娜', role: '操作员', skills: ['摩天轮操作', '旋转木马操作', '安全检查'], maxHours: 40 },
    { name: '王强', role: '操作员', skills: ['设备点检', '应急处置', '碰碰车操作'], maxHours: 44 },
    { name: '刘洋', role: '操作员', skills: ['过山车操作', '跳楼机操作', '安全检查'], maxHours: 42 },
    { name: '陈静', role: '演员', skills: ['舞蹈表演', '角色扮演', '互动主持'], maxHours: 36 },
    { name: '杨帆', role: '演员', skills: ['魔术表演', '角色扮演', '巡游表演'], maxHours: 36 },
    { name: '赵敏', role: '安保', skills: ['巡逻执勤', '人流疏导', '应急处置'], maxHours: 48 },
    { name: '周杰', role: '安保', skills: ['消防检查', '人流疏导', '应急处置'], maxHours: 48 },
    { name: '吴涛', role: '维修工', skills: ['机械维修', '电气维修', '液压系统'], maxHours: 44 },
    { name: '郑爽', role: '维修工', skills: ['PLC编程', '电气维修', '传感器校准'], maxHours: 44 },
    { name: '孙磊', role: '维修工', skills: ['机械维修', '液压系统', '设备安装'], maxHours: 44 },
    { name: '马丽', role: '客服', skills: ['游客咨询', '投诉处理', '票务服务'], maxHours: 40 },
    { name: '朱军', role: '客服', skills: ['广播播报', '游客咨询', '票务服务'], maxHours: 40 },
    { name: '胡蝶', role: '操作员', skills: ['4D影院操作', '鬼屋操作', '安全检查'], maxHours: 40 },
    { name: '林涛', role: '操作员', skills: ['漂流操作', '激流勇进操作', '安全检查'], maxHours: 42 }
  ];

  employeeData.forEach(emp => {
    const id = uuidv4();
    db.run(
      `INSERT INTO employees (id, name, role, skills, max_hours_per_week, current_hours, status)
       VALUES (?, ?, ?, ?, ?, 0, 'active')`,
      [id, emp.name, emp.role, emp.skills.join(','), emp.maxHours]
    );
  });

  const ticketTypes = [
    { type: 'adult', name: '成人票', price: 299, total_stock: 5000, sold_count: 1850, valid_days: 1 },
    { type: 'child', name: '儿童票', price: 199, total_stock: 3000, sold_count: 980, valid_days: 1 },
    { type: 'senior', name: '老年票', price: 199, total_stock: 2000, sold_count: 650, valid_days: 1 },
    { type: 'family', name: '家庭套票', price: 699, total_stock: 1000, sold_count: 320, valid_days: 1 },
    { type: 'annual', name: '年卡', price: 1999, total_stock: 500, sold_count: 125, valid_days: 365 },
    { type: 'fastpass', name: '快速通行证', price: 99, total_stock: 1000, sold_count: 450, valid_days: 1 }
  ];

  ticketTypes.forEach(t => {
    const id = uuidv4();
    db.run(
      `INSERT INTO tickets (id, type, name, price, total_stock, sold_count, valid_days, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, t.type, t.name, t.price, t.total_stock, t.sold_count, t.valid_days, `${t.name}，有效期${t.valid_days}天`]
    );
  });

  const weatherConditions = ['晴', '多云', '阴', '小雨', '中雨'];
  for (let i = 0; i < 14; i++) {
    const id = uuidv4();
    const date = dayjs().add(i, 'day').format('YYYY-MM-DD');
    db.run(
      `INSERT INTO weather_forecast (id, date, condition, temperature_min, temperature_max, precipitation, wind_speed)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, date, weatherConditions[Math.floor(Math.random() * weatherConditions.length)],
       Math.floor(Math.random() * 8) + 18,
       Math.floor(Math.random() * 10) + 28,
       Math.floor(Math.random() * 60),
       Math.floor(Math.random() * 15) + 5]
    );
  }

  const holidays = [
    { date: dayjs().add(2, 'day').format('YYYY-MM-DD'), name: '周末假期', type: '周末' },
    { date: dayjs().add(9, 'day').format('YYYY-MM-DD'), name: '周末假期', type: '周末' },
    { date: dayjs().add(14, 'day').format('YYYY-MM-DD'), name: '端午节', type: '法定假日' }
  ];

  holidays.forEach(h => {
    const id = uuidv4();
    db.run(
      `INSERT INTO holidays (id, date, name, type) VALUES (?, ?, ?, ?)`,
      [id, h.date, h.name, h.type]
    );
  });

  const facilities = db.exec('SELECT id, area FROM facilities')[0]?.values || [];
  for (let d = 0; d < 30; d++) {
    const date = dayjs().subtract(d, 'day').format('YYYY-MM-DD');
    
    facilities.forEach((f: any) => {
      const [facilityId, area] = f;
      const statId = uuidv4();
      db.run(
        `INSERT INTO statistics (id, date, facility_id, area, total_visitors, avg_wait_time, utilization_rate, revenue, period)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'daily')`,
        [statId, date, facilityId, area,
         Math.floor(Math.random() * 1500) + 500,
         Math.floor(Math.random() * 25) + 15,
         Math.random() * 30 + 50,
         Math.floor(Math.random() * 30000) + 10000]
      );
    });

    for (let h = 9; h < 21; h++) {
      facilities.forEach((f: any) => {
        const [facilityId, area] = f;
        const baseTraffic = h >= 11 && h <= 15 ? 120 : (h >= 10 && h <= 18 ? 80 : 40);
        const histId = uuidv4();
        db.run(
          `INSERT INTO historical_traffic (id, date, hour, facility_id, area, visitor_count)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [histId, date, h, facilityId, area, Math.floor(baseTraffic * (0.7 + Math.random() * 0.6))]
        );
      });
    }
  }

  const thresholds = [
    { parameter: 'rotation_speed', warning: 90, danger: 120 },
    { parameter: 'current', warning: 40, danger: 55 },
    { parameter: 'temperature', warning: 45, danger: 60 },
    { parameter: 'vibration', warning: 4, danger: 6 }
  ];

  facilities.forEach((f: any) => {
    const [facilityId] = f;
    thresholds.forEach(t => {
      const id = uuidv4();
      db.run(
        `INSERT INTO safety_thresholds (id, facility_id, parameter, warning_value, danger_value)
         VALUES (?, ?, ?, ?, ?)`,
        [id, facilityId, t.parameter, t.warning, t.danger]
      );
    });
  });

  db.run(
    `INSERT INTO evacuation_procedures (id, name, steps, contact_info, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [uuidv4(), '园区应急疏散流程', 
     '1. 立即停止所有游乐设施运行\n2. 启动园区广播系统播放疏散通知\n3. 各区域安保人员引导游客向最近安全出口疏散\n4. 操作人员引导游客从设施紧急出口撤离\n5. 在安全集合点清点人数\n6. 医护人员在集合点待命提供医疗援助\n7. 安保人员封锁危险区域防止人员进入\n8. 总指挥与外部应急力量保持联络',
     '应急指挥部: 110\n安全主管: 张经理 138****1234\n医疗急救: 120\n消防: 119']
  );
}

export { saveDatabase };
