import { runQuery, runInsert, runUpdate } from '../database.js';
import { v4 as uuidv4 } from 'uuid';
import QRCode from 'qrcode';
import dayjs from 'dayjs';

export async function getTickets() {
  return runQuery('SELECT * FROM tickets ORDER BY price DESC');
}

export async function updateTicket(ticketId: string, data: {
  name?: string;
  price?: number;
  total_stock?: number;
  valid_days?: number;
  description?: string;
}) {
  const ticket = runQuery('SELECT * FROM tickets WHERE id = ?', [ticketId])[0];
  
  if (!ticket) {
    throw new Error('票种不存在');
  }

  const updates: string[] = [];
  const params: any[] = [];

  if (data.name !== undefined) { updates.push('name = ?'); params.push(data.name); }
  if (data.price !== undefined) { updates.push('price = ?'); params.push(data.price); }
  if (data.total_stock !== undefined) { 
    if (data.total_stock < ticket.sold_count) {
      throw new Error('总库存不能小于已售数量');
    }
    updates.push('total_stock = ?'); 
    params.push(data.total_stock); 
  }
  if (data.valid_days !== undefined) { updates.push('valid_days = ?'); params.push(data.valid_days); }
  if (data.description !== undefined) { updates.push('description = ?'); params.push(data.description); }

  if (updates.length > 0) {
    params.push(ticketId);
    runUpdate(`UPDATE tickets SET ${updates.join(', ')} WHERE id = ?`, params);
  }

  return { success: true };
}

export async function generateTicketQRCode(ticketId: string) {
  const ticket = runQuery('SELECT * FROM tickets WHERE id = ?', [ticketId])[0];
  
  if (!ticket) {
    throw new Error('票种不存在');
  }

  const remaining = ticket.total_stock - ticket.sold_count;
  if (remaining <= 0) {
    return { success: false, message: '该票种已售罄' };
  }

  const saleId = uuidv4();
  const ticketCode = `TICKET-${ticket.type.toUpperCase()}-${saleId.slice(0, 8).toUpperCase()}-${Date.now()}`;
  
  const qrDataUrl = await QRCode.toDataURL(ticketCode, {
    width: 256,
    margin: 2,
    color: {
      dark: '#000000',
      light: '#ffffff'
    }
  });

  runInsert(
    `INSERT INTO ticket_sales (id, ticket_id, qr_code, sale_date, status)
     VALUES (?, ?, ?, ?, 'valid')`,
    [saleId, ticketId, ticketCode, dayjs().format('YYYY-MM-DD')]
  );

  runUpdate(
    'UPDATE tickets SET sold_count = sold_count + 1 WHERE id = ?',
    [ticketId]
  );

  const updated = runQuery('SELECT * FROM tickets WHERE id = ?', [ticketId])[0];

  return {
    success: true,
    saleId,
    qrCode: qrDataUrl,
    ticketCode,
    ticket: {
      name: ticket.name,
      type: ticket.type,
      price: ticket.price,
      validDays: ticket.valid_days
    },
    saleDate: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    validUntil: dayjs().add(ticket.valid_days, 'day').format('YYYY-MM-DD'),
    remaining: updated.total_stock - updated.sold_count
  };
}

export async function verifyTicketQRCode(qrCode: string) {
  const sale = runQuery(
    `SELECT ts.*, t.name as ticket_name, t.price, t.valid_days, t.type
     FROM ticket_sales ts 
     JOIN tickets t ON ts.ticket_id = t.id
     WHERE ts.qr_code = ?`,
    [qrCode]
  )[0];

  if (!sale) {
    return { success: false, valid: false, message: '无效的票券二维码' };
  }

  if (sale.status === 'used') {
    return { 
      success: false, 
      valid: false, 
      message: '该票券已使用',
      usedDate: sale.used_date
    };
  }

  const saleDate = dayjs(sale.sale_date);
  const validUntil = saleDate.add(sale.valid_days, 'day');
  if (dayjs().isAfter(validUntil)) {
    return { 
      success: false, 
      valid: false, 
      message: '该票券已过期',
      validUntil: validUntil.format('YYYY-MM-DD')
    };
  }

  return {
    success: true,
    valid: true,
    sale,
    message: '票券验证成功'
  };
}

export async function redeemTicket(qrCode: string) {
  const verifyResult = await verifyTicketQRCode(qrCode);
  
  if (!verifyResult.valid) {
    return verifyResult;
  }

  runUpdate(
    `UPDATE ticket_sales 
     SET status = 'used', used_date = ?
     WHERE qr_code = ?`,
    [new Date().toISOString(), qrCode]
  );

  return {
    success: true,
    redeemed: true,
    message: '票券核销成功',
    ticket: verifyResult.sale
  };
}

export async function getTicketSales(ticketId?: string) {
  if (ticketId) {
    return runQuery(
      `SELECT ts.*, t.name as ticket_name, t.price
       FROM ticket_sales ts 
       JOIN tickets t ON ts.ticket_id = t.id
       WHERE ts.ticket_id = ?
       ORDER BY ts.sale_date DESC`,
      [ticketId]
    );
  }
  return runQuery(
    `SELECT ts.*, t.name as ticket_name, t.price
     FROM ticket_sales ts 
     JOIN tickets t ON ts.ticket_id = t.id
     ORDER BY ts.sale_date DESC
     LIMIT 100`
  );
}

export async function getTicketStatistics(startDate?: string, endDate?: string) {
  let query = `
    SELECT 
      t.id,
      t.name,
      t.type,
      t.price,
      t.total_stock,
      COUNT(ts.id) as sold_count,
      SUM(CASE WHEN ts.status = 'used' THEN 1 ELSE 0 END) as used_count,
      COUNT(ts.id) * t.price as total_revenue
    FROM tickets t
    LEFT JOIN ticket_sales ts ON t.id = ts.ticket_id
  `;
  
  const params: any[] = [];
  
  if (startDate && endDate) {
    query += ' WHERE ts.sale_date >= ? AND ts.sale_date <= ?';
    params.push(startDate, endDate);
  }
  
  query += ' GROUP BY t.id, t.name, t.type, t.price, t.total_stock';
  
  const byType = runQuery(query, params);
  
  const summary = runQuery(`
    SELECT 
      COUNT(*) as total_sales,
      SUM(t.price) as total_revenue,
      SUM(CASE WHEN ts.status = 'used' THEN 1 ELSE 0 END) as total_used
    FROM ticket_sales ts
    JOIN tickets t ON ts.ticket_id = t.id
  `)[0];

  return { byType, summary };
}
