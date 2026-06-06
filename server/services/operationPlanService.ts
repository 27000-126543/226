import { runQuery, runInsert } from '../database.js';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';

export interface OperationPlanParams {
  date: string;
}

export async function generateOperationPlan(date: string) {
  const existingPlans = runQuery(
    'SELECT id FROM operation_plans WHERE date = ?',
    [date]
  );
  
  if (existingPlans.length > 0) {
    return { success: false, message: '该日期运营计划已存在', generated: 0 };
  }

  const facilities = runQuery(
    "SELECT * FROM facilities WHERE status = '运行中'"
  );

  const weather = runQuery(
    'SELECT * FROM weather_forecast WHERE date = ?',
    [date]
  )[0];

  const holiday = runQuery(
    'SELECT * FROM holidays WHERE date = ?',
    [date]
  )[0];

  const dayOfWeek = dayjs(date).day();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  let baseMultiplier = 1.0;
  
  if (holiday) {
    baseMultiplier = holiday.type === '法定假日' ? 1.8 : 1.5;
  } else if (isWeekend) {
    baseMultiplier = 1.3;
  }

  if (weather) {
    if (weather.condition.includes('雨') || weather.condition.includes('雷')) {
      baseMultiplier *= 0.5;
    } else if (weather.condition === '多云' || weather.condition === '阴') {
      baseMultiplier *= 1.05;
    }
    
    if (weather.temperature_max > 35) {
      baseMultiplier *= 0.8;
    } else if (weather.temperature_max >= 25 && weather.temperature_max <= 30) {
      baseMultiplier *= 1.1;
    }
  }

  const historicalTraffic = runQuery(
    `SELECT AVG(visitor_count) as avg_visitors 
     FROM historical_traffic 
     WHERE date >= ? AND date <= ?`,
    [dayjs(date).subtract(30, 'day').format('YYYY-MM-DD'), dayjs(date).subtract(1, 'day').format('YYYY-MM-DD')]
  )[0];

  const avgHistoricalVisitors = historicalTraffic?.avg_visitors || 80;

  let generated = 0;
  const plans: any[] = [];

  facilities.forEach((facility: any) => {
    const id = uuidv4();
    
    let startTime = '09:00';
    let endTime = '21:00';
    
    if (weather && (weather.condition.includes('雨') || weather.condition.includes('雷'))) {
      if (facility.type === '激流勇进' || facility.type === '漂流' || facility.type === '过山车' || facility.type === '大摆锤') {
        endTime = '17:00';
      }
    }

    if (weather && weather.temperature_max > 35) {
      if (facility.type === '摩天轮' || facility.type === '旋转木马') {
        startTime = '08:00';
        endTime = '11:00';
      } else if (facility.type === '激流勇进' || facility.type === '漂流') {
        startTime = '10:00';
        endTime = '22:00';
      }
    }

    const startHour = parseInt(startTime.split(':')[0]);
    const endHour = parseInt(endTime.split(':')[0]);
    const operatingHours = endHour - startHour;
    const shifts = Math.ceil(operatingHours / 4);

    const capacityPerHour = Math.floor(facility.capacity * (60 / facility.duration));
    const estimatedVisitors = Math.floor(capacityPerHour * operatingHours * baseMultiplier * 0.7);

    runInsert(
      `INSERT INTO operation_plans (id, date, facility_id, start_time, end_time, shifts, estimated_visitors, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled')`,
      [id, date, facility.id, startTime, endTime, shifts, estimatedVisitors]
    );

    plans.push({
      id,
      date,
      facility_id: facility.id,
      facility_name: facility.name,
      area: facility.area,
      start_time: startTime,
      end_time: endTime,
      shifts,
      estimated_visitors: estimatedVisitors,
      status: 'scheduled'
    });

    generated++;
  });

  return {
    success: true,
    message: `成功生成 ${generated} 条运营计划`,
    generated,
    plans,
    factors: {
      holiday: holiday ? holiday.name : null,
      isWeekend,
      weather: weather?.condition || null,
      baseMultiplier,
      avgHistoricalVisitors
    }
  };
}

export async function getOperationPlans(date: string) {
  return runQuery(
    `SELECT op.*, f.name as facility_name, f.area 
     FROM operation_plans op 
     JOIN facilities f ON op.facility_id = f.id 
     WHERE op.date = ?
     ORDER BY op.start_time`,
    [date]
  );
}
