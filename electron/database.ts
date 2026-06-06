import Database from 'better-sqlite3';
import path from 'path';
import { app } from 'electron';
import { generateMockData } from './mockData';

let db: Database.Database;

export function initDatabase() {
  const dbPath = path.join(app.getPath('userData'), 'amusement-park.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  
  createTables();
  
  const row = db.prepare('SELECT COUNT(*) as count FROM facilities').get() as { count: number };
  if (row.count === 0) {
    generateMockData(db);
  }
}

function createTables() {
  db.exec(`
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
  `);
}

export function getDb(): Database.Database {
  return db;
}
