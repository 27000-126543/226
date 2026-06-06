import { runQuery } from '../database.js';
import dayjs from 'dayjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function getStatistics(params: {
  facility_id?: string;
  area?: string;
  start_date?: string;
  end_date?: string;
  period?: string;
}) {
  let query = `SELECT s.*, f.name as facility_name FROM statistics s 
               LEFT JOIN facilities f ON s.facility_id = f.id
               WHERE 1=1`;
  const queryParams: any[] = [];

  if (params.facility_id) {
    query += ' AND s.facility_id = ?';
    queryParams.push(params.facility_id);
  }
  if (params.area) {
    query += ' AND s.area = ?';
    queryParams.push(params.area);
  }
  if (params.start_date) {
    query += ' AND s.date >= ?';
    queryParams.push(params.start_date);
  }
  if (params.end_date) {
    query += ' AND s.date <= ?';
    queryParams.push(params.end_date);
  }
  if (params.period) {
    query += ' AND s.period = ?';
    queryParams.push(params.period);
  }

  query += ' ORDER BY s.date DESC';

  const data = runQuery(query, queryParams);

  const summary = {
    totalVisitors: data.reduce((sum: number, d: any) => sum + d.total_visitors, 0),
    avgWaitTime: data.length > 0 
      ? Math.round(data.reduce((sum: number, d: any) => sum + d.avg_wait_time, 0) / data.length) 
      : 0,
    avgUtilization: data.length > 0
      ? Math.round(data.reduce((sum: number, d: any) => sum + d.utilization_rate, 0) / data.length * 10) / 10
      : 0,
    totalRevenue: data.reduce((sum: number, d: any) => sum + d.revenue, 0)
  };

  const byArea: Record<string, { visitors: number; revenue: number; avgWait: number; count: number }> = {};
  data.forEach((d: any) => {
    if (d.area) {
      if (!byArea[d.area]) {
        byArea[d.area] = { visitors: 0, revenue: 0, avgWait: 0, count: 0 };
      }
      byArea[d.area].visitors += d.total_visitors;
      byArea[d.area].revenue += d.revenue;
      byArea[d.area].avgWait += d.avg_wait_time;
      byArea[d.area].count++;
    }
  });

  Object.keys(byArea).forEach(area => {
    byArea[area].avgWait = Math.round(byArea[area].avgWait / byArea[area].count);
  });

  return { data, summary, byArea };
}

export async function generateMonthlyReportPDF(year: number, month: number): Promise<Buffer> {
  const { createRequire } = await import('module');
  const require = createRequire(import.meta.url);
  
  const jsPDFModule = require('jspdf');
  const jsPDF = jsPDFModule.jsPDF || jsPDFModule.default || jsPDFModule;
  const autoTableModule = require('jspdf-autotable');
  const autoTable = autoTableModule.default || autoTableModule;
  
  const startDate = dayjs(`${year}-${month}-01`).format('YYYY-MM-DD');
  const endDate = dayjs(`${year}-${month}-01`).endOf('month').format('YYYY-MM-DD');

  const stats = await getStatistics({
    start_date: startDate,
    end_date: endDate,
    period: 'daily'
  });

  const tickets = runQuery('SELECT * FROM tickets');
  const ticketStats = runQuery(`
    SELECT t.name, COUNT(ts.id) as sold, SUM(t.price) as revenue
    FROM tickets t
    LEFT JOIN ticket_sales ts ON t.id = ts.ticket_id AND ts.sale_date >= ? AND ts.sale_date <= ?
    GROUP BY t.id, t.name
  `, [startDate, endDate]);

  const facilities = runQuery('SELECT * FROM facilities');

  const doc = new jsPDF();
  
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('游乐园月度运营报告', 105, 25, { align: 'center' });
  
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`报告期间: ${startDate} 至 ${endDate}`, 105, 35, { align: 'center' });
  doc.text(`生成时间: ${dayjs().format('YYYY-MM-DD HH:mm:ss')}`, 105, 42, { align: 'center' });

  let yPos = 60;
  
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('一、运营概况', 20, yPos);
  yPos += 10;

  const overviewData = [
    ['总游客量', `${stats.summary.totalVisitors.toLocaleString()} 人次`],
    ['平均排队时间', `${stats.summary.avgWaitTime} 分钟`],
    ['平均设备利用率', `${stats.summary.avgUtilization}%`],
    ['总营收', `¥ ${stats.summary.totalRevenue.toLocaleString()}`],
    ['运营设施数', `${facilities.filter((f: any) => f.status === '运行中').length} / ${facilities.length}`]
  ];

  autoTable(doc, {
    startY: yPos,
    head: [['指标', '数值']],
    body: overviewData,
    theme: 'grid',
    headStyles: { fillColor: [22, 119, 255], textColor: 255, fontSize: 10, fontStyle: 'bold' },
    bodyStyles: { fontSize: 10 },
    columnStyles: { 0: { cellWidth: 60 }, 1: { cellWidth: 80 } }
  });

  yPos = (doc as any).lastAutoTable.finalY + 15;

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('二、各区域运营数据', 20, yPos);
  yPos += 10;

  const areaData = Object.entries(stats.byArea).map(([area, data]: [string, any]) => [
    area,
    data.visitors.toLocaleString(),
    `¥ ${data.revenue.toLocaleString()}`,
    `${data.avgWait} 分钟`
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [['区域', '游客量', '营收', '平均排队时间']],
    body: areaData,
    theme: 'grid',
    headStyles: { fillColor: [82, 196, 26], textColor: 255, fontSize: 9, fontStyle: 'bold' },
    bodyStyles: { fontSize: 9 }
  });

  yPos = (doc as any).lastAutoTable.finalY + 15;

  if (yPos > 250) {
    doc.addPage();
    yPos = 20;
  }

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('三、票务销售统计', 20, yPos);
  yPos += 10;

  const ticketData = ticketStats.map((t: any) => [
    t.name,
    t.sold || 0,
    `¥ ${(t.revenue || 0).toLocaleString()}`
  ]);

  autoTable(doc, {
    startY: yPos,
    head: [['票种', '销售量', '销售额']],
    body: ticketData,
    theme: 'grid',
    headStyles: { fillColor: [250, 173, 20], textColor: 255, fontSize: 10, fontStyle: 'bold' },
    bodyStyles: { fontSize: 10 }
  });

  yPos = (doc as any).lastAutoTable.finalY + 15;

  if (yPos > 250) {
    doc.addPage();
    yPos = 20;
  }

  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('四、设施运营明细', 20, yPos);
  yPos += 10;

  const facilityStats: any[] = [];
  facilities.forEach((f: any) => {
    const fStats = stats.data.filter((d: any) => d.facility_id === f.id);
    const totalVisitors = fStats.reduce((sum: number, d: any) => sum + d.total_visitors, 0);
    const avgWait = fStats.length > 0 
      ? Math.round(fStats.reduce((sum: number, d: any) => sum + d.avg_wait_time, 0) / fStats.length)
      : 0;
    const avgUtil = fStats.length > 0
      ? Math.round(fStats.reduce((sum: number, d: any) => sum + d.utilization_rate, 0) / fStats.length)
      : 0;
    
    facilityStats.push([
      f.name,
      f.area,
      f.status,
      totalVisitors.toLocaleString(),
      `${avgWait} 分钟`,
      `${avgUtil}%`
    ]);
  });

  autoTable(doc, {
    startY: yPos,
    head: [['设施名称', '区域', '状态', '游客量', '平均排队', '利用率']],
    body: facilityStats,
    theme: 'grid',
    headStyles: { fillColor: [135, 206, 235], textColor: [0, 0, 0], fontSize: 8, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8 }
  });

  yPos = (doc as any).lastAutoTable.finalY + 10;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(150, 150, 150);
  doc.text('--- 报告结束 ---', 105, Math.min(yPos + 10, 285), { align: 'center' });
  doc.text('游乐园智能调度与设备管理系统', 105, Math.min(yPos + 18, 293), { align: 'center' });

  return Buffer.from(doc.output('arraybuffer'));
}

export async function getRealTimeDashboardData() {
  const facilities = runQuery('SELECT * FROM facilities');
  const traffic = runQuery('SELECT * FROM real_time_traffic');
  const alerts = runQuery("SELECT * FROM alerts WHERE status = 'active'");
  const tickets = runQuery('SELECT * FROM tickets');
  
  const today = dayjs().format('YYYY-MM-DD');
  const todayStats = runQuery('SELECT * FROM statistics WHERE date = ? AND period = ?', [today, 'daily']);
  
  const todayRevenue = todayStats.reduce((sum: number, s: any) => sum + s.revenue, 0);
  const todayVisitors = todayStats.reduce((sum: number, s: any) => sum + s.total_visitors, 0);

  return {
    facilities: {
      total: facilities.length,
      running: facilities.filter((f: any) => f.status === '运行中').length,
      maintenance: facilities.filter((f: any) => f.status === '维护中').length
    },
    traffic: {
      totalVisitors: traffic.reduce((sum: number, t: any) => sum + t.current_visitors, 0),
      avgWaitTime: traffic.length > 0
        ? Math.round(traffic.reduce((sum: number, t: any) => sum + t.wait_time, 0) / traffic.length)
        : 0
    },
    alerts: {
      active: alerts.length,
      critical: alerts.filter((a: any) => a.level === 'critical').length,
      danger: alerts.filter((a: any) => a.level === 'danger').length
    },
    tickets: {
      totalSold: tickets.reduce((sum: number, t: any) => sum + t.sold_count, 0),
      todayRevenue
    },
    today: {
      visitors: todayVisitors,
      revenue: todayRevenue
    }
  };
}
