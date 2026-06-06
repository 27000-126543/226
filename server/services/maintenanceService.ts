import { runQuery, runInsert, runUpdate } from '../database.js';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';

export const MAINTENANCE_RUNS_THRESHOLD = 500;
export const MAINTENANCE_RUNTIME_THRESHOLD = 3000;
export const MAINTENANCE_DAYS_THRESHOLD = 30;

export const PARTS_MAP: Record<string, { name: string; quantity: number }[]> = {
  '定期保养': [
    { name: '润滑油', quantity: 2 },
    { name: '密封圈', quantity: 5 }
  ],
  '故障维修': [
    { name: '轴承', quantity: 2 },
    { name: '保险丝', quantity: 10 }
  ],
  '安全检查': [
    { name: '传感器', quantity: 1 },
    { name: '安全压杆', quantity: 1 }
  ],
  '零部件更换': [
    { name: '传动皮带', quantity: 2 },
    { name: '电机碳刷', quantity: 4 }
  ]
};

export const MAINTENANCE_TEAMS = ['维修一组', '维修二组', '维修三组'];

export async function checkAndGenerateMaintenanceOrders() {
  const facilities = runQuery('SELECT * FROM facilities');
  const generated: any[] = [];

  for (const facility of facilities) {
    const needsMaintenance = await checkFacilityNeedsMaintenance(facility);
    
    if (needsMaintenance.needed) {
      const existingPending = runQuery(
        `SELECT id FROM maintenance_orders 
         WHERE facility_id = ? AND status IN ('pending', 'in_progress')`,
        [facility.id]
      );

      if (existingPending.length === 0) {
        const order = await createMaintenanceOrder({
          facility_id: facility.id,
          type: needsMaintenance.type,
          priority: needsMaintenance.priority,
          description: needsMaintenance.reason,
          auto_generated: true
        });
        generated.push(order);
      }
    }
  }

  return { generated, count: generated.length };
}

async function checkFacilityNeedsMaintenance(facility: any) {
  const reasons: string[] = [];
  let type = '定期保养';
  let priority = '中';

  if (facility.total_runs >= MAINTENANCE_RUNS_THRESHOLD) {
    reasons.push(`运行次数达到${facility.total_runs}次，超过${MAINTENANCE_RUNS_THRESHOLD}次阈值`);
    type = '定期保养';
    priority = '高';
  }

  if (facility.total_runtime >= MAINTENANCE_RUNTIME_THRESHOLD) {
    reasons.push(`累计运行时长达到${facility.total_runtime}分钟，超过${MAINTENANCE_RUNTIME_THRESHOLD}分钟阈值`);
    type = '定期保养';
    priority = '高';
  }

  if (facility.next_maintenance_date) {
    const daysToMaintenance = dayjs(facility.next_maintenance_date).diff(dayjs(), 'day');
    if (daysToMaintenance <= 0) {
      reasons.push(`已超过计划维保日期${facility.next_maintenance_date}`);
      type = '定期保养';
      priority = '紧急';
    } else if (daysToMaintenance <= 3) {
      reasons.push(`距离计划维保日期${facility.next_maintenance_date}还有${daysToMaintenance}天`);
      type = '定期保养';
      priority = '中';
    }
  }

  if (facility.status === '维护中') {
    reasons.push('设施状态为维护中，需要检查维修进度');
    type = '故障维修';
    priority = '紧急';
  }

  if (reasons.length > 0) {
    return {
      needed: true,
      type,
      priority,
      reason: reasons.join('；')
    };
  }

  return { needed: false };
}

export async function createMaintenanceOrder(data: {
  facility_id: string;
  type: string;
  priority: string;
  description: string;
  assigned_team?: string;
  parts_needed?: string;
  estimated_duration?: number;
  auto_generated?: boolean;
}) {
  const id = uuidv4();
  const team = data.assigned_team || MAINTENANCE_TEAMS[Math.floor(Math.random() * MAINTENANCE_TEAMS.length)];
  const parts = data.parts_needed || PARTS_MAP[data.type]?.map(p => p.name).join('、') || '';
  const duration = data.estimated_duration || (data.type === '定期保养' ? 60 : data.type === '故障维修' ? 120 : 90);

  runInsert(
    `INSERT INTO maintenance_orders (id, facility_id, type, priority, description, assigned_team, status, parts_needed, estimated_duration)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
    [id, data.facility_id, data.type, data.priority, data.description, team, parts, duration]
  );

  return {
    id,
    ...data,
    assigned_team: team,
    parts_needed: parts,
    estimated_duration: duration,
    status: 'pending'
  };
}

export async function updateMaintenanceOrderStatus(orderId: string, status: string, userId?: string) {
  const order = runQuery('SELECT * FROM maintenance_orders WHERE id = ?', [orderId])[0];
  
  if (!order) {
    throw new Error('工单不存在');
  }

  if (status === 'in_progress' && order.status === 'pending') {
    await deductInventoryForOrder(orderId, order.parts_needed);
  }

  if (status === 'completed') {
    runUpdate(
      `UPDATE maintenance_orders 
       SET status = ?, completed_at = ?
       WHERE id = ?`,
      [status, new Date().toISOString(), orderId]
    );

    runUpdate(
      `UPDATE facilities 
       SET total_runs = 0, total_runtime = 0, last_maintenance_date = ?, next_maintenance_date = ?, status = '运行中'
       WHERE id = ?`,
      [dayjs().format('YYYY-MM-DD'), dayjs().add(30, 'day').format('YYYY-MM-DD'), order.facility_id]
    );
  } else {
    runUpdate(
      'UPDATE maintenance_orders SET status = ? WHERE id = ?',
      [status, orderId]
    );
  }

  return { success: true };
}

async function deductInventoryForOrder(orderId: string, partsNeeded: string) {
  if (!partsNeeded) return;

  const partsList = partsNeeded.split(/[、,，]/).map(p => p.trim()).filter(p => p);
  
  for (const partName of partsList) {
    const inventory = runQuery(
      'SELECT * FROM inventory WHERE name LIKE ?',
      [`%${partName}%`]
    )[0];

    if (inventory) {
      const deductAmount = 1;
      const newQuantity = Math.max(0, inventory.quantity - deductAmount);
      
      runUpdate(
        'UPDATE inventory SET quantity = ?, last_updated = ? WHERE id = ?',
        [newQuantity, new Date().toISOString(), inventory.id]
      );

      const logId = uuidv4();
      runInsert(
        `INSERT INTO inventory_logs (id, inventory_id, change_quantity, reason, related_order_id)
         VALUES (?, ?, ?, '维保工单消耗', ?)`,
        [logId, inventory.id, -deductAmount, orderId]
      );

      if (newQuantity <= inventory.min_stock) {
        const alertId = uuidv4();
        runInsert(
          `INSERT INTO alerts (id, type, level, source, message, status)
           VALUES (?, '库存预警', 'warning', '库存系统', ?, 'active')`,
          [alertId, `${inventory.name}库存已降至${newQuantity}${inventory.unit}，低于安全库存${inventory.min_stock}${inventory.unit}，请及时补货！`]
        );
      }
    }
  }
}

export async function getInventory() {
  const items = runQuery('SELECT * FROM inventory ORDER BY category');
  
  return items.map((item: any) => ({
    ...item,
    status: item.quantity <= 0 ? 'out_of_stock' :
            item.quantity <= item.min_stock ? 'low' :
            item.quantity <= item.min_stock * 1.5 ? 'warning' : 'normal'
  }));
}

export async function updateInventory(inventoryId: string, data: {
  quantity?: number;
  min_stock?: number;
  change_reason?: string;
}) {
  const current = runQuery('SELECT * FROM inventory WHERE id = ?', [inventoryId])[0];
  
  if (!current) {
    throw new Error('库存项目不存在');
  }

  const updates: string[] = [];
  const params: any[] = [];

  if (data.quantity !== undefined) {
    updates.push('quantity = ?');
    params.push(data.quantity);
    
    const logId = uuidv4();
    const change = data.quantity - current.quantity;
    runInsert(
      `INSERT INTO inventory_logs (id, inventory_id, change_quantity, reason, related_order_id)
       VALUES (?, ?, ?, ?, NULL)`,
      [logId, inventoryId, change, data.change_reason || '手动调整']
    );
  }
  
  if (data.min_stock !== undefined) {
    updates.push('min_stock = ?');
    params.push(data.min_stock);
  }

  if (updates.length > 0) {
    updates.push('last_updated = ?');
    params.push(new Date().toISOString(), inventoryId);
    
    runUpdate(
      `UPDATE inventory SET ${updates.join(', ')} WHERE id = ?`,
      params
    );
  }

  return { success: true };
}

export async function getMaintenanceOrders() {
  return runQuery(
    `SELECT mo.*, f.name as facility_name 
     FROM maintenance_orders mo 
     JOIN facilities f ON mo.facility_id = f.id
     ORDER BY 
       CASE mo.priority 
         WHEN '紧急' THEN 1 
         WHEN '高' THEN 2 
         WHEN '中' THEN 3 
         WHEN '低' THEN 4 
       END,
       mo.created_at DESC`
  );
}
