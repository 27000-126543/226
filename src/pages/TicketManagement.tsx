import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Table, Button, Modal, Progress, Space, Tag, message, InputNumber, Form, Input } from 'antd';
import { QrcodeOutlined, EditOutlined, CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { Ticket } from '../types';
import api from '@/api';

const TicketManagement: React.FC = () => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [saleId, setSaleId] = useState('');
  const [form] = Form.useForm();

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const data = await api.tickets.getAll();
      setTickets(data);
    } catch (e) {
      message.error('加载票种数据失败');
    }
    setLoading(false);
  };

  const generateQRCode = async (ticket: Ticket) => {
    try {
      const remaining = ticket.total_stock - ticket.sold_count;
      if (remaining <= 0) {
        message.error('库存不足，无法生成二维码');
        return;
      }

      const result = await api.tickets.generateQRCode(ticket.id);
      setQrCodeUrl(result.qrCode || result.qr_code || result);
      setSaleId(result.saleId || result.sale_id || '');
      setSelectedTicket(ticket);
      setQrModalVisible(true);
    } catch (e) {
      message.error('生成二维码失败');
    }
  };

  const handleRedeem = async () => {
    if (!qrCodeUrl) return;
    try {
      await api.tickets.redeem(qrCodeUrl);
      message.success('票务核销成功');
      setQrModalVisible(false);
      loadTickets();
    } catch (e) {
      message.error('核销失败');
    }
  };

  const handleEdit = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    form.setFieldsValue({
      name: ticket.name,
      price: ticket.price,
      total_stock: ticket.total_stock,
      description: ticket.description
    });
    setEditModalVisible(true);
  };

  const handleEditSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (selectedTicket) {
        await api.tickets.update(selectedTicket.id, values);
        message.success('更新成功');
        setEditModalVisible(false);
        loadTickets();
      }
    } catch (e) {
      message.error('更新失败');
    }
  };

  const getStockStatus = (ticket: Ticket) => {
    const remaining = ticket.total_stock - ticket.sold_count;
    const percent = (ticket.sold_count / ticket.total_stock) * 100;
    if (percent >= 90) return { color: '#ff4d4f', status: '紧张', icon: <WarningOutlined /> };
    if (percent >= 70) return { color: '#faad14', status: '正常', icon: <CheckCircleOutlined /> };
    return { color: '#52c41a', status: '充足', icon: <CheckCircleOutlined /> };
  };

  const columns = [
    {
      title: '票种名称',
      dataIndex: 'name',
      key: 'name',
      render: (text: string, record: Ticket) => (
        <Space>
          <span style={{ fontWeight: 500 }}>{text}</span>
          <Tag color={record.type === 'annual' ? 'purple' : record.type === 'fastpass' ? 'orange' : 'blue'}>
            {record.type === 'adult' ? '成人' : record.type === 'child' ? '儿童' : 
             record.type === 'senior' ? '老年' : record.type === 'family' ? '家庭' :
             record.type === 'annual' ? '年卡' : '快速通行'}
          </Tag>
        </Space>
      )
    },
    {
      title: '价格',
      dataIndex: 'price',
      key: 'price',
      render: (price: number) => <span style={{ color: '#faad14', fontWeight: 500 }}>¥{price}</span>
    },
    {
      title: '总库存',
      dataIndex: 'total_stock',
      key: 'total_stock'
    },
    {
      title: '已售',
      dataIndex: 'sold_count',
      key: 'sold_count'
    },
    {
      title: '剩余库存',
      key: 'remaining',
      render: (_: any, record: Ticket) => {
        const remaining = record.total_stock - record.sold_count;
        const status = getStockStatus(record);
        return (
          <Space>
            <span style={{ color: status.color, fontWeight: 500 }}>{remaining}</span>
            <Tag color={status.color} icon={status.icon}>{status.status}</Tag>
          </Space>
        );
      }
    },
    {
      title: '库存进度',
      key: 'progress',
      render: (_: any, record: Ticket) => {
        const percent = Math.round((record.sold_count / record.total_stock) * 100);
        const status = getStockStatus(record);
        return (
          <Progress 
            percent={percent} 
            strokeColor={status.color}
            format={(p) => `${p}%`}
          />
        );
      }
    },
    {
      title: '有效期',
      dataIndex: 'valid_days',
      key: 'valid_days',
      render: (days: number) => days === 365 ? '1年' : `${days}天`
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Ticket) => (
        <Space>
          <Button 
            type="primary" 
            size="small" 
            icon={<QrcodeOutlined />}
            onClick={() => generateQRCode(record)}
            disabled={(record.total_stock - record.sold_count) <= 0}
          >
            生成二维码
          </Button>
          <Button 
            size="small" 
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
        </Space>
      )
    }
  ];

  const totalStock = tickets.reduce((sum, t) => sum + t.total_stock, 0);
  const totalSold = tickets.reduce((sum, t) => sum + t.sold_count, 0);
  const totalRevenue = tickets.reduce((sum, t) => sum + t.sold_count * t.price, 0);
  const lowStockCount = tickets.filter(t => (t.sold_count / t.total_stock) >= 0.9).length;

  return (
    <div>
      <div className="page-header">
        <div className="page-title">票务管理</div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>总票库存量</div>
            <div style={{ fontSize: 28, fontWeight: 600, color: '#1677ff' }}>{totalStock}</div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>已售票数</div>
            <div style={{ fontSize: 28, fontWeight: 600, color: '#52c41a' }}>{totalSold}</div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>票务总收入</div>
            <div style={{ fontSize: 28, fontWeight: 600, color: '#faad14' }}>¥{totalRevenue.toLocaleString()}</div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>库存紧张票种</div>
            <div style={{ fontSize: 28, fontWeight: 600, color: '#ff4d4f' }}>{lowStockCount}</div>
          </Card>
        </Col>
      </Row>

      <Card title="票种列表">
        <Table 
          columns={columns} 
          dataSource={tickets} 
          rowKey="id" 
          loading={loading}
          pagination={false}
        />
      </Card>

      <Modal
        title="票务二维码"
        open={qrModalVisible}
        onCancel={() => setQrModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setQrModalVisible(false)}>
            关闭
          </Button>,
          <Button key="redeem" type="primary" onClick={handleRedeem}>
            核销
          </Button>
        ]}
      >
        {selectedTicket && (
          <div style={{ textAlign: 'center' }}>
            <div style={{ marginBottom: 16 }}>
              <h3>{selectedTicket.name}</h3>
              <p style={{ color: '#faad14', fontSize: 24, fontWeight: 600 }}>¥{selectedTicket.price}</p>
            </div>
            {qrCodeUrl && (
              <div style={{ margin: '20px 0' }}>
                <img src={qrCodeUrl} alt="二维码" style={{ width: 200, height: 200 }} />
              </div>
            )}
            <div style={{ color: '#666', fontSize: 12 }}>
              <p>订单号: {saleId}</p>
              <p>有效期: {selectedTicket.valid_days === 365 ? '1年' : selectedTicket.valid_days + '天'}</p>
              <p>生成时间: {new Date().toLocaleString()}</p>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title="编辑票种"
        open={editModalVisible}
        onOk={handleEditSubmit}
        onCancel={() => setEditModalVisible(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="票种名称" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="price" label="价格" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} prefix="¥" />
          </Form.Item>
          <Form.Item name="total_stock" label="总库存" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={0} />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default TicketManagement;
