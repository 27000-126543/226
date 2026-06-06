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
  const jsPDFModule = require('jspdf');
  const jsPDF = jsPDFModule.jsPDF || jsPDFModule.default || jsPDFModule;
  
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
  doc.text('Amusement Park Monthly Report', 105, 25, { align: 'center' });
  
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Period: ${startDate} to ${endDate}`, 105, 35, { align: 'center' });
  doc.text(`Generated: ${dayjs().format('YYYY-MM-DD HH:mm:ss')}`, 105, 42, { align: 'center' });

  let yPos = 60;
  const lineHeight = 7;
  
  function drawSection(title: string) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(title, 20, yPos);
    yPos += lineHeight + 3;
    doc.setDrawColor(200, 200, 200);
    doc.line(20, yPos, 190, yPos);
    yPos += lineHeight;
  }

  function drawRow(cols: string[], colWidths: number[], isHeader: boolean = false) {
    if (yPos > 270) {
      doc.addPage();
      yPos = 20;
    }
    doc.setFontSize(isHeader ? 11 : 10);
    doc.setFont('helvetica', isHeader ? 'bold' : 'normal');
    if (isHeader) {
      doc.setFillColor(240, 240, 240);
      doc.rect(20, yPos - 5, 170, lineHeight + 2, 'F');
    }
    let x = 20;
    cols.forEach((col, i) => {
      doc.text(String(col).substring(0, Math.floor(colWidths[i] / 2)), x, yPos);
      x += colWidths[i];
    });
    yPos += lineHeight + 2;
  }

  drawSection('1. Overview');
  drawRow(['Metric', 'Value'], [70, 100], true);
  drawRow(['Total Visitors', `${stats.summary.totalVisitors.toLocaleString()}`], [70, 100]);
  drawRow(['Avg Wait Time', `${stats.summary.avgWaitTime} min`], [70, 100]);
  drawRow(['Avg Utilization', `${stats.summary.avgUtilization}%`], [70, 100]);
  drawRow(['Total Revenue', `¥ ${stats.summary.totalRevenue.toLocaleString()}`], [70, 100]);
  drawRow(['Active Facilities', `${facilities.filter((f: any) => f.status === '运行中').length} / ${facilities.length}`], [70, 100]);

  yPos += 5;
  drawSection('2. Area Statistics');
  drawRow(['Area', 'Visitors', 'Revenue', 'Avg Wait'], [45, 35, 45, 45], true);
  Object.entries(stats.byArea).forEach(([area, data]: [string, any]) => {
    drawRow([
      area.substring(0, 8),
      String(data.visitors),
      `¥${(data.revenue / 1000).toFixed(0)}k`,
      `${data.avgWait}min`
    ], [45, 35, 45, 45]);
  });

  yPos += 5;
  drawSection('3. Ticket Sales');
  drawRow(['Ticket Type', 'Sold', 'Revenue'], [70, 40, 60], true);
  ticketStats.forEach((t: any) => {
    drawRow([
      String(t.name).substring(0, 15),
      String(t.sold || 0),
      `¥${((t.revenue || 0) / 1000).toFixed(1)}k`
    ], [70, 40, 60]);
  });

  yPos += 5;
  drawSection('4. Top Facilities');
  drawRow(['Facility', 'Area', 'Visitors', 'Util'], [50, 40, 40, 40], true);
  const topFacilities = facilities.map((f: any) => {
    const fStats = stats.data.filter((d: any) => d.facility_id === f.id);
    const totalVisitors = fStats.reduce((sum: number, d: any) => sum + d.total_visitors, 0);
    const avgUtil = fStats.length > 0
      ? Math.round(fStats.reduce((sum: number, d: any) => sum + d.utilization_rate, 0) / fStats.length)
      : 0;
    return { name: f.name, area: f.area, visitors: totalVisitors, util: avgUtil };
  }).sort((a: any, b: any) => b.visitors - a.visitors).slice(0, 8);
  
  topFacilities.forEach((f: any) => {
    drawRow([
      f.name.substring(0, 10),
      f.area.substring(0, 6),
      String(f.visitors),
      `${f.util}%`
    ], [50, 40, 40, 40]);
  });

  yPos += 8;
  doc.setFontSize(10);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(150, 150, 150);
  doc.text('--- End of Report ---', 105, Math.min(yPos + 10, 285), { align: 'center' });
  doc.text('Amusement Park Intelligent Management System', 105, Math.min(yPos + 18, 293), { align: 'center' });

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
