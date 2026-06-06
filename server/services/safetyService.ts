import { runQuery, runUpdate, runInsert } from '../database.js';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';

export const SAFETY_PARAMETERS = ['rotation_speed', 'current', 'temperature', 'vibration'];

export const PARAMETER_NAMES: Record<string, string> = {
  'rotation_speed': '转速',
  'current': '电流',
  'temperature': '温度',
  'vibration': '振动'
};

export const PARAMETER_UNITS: Record<string, string> = {
  'rotation_speed': 'RPM',
  'current': 'A',
  'temperature': '°C',
  'vibration': 'mm/s'
};

export const ALERT_SOUNDS: Record<string, string> = {
  'info': 'info_alert.mp3',
  'warning': 'warning_alert.mp3',
  'danger': 'danger_alert.mp3',
  'critical': 'critical_alert.mp3'
};

export async function getSafetyMonitoring() {
  return runQuery(
    `SELECT sm.*, f.name as facility_name, f.area
     FROM safety_monitoring sm 
     JOIN facilities f ON sm.facility_id = f.id`
  );
}

export async function updateSafetyParameter(facilityId: string, params: {
  rotation_speed?: number;
  current?: number;
  temperature?: number;
  vibration?: number;
}) {
  const thresholds = runQuery(
    'SELECT * FROM safety_thresholds WHERE facility_id = ?',
    [facilityId]
  );

  const thresholdMap: Record<string, { warning: number; danger: number }> = {};
  thresholds.forEach((t: any) => {
    thresholdMap[t.parameter] = { warning: t.warning_value, danger: t.danger_value };
  });

  let overallStatus = 'normal';
  const alerts: any[] = [];

  for (const param of SAFETY_PARAMETERS) {
    const value = params[param as keyof typeof params];
    if (value !== undefined && thresholdMap[param]) {
      const { warning, danger } = thresholdMap[param];
      
      let paramStatus = 'normal';
      if (value >= danger) {
        paramStatus = 'danger';
        overallStatus = 'danger';
      } else if (value >= warning) {
        paramStatus = 'warning';
        if (overallStatus !== 'danger') overallStatus = 'warning';
      }

      if (paramStatus !== 'normal') {
        const existingAlert = runQuery(
          `SELECT id FROM alerts 
           WHERE type = '设备异常' 
           AND source = ? 
           AND status = 'active'`,
          [`${facilityId}-${param}`]
        );

        if (existingAlert.length === 0) {
          const alertId = uuidv4();
          const level = paramStatus === 'danger' ? 'critical' : 'warning';
          const facility = runQuery('SELECT name FROM facilities WHERE id = ?', [facilityId])[0];
          
          runInsert(
            `INSERT INTO alerts (id, type, level, source, message, status)
             VALUES (?, '设备异常', ?, ?, ?, 'active')`,
            [
              alertId, 
              level, 
              `${facilityId}-${param}`, 
              `${facility?.name || '设施'} ${PARAMETER_NAMES[param]}参数异常！当前值: ${value}${PARAMETER_UNITS[param]}，${paramStatus === 'danger' ? '已超过危险阈值' : '已超过警告阈值'}，请立即处理！`
            ]
          );
          
          alerts.push({
            id: alertId,
            parameter: param,
            level,
            value,
            threshold: paramStatus === 'danger' ? danger : warning
          });
        }
      }
    }
  }

  runUpdate(
    `UPDATE safety_monitoring 
     SET rotation_speed = ?, current = ?, temperature = ?, vibration = ?, status = ?, timestamp = ?
     WHERE facility_id = ?`,
    [
      params.rotation_speed ?? null,
      params.current ?? null,
      params.temperature ?? null,
      params.vibration ?? null,
      overallStatus,
      new Date().toISOString(),
      facilityId
    ]
  );

  return {
    success: true,
    status: overallStatus,
    alerts,
    sound: alerts.length > 0 ? ALERT_SOUNDS[alerts[alerts.length - 1].level] : null
  };
}

export async function triggerEvacuation(reason: string = '紧急情况') {
  const alertId = uuidv4();
  runInsert(
    `INSERT INTO alerts (id, type, level, source, message, status)
     VALUES (?, '应急疏散', 'critical', '应急指挥中心', ?, 'active')`,
    [alertId, `园区启动应急疏散预案！原因：${reason}。请所有工作人员立即引导游客向最近安全出口疏散！`]
  );

  runUpdate(
    "UPDATE facilities SET status = '暂停' WHERE status = '运行中'"
  );

  const procedure = runQuery(
    'SELECT * FROM evacuation_procedures WHERE is_active = 1 LIMIT 1'
  )[0];

  return {
    success: true,
    alertId,
    procedure,
    message: '应急疏散已启动',
    sound: ALERT_SOUNDS['critical']
  };
}

export async function cancelEvacuation() {
  runUpdate(
    "UPDATE alerts SET status = 'resolved', resolved_at = ? WHERE type = '应急疏散' AND status = 'active'",
    [new Date().toISOString()]
  );

  runUpdate(
    "UPDATE facilities SET status = '运行中' WHERE status = '暂停'"
  );

  return { success: true, message: '应急疏散已解除' };
}

export async function getAlerts(limit: number = 50) {
  return runQuery(
    `SELECT * FROM alerts 
     ORDER BY 
       CASE status 
         WHEN 'active' THEN 1 
         ELSE 2 
       END,
       CASE level 
         WHEN 'critical' THEN 1 
         WHEN 'danger' THEN 2 
         WHEN 'warning' THEN 3 
         WHEN 'info' THEN 4 
       END,
       created_at DESC
     LIMIT ?`,
    [limit]
  );
}

export async function resolveAlert(alertId: string, resolvedBy?: string) {
  runUpdate(
    `UPDATE alerts 
     SET status = 'resolved', resolved_at = ?, resolved_by = ?
     WHERE id = ?`,
    [new Date().toISOString(), resolvedBy || 'system', alertId]
  );
  return { success: true };
}

export async function getEvacuationProcedure() {
  return runQuery('SELECT * FROM evacuation_procedures WHERE is_active = 1 LIMIT 1')[0];
}

export async function simulateSafetyParameters() {
  const monitorings = runQuery('SELECT * FROM safety_monitoring');
  const results: any[] = [];

  for (const mon of monitorings) {
    const shouldAnomaly = Math.random() < 0.1;
    
    const params: any = {
      rotation_speed: Math.random() * 60 + 40,
      current: Math.random() * 30 + 10,
      temperature: Math.random() * 15 + 25,
      vibration: Math.random() * 2.5 + 0.5
    };

    if (shouldAnomaly) {
      const anomalyParam = SAFETY_PARAMETERS[Math.floor(Math.random() * SAFETY_PARAMETERS.length)];
      if (anomalyParam === 'rotation_speed') params.rotation_speed = Math.random() * 40 + 100;
      if (anomalyParam === 'current') params.current = Math.random() * 20 + 45;
      if (anomalyParam === 'temperature') params.temperature = Math.random() * 20 + 50;
      if (anomalyParam === 'vibration') params.vibration = Math.random() * 3 + 4;
    }

    const result = await updateSafetyParameter(mon.facility_id, params);
    results.push({ facility_id: mon.facility_id, ...result });
  }

  return results;
}

export async function getThresholds(facilityId?: string) {
  if (facilityId) {
    return runQuery('SELECT * FROM safety_thresholds WHERE facility_id = ?', [facilityId]);
  }
  return runQuery('SELECT * FROM safety_thresholds');
}
