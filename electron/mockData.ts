import Database from 'better-sqlite3';
import { v4 as uuidv4 } from 'uuid';

const facilityTypes = ['过山车', '摩天轮', '旋转木马', '激流勇进', '跳楼机', '大摆锤', '海盗船', '碰碰车', '4D影院', '鬼屋', '漂流', '小飞象', '旋转杯', '云霄飞车', '太空梭'];
const areas = ['欢乐时光区', '冒险世界', '梦幻王国', '水上乐园', '未来科技城', '童话小镇', '探险岛'];
const statuses = ['运行中', '维护中', '暂停', '关闭'];

const facilityNames = [
  { name: '雷霆过山车', type: '过山车', area: '冒险世界', x: 150, y: 120 },
  { name: '梦幻摩天轮', type: '摩天轮', area: '梦幻王国', x: 400, y: 100 },
  { name: '旋转木马', type: '旋转木马', area: '童话小镇', x: 600, y: 150 },
  { name: '激流探险', type: '激流勇进', area: '水上乐园', x: 200, y: 300 },
  { name: '太空坠落', type: '跳楼机', area: '未来科技城', x: 700, y: 250 },
  { name: '疯狂大摆锤', type: '大摆锤', area: '冒险世界', x: 100, y: 250 },
  { name: '加勒比海盗', type: '海盗船', area: '探险岛', x: 500, y: 350 },
  { name: '欢乐碰碰车', type: '碰碰车', area: '欢乐时光区', x: 350, y: 280 },
  { name: '星际探险', type: '4D影院', area: '未来科技城', x: 650, y: 400 },
  { name: '惊魂鬼屋', type: '鬼屋', area: '冒险世界', x: 250, y: 450 },
  { name: '大峡谷漂流', type: '漂流', area: '探险岛', x: 450, y: 500 },
  { name: '小飞象', type: '小飞象', area: '童话小镇', x: 150, y: 550 },
  { name: '旋转咖啡杯', type: '旋转杯', area: '欢乐时光区', x: 550, y: 200 },
  { name: '垂直过山车', type: '云霄飞车', area: '冒险世界', x: 300, y: 380 },
  { name: '太空梭', type: '太空梭', area: '未来科技城', x: 750, y: 500 }
];

const employeeNames = ['张伟', '李娜', '王强', '刘洋', '陈静', '杨帆', '赵敏', '周杰', '吴涛', '郑爽', '孙磊', '马丽', '朱军', '胡蝶', '林涛'];
const roles = ['操作员', '演员', '安保', '维修工', '客服'];
const skillsMap: Record<string, string[]> = {
  '操作员': ['过山车操作', '摩天轮操作', '设备点检', '安全检查'],
  '演员': ['舞蹈表演', '角色扮演', '互动主持', '魔术表演'],
  '安保': ['巡逻执勤', '人流疏导', '应急处置', '消防检查'],
  '维修工': ['机械维修', '电气维修', '液压系统', 'PLC编程'],
  '客服': ['游客咨询', '投诉处理', '票务服务', '广播播报']
};

const ticketTypes = [
  { type: 'adult', name: '成人票', price: 299, total_stock: 5000, valid_days: 1 },
  { type: 'child', name: '儿童票', price: 199, total_stock: 3000, valid_days: 1 },
  { type: 'senior', name: '老年票', price: 199, total_stock: 2000, valid_days: 1 },
  { type: 'family', name: '家庭套票', price: 699, total_stock: 1000, valid_days: 1 },
  { type: 'annual', name: '年卡', price: 1999, total_stock: 500, valid_days: 365 },
  { type: 'fastpass', name: '快速通行证', price: 99, total_stock: 1000, valid_days: 1 }
];

const inventoryItems = [
  { name: '轴承', category: '机械零件', quantity: 50, min_stock: 20, unit: '个' },
  { name: '液压油', category: '润滑油', quantity: 100, min_stock: 30, unit: '升' },
  { name: '保险丝', category: '电气元件', quantity: 200, min_stock: 50, unit: '个' },
  { name: '传动皮带', category: '机械零件', quantity: 30, min_stock: 10, unit: '条' },
  { name: '电机碳刷', category: '电气元件', quantity: 40, min_stock: 15, unit: '副' },
  { name: '安全压杆', category: '安全装置', quantity: 20, min_stock: 5, unit: '个' },
  { name: '密封圈', category: '密封件', quantity: 100, min_stock: 30, unit: '个' },
  { name: 'PLC模块', category: '电子元件', quantity: 10, min_stock: 3, unit: '块' }
];

const weatherConditions = ['晴', '多云', '阴', '小雨', '中雨', '雷阵雨'];

const holidayList = [
  { date: '2026-01-01', name: '元旦', type: '法定假日' },
  { date: '2026-02-17', name: '春节', type: '法定假日' },
  { date: '2026-04-05', name: '清明节', type: '法定假日' },
  { date: '2026-05-01', name: '劳动节', type: '法定假日' },
  { date: '2026-06-01', name: '儿童节', type: '特殊节日' },
  { date: '2026-06-20', name: '端午节', type: '法定假日' },
  { date: '2026-10-01', name: '国庆节', type: '法定假日' }
];

export function generateMockData(db: Database.Database) {
  const insertFacility = db.prepare(`
    INSERT INTO facilities (id, name, type, capacity, duration, height_limit, status, area, 
      x_position, y_position, total_runs, total_runtime, last_maintenance_date, next_maintenance_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  facilityNames.forEach((f, idx) => {
    insertFacility.run(
      uuidv4(),
      f.name,
      f.type,
      Math.floor(Math.random() * 30) + 10,
      Math.floor(Math.random() * 10) + 3,
      Math.random() > 0.5 ? Math.floor(Math.random() * 50) + 100 : 0,
      idx < 12 ? '运行中' : (Math.random() > 0.5 ? '维护中' : '运行中'),
      f.area,
      f.x,
      f.y,
      Math.floor(Math.random() * 1000) + 100,
      Math.floor(Math.random() * 5000) + 500,
      '2026-05-15',
      '2026-06-15'
    );
  });

  const facilities = db.prepare('SELECT id FROM facilities').all() as { id: string }[];

  const insertTraffic = db.prepare(`
    INSERT INTO real_time_traffic (id, facility_id, timestamp, queue_length, wait_time, current_visitors, area)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  facilities.forEach(f => {
    const facility = db.prepare('SELECT area FROM facilities WHERE id = ?').get(f.id) as { area: string };
    insertTraffic.run(
      uuidv4(),
      f.id,
      new Date().toISOString(),
      Math.floor(Math.random() * 80) + 5,
      Math.floor(Math.random() * 60) + 10,
      Math.floor(Math.random() * 200) + 50,
      facility.area
    );
  });

  const insertFastPass = db.prepare(`
    INSERT INTO fast_pass_strategy (id, facility_id, max_passes_per_hour, min_wait_time_threshold)
    VALUES (?, ?, ?, ?)
  `);

  facilities.forEach(f => {
    insertFastPass.run(uuidv4(), f.id, Math.floor(Math.random() * 50) + 20, Math.floor(Math.random() * 20) + 15);
  });

  const insertMaintenance = db.prepare(`
    INSERT INTO maintenance_orders (id, facility_id, type, priority, description, assigned_team, status, parts_needed, estimated_duration)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const maintenanceTypes = ['定期保养', '故障维修', '安全检查', '零部件更换'];
  const priorities = ['低', '中', '高', '紧急'];
  const teams = ['维修一组', '维修二组', '维修三组'];
  const statusesM = ['pending', 'in_progress', 'completed'];

  for (let i = 0; i < 8; i++) {
    const randomFacility = facilities[Math.floor(Math.random() * facilities.length)];
    insertMaintenance.run(
      uuidv4(),
      randomFacility.id,
      maintenanceTypes[Math.floor(Math.random() * maintenanceTypes.length)],
      priorities[Math.floor(Math.random() * priorities.length)],
      '设备运行时长达到维保阈值，需要进行例行检查和保养',
      Math.random() > 0.3 ? teams[Math.floor(Math.random() * teams.length)] : null,
      statusesM[Math.floor(Math.random() * statusesM.length)],
      '轴承、密封圈',
      Math.floor(Math.random() * 180) + 30
    );
  }

  const insertInventory = db.prepare(`
    INSERT INTO inventory (id, name, category, quantity, min_stock, unit)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  inventoryItems.forEach(item => {
    insertInventory.run(uuidv4(), item.name, item.category, item.quantity, item.min_stock, item.unit);
  });

  const insertEmployee = db.prepare(`
    INSERT INTO employees (id, name, role, skills, max_hours_per_week, current_hours, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  employeeNames.forEach((name, idx) => {
    const role = roles[idx % roles.length];
    const skills = skillsMap[role].slice(0, Math.floor(Math.random() * 2) + 2).join(',');
    insertEmployee.run(
      uuidv4(),
      name,
      role,
      skills,
      40 + Math.floor(Math.random() * 8),
      Math.floor(Math.random() * 30),
      'active'
    );
  });

  const insertTicket = db.prepare(`
    INSERT INTO tickets (id, type, name, price, total_stock, sold_count, valid_days, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  ticketTypes.forEach(t => {
    insertTicket.run(
      uuidv4(),
      t.type,
      t.name,
      t.price,
      t.total_stock,
      Math.floor(t.total_stock * (0.3 + Math.random() * 0.4)),
      t.valid_days,
      `${t.name}，有效期${t.valid_days}天`
    );
  });

  const insertAlert = db.prepare(`
    INSERT INTO alerts (id, type, level, source, message, status)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const alertTypes = ['设备异常', '客流预警', '安全告警', '库存预警'];
  const alertLevels = ['info', 'warning', 'danger', 'critical'];
  const alertMessages = [
    '雷霆过山车转速超过正常范围，需要检查',
    '冒险世界区域客流密度达到85%',
    '轴承库存接近安全库存阈值',
    '梦幻摩天轮温度传感器读数异常'
  ];

  for (let i = 0; i < 5; i++) {
    insertAlert.run(
      uuidv4(),
      alertTypes[Math.floor(Math.random() * alertTypes.length)],
      alertLevels[Math.floor(Math.random() * alertLevels.length)],
      '系统监测',
      alertMessages[Math.floor(Math.random() * alertMessages.length)],
      Math.random() > 0.5 ? 'active' : 'resolved'
    );
  }

  const insertSafety = db.prepare(`
    INSERT INTO safety_monitoring (id, facility_id, timestamp, rotation_speed, current, temperature, vibration, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  facilities.forEach(f => {
    insertSafety.run(
      uuidv4(),
      f.id,
      new Date().toISOString(),
      Math.random() * 100 + 50,
      Math.random() * 50 + 10,
      Math.random() * 30 + 25,
      Math.random() * 5 + 0.5,
      Math.random() > 0.9 ? 'warning' : 'normal'
    );
  });

  const insertWeather = db.prepare(`
    INSERT INTO weather_forecast (id, date, condition, temperature_min, temperature_max, precipitation, wind_speed)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (let i = 0; i < 7; i++) {
    const date = new Date();
    date.setDate(date.getDate() + i);
    insertWeather.run(
      uuidv4(),
      date.toISOString().split('T')[0],
      weatherConditions[Math.floor(Math.random() * weatherConditions.length)],
      Math.floor(Math.random() * 10) + 18,
      Math.floor(Math.random() * 10) + 28,
      Math.floor(Math.random() * 50),
      Math.floor(Math.random() * 20) + 5
    );
  }

  const insertHoliday = db.prepare(`
    INSERT INTO holidays (id, date, name, type)
    VALUES (?, ?, ?, ?)
  `);

  holidayList.forEach(h => {
    insertHoliday.run(uuidv4(), h.date, h.name, h.type);
  });

  const insertStat = db.prepare(`
    INSERT INTO statistics (id, date, facility_id, area, total_visitors, avg_wait_time, utilization_rate, revenue, period)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let d = 0; d < 30; d++) {
    const date = new Date();
    date.setDate(date.getDate() - d);
    const dateStr = date.toISOString().split('T')[0];
    
    facilities.forEach(f => {
      const facility = db.prepare('SELECT area FROM facilities WHERE id = ?').get(f.id) as { area: string };
      insertStat.run(
        uuidv4(),
        dateStr,
        f.id,
        facility.area,
        Math.floor(Math.random() * 2000) + 500,
        Math.floor(Math.random() * 30) + 10,
        Math.random() * 40 + 40,
        Math.floor(Math.random() * 50000) + 10000,
        'daily'
      );
    });
  }

  const insertHistorical = db.prepare(`
    INSERT INTO historical_traffic (id, date, hour, facility_id, area, visitor_count)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (let d = 0; d < 7; d++) {
    const date = new Date();
    date.setDate(date.getDate() - d);
    const dateStr = date.toISOString().split('T')[0];
    
    for (let h = 9; h < 21; h++) {
      facilities.forEach(f => {
        const facility = db.prepare('SELECT area FROM facilities WHERE id = ?').get(f.id) as { area: string };
        const baseTraffic = h >= 11 && h <= 15 ? 150 : (h >= 10 && h <= 18 ? 100 : 50);
        insertHistorical.run(
          uuidv4(),
          dateStr,
          h,
          f.id,
          facility.area,
          Math.floor(baseTraffic * (0.8 + Math.random() * 0.4))
        );
      });
    }
  }
}
