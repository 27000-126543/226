import { runQuery, runUpdate, runInsert } from '../database.js';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';

export const AREA_CAPACITY: Record<string, number> = {
  '欢乐时光区': 800,
  '冒险世界': 1200,
  '梦幻王国': 1000,
  '水上乐园': 600,
  '未来科技城': 900,
  '童话小镇': 700,
  '探险岛': 500
};

export const WARNING_THRESHOLD = 0.7;
export const DANGER_THRESHOLD = 0.85;

export async function getRealTimeTraffic() {
  const traffic = runQuery(
    `SELECT rtt.*, f.name as facility_name 
     FROM real_time_traffic rtt 
     JOIN facilities f ON rtt.facility_id = f.id`
  );

  const areaTraffic: Record<string, { current: number; capacity: number; density: number; level: string }> = {};
  
  Object.keys(AREA_CAPACITY).forEach(area => {
    const areaFacilities = traffic.filter((t: any) => t.area === area);
    const currentVisitors = areaFacilities.reduce((sum: number, f: any) => sum + f.current_visitors, 0);
    const capacity = AREA_CAPACITY[area];
    const density = currentVisitors / capacity;
    
    let level = 'normal';
    if (density >= DANGER_THRESHOLD) level = 'danger';
    else if (density >= WARNING_THRESHOLD) level = 'warning';
    
    areaTraffic[area] = {
      current: currentVisitors,
      capacity,
      density: Math.round(density * 100),
      level
    };
  });

  return {
    traffic,
    areaTraffic,
    totalVisitors: traffic.reduce((sum: number, t: any) => sum + t.current_visitors, 0),
    avgWaitTime: traffic.length > 0 
      ? Math.round(traffic.reduce((sum: number, t: any) => sum + t.wait_time, 0) / traffic.length)
      : 0
  };
}

export async function updateTraffic(facilityId: string, data: {
  queue_length: number;
  wait_time: number;
  current_visitors: number;
}) {
  const facility = runQuery(
    'SELECT area FROM facilities WHERE id = ?',
    [facilityId]
  )[0];

  if (!facility) {
    throw new Error('设施不存在');
  }

  runUpdate(
    `UPDATE real_time_traffic 
     SET queue_length = ?, wait_time = ?, current_visitors = ?, area = ?, timestamp = ?
     WHERE facility_id = ?`,
    [data.queue_length, data.wait_time, data.current_visitors, facility.area, new Date().toISOString(), facilityId]
  );

  const result = await checkAreaCapacityAlert(facility.area);
  return { success: true, alert: result };
}

async function checkAreaCapacityAlert(area: string) {
  const traffic = runQuery(
    'SELECT current_visitors FROM real_time_traffic WHERE area = ?',
    [area]
  );

  const currentVisitors = traffic.reduce((sum: number, t: any) => sum + t.current_visitors, 0);
  const capacity = AREA_CAPACITY[area] || 1000;
  const density = currentVisitors / capacity;

  const existingActiveAlerts = runQuery(
    `SELECT id FROM alerts 
     WHERE type = '客流预警' 
     AND source = ? 
     AND status = 'active'`,
    [`${area}区域`]
  );

  if (density >= DANGER_THRESHOLD) {
    if (existingActiveAlerts.length === 0) {
      const alertId = uuidv4();
      runInsert(
        `INSERT INTO alerts (id, type, level, source, message, status)
         VALUES (?, '客流预警', 'danger', ?, ?, 'active')`,
        [alertId, `${area}区域`, `${area}区域客流密度达到${Math.round(density * 100)}%，超过容量阈值！请立即启动人流疏导预案。`]
      );
      return { triggered: true, level: 'danger', area, density };
    }
  } else if (density >= WARNING_THRESHOLD) {
    const dangerAlerts = existingActiveAlerts.filter((a: any) => a.level === 'danger');
    if (dangerAlerts.length > 0) {
      dangerAlerts.forEach((a: any) => {
        runUpdate(
          "UPDATE alerts SET status = 'resolved', resolved_at = ? WHERE id = ?",
          [new Date().toISOString(), a.id]
        );
      });
    }
    
    const warningAlerts = existingActiveAlerts.filter((a: any) => a.level === 'warning');
    if (warningAlerts.length === 0) {
      const alertId = uuidv4();
      runInsert(
        `INSERT INTO alerts (id, type, level, source, message, status)
         VALUES (?, '客流预警', 'warning', ?, ?, 'active')`,
        [alertId, `${area}区域`, `${area}区域客流密度达到${Math.round(density * 100)}%，请注意关注。`]
      );
      return { triggered: true, level: 'warning', area, density };
    }
  } else {
    if (existingActiveAlerts.length > 0) {
      existingActiveAlerts.forEach((a: any) => {
        runUpdate(
          "UPDATE alerts SET status = 'resolved', resolved_at = ? WHERE id = ?",
          [new Date().toISOString(), a.id]
        );
      });
    }
  }

  return { triggered: false, area, density };
}

export async function updateFastPassStrategy(facilityId: string, data: {
  enabled: boolean;
  max_passes_per_hour: number;
  min_wait_time_threshold: number;
}) {
  runUpdate(
    `UPDATE fast_pass_strategy 
     SET enabled = ?, max_passes_per_hour = ?, min_wait_time_threshold = ?, last_updated = ?
     WHERE facility_id = ?`,
    [data.enabled ? 1 : 0, data.max_passes_per_hour, data.min_wait_time_threshold, new Date().toISOString(), facilityId]
  );
  return { success: true };
}

export async function allocateFastPass(facilityId: string) {
  const strategy = runQuery(
    'SELECT * FROM fast_pass_strategy WHERE facility_id = ? AND enabled = 1',
    [facilityId]
  )[0];

  if (!strategy) {
    return { success: false, message: '该设施未启用快速通行证' };
  }

  const traffic = runQuery(
    'SELECT wait_time FROM real_time_traffic WHERE facility_id = ?',
    [facilityId]
  )[0];

  if (!traffic || traffic.wait_time < strategy.min_wait_time_threshold) {
    return { success: false, message: '排队时间未达到发放阈值' };
  }

  if (strategy.current_allocated >= strategy.max_passes_per_hour) {
    return { success: false, message: '本小时快速通行证已发放完毕' };
  }

  runUpdate(
    'UPDATE fast_pass_strategy SET current_allocated = current_allocated + 1 WHERE id = ?',
    [strategy.id]
  );

  return {
    success: true,
    passCode: `FP-${facilityId.slice(0, 8)}-${Date.now()}`,
    estimatedTime: dayjs().add(Math.floor(traffic.wait_time * 0.3), 'minute').format('HH:mm')
  };
}

export async function simulateTrafficUpdate() {
  const trafficList = runQuery('SELECT * FROM real_time_traffic');
  
  trafficList.forEach((traffic: any) => {
    const delta = Math.floor(Math.random() * 21) - 10;
    const newQueueLength = Math.max(0, Math.min(150, traffic.queue_length + delta));
    const newWaitTime = Math.max(0, Math.min(120, Math.floor(newQueueLength * 0.6)));
    const newVisitors = Math.max(0, Math.min(500, traffic.current_visitors + Math.floor(Math.random() * 41) - 20));
    
    runUpdate(
      `UPDATE real_time_traffic 
       SET queue_length = ?, wait_time = ?, current_visitors = ?, timestamp = ?
       WHERE id = ?`,
      [newQueueLength, newWaitTime, newVisitors, new Date().toISOString(), traffic.id]
    );

    checkAreaCapacityAlert(traffic.area);
  });

  return getRealTimeTraffic();
}
