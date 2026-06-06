import React, { useState, useEffect } from 'react';
import { 
  Row, Col, Card, Table, Tag, Button, Space, Modal, Form, 
  Select, Input, Statistic, message, Progress, Popconfirm, InputNumber
} from 'antd';
import {
  ToolOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  BoxPlotOutlined,
  SafetyCertificateOutlined
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { MaintenanceOrder, InventoryItem, Facility } from '../types';
import api from '@/api';

const { Option } = Select;
const { TextArea } = Input;

const Maintenance: React.FC = () => {
  const [orders, setOrders] = useState<MaintenanceOrder[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordersData, inventoryData, facilitiesData] = await Promise.all([
        api.maintenance.getOrders(),
        api.maintenance.getInventory(),
        api.facilities.getAll()
      ]);
      setOrders(ordersData);
      setInventory(inventoryData);
      setFacilities(facilitiesData);
    } catch (e) {
      message.error('加载数据失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const pendingOrders = orders.filter(o => o.status === 'pending').length;
  const inProgressOrders = orders.filter(o => o.status === 'in_progress').length;
  const completedOrders = orders.filter(o => o.status === 'completed').length;
  const lowStockItems = inventory.filter(i => i.quantity <= i.min_stock).length;

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case '紧急': return 'red';
      case '高': return 'orange';
      case '中': return 'blue';
      case '低': return 'green';
      default: return 'default';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'orange';
      case 'in_progress': return 'blue';
      case 'completed': return 'green';
      default: return 'default';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending': return '待处理';
      case 'in_progress': return '进行中';
      case 'completed': return '已完成';
      default: return status;
    }
  };

  const getMaintenanceTypeOption = () => {
    const typeMap: Record<string, number> = {};
    orders.forEach(o => {
      typeMap[o.type] = (typeMap[o.type] || 0) + 1;
    });
    
    return {
      tooltip: { trigger: 'item' },
      legend: { bottom: '0%' },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        data: Object.entries(typeMap).map(([name, value]) => ({ value, name })),
        label: { show: true, formatter: '{b}: {c}' }
      }]
    };
  };

  const getOrderStatusOption = () => {
    return {
      tooltip: { trigger: 'item' },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        data: [
          { value: pendingOrders, name: '待处理', itemStyle: { color: '#faad14' } },
          { value: inProgressOrders, name: '进行中', itemStyle: { color: '#1677ff' } },
          { value: completedOrders, name: '已完成', itemStyle: { color: '#52c41a' } }
        ],
        label: { show: true, formatter: '{b}: {c}' }
      }]
    };
  };

  const orderColumns = [
    {
      title: '设施名称',
      dataIndex: 'facility_name',
      key: 'facility_name',
      width: 140
    },
    {
      title: '维保类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: string) => <Tag color="blue">{type}</Tag>
    },
    {
      title: '优先级',
      dataIndex: 'priority',
      key: 'priority',
      width: 80,
      render: (priority: string) => (
        <Tag color={getPriorityColor(priority)}>{priority}</Tag>
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={getStatusColor(status)}>{getStatusText(status)}</Tag>
      )
    },
    {
      title: '分配班组',
      dataIndex: 'assigned_team',
      key: 'assigned_team',
      width: 120,
      render: (team: string) => team || <span style={{ color: '#999' }}>未分配</span>
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true
    },
    {
      title: '预计时长',
      dataIndex: 'estimated_duration',
      key: 'estimated_duration',
      width: 100,
      render: (duration: number) => duration ? `${duration} 分钟` : '-'
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 160,
      render: (time: string) => time?.slice(0, 16)
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      render: (_: any, record: MaintenanceOrder) => (
        <Space size="small">
          {record.status === 'pending' && (
            <Button type="link" size="small" onClick={() => handleStartOrder(record.id)}>
              开始处理
            </Button>
          )}
          {record.status === 'in_progress' && (
            <Button type="link" size="small" onClick={() => handleCompleteOrder(record.id)}>
              完成
            </Button>
          )}
          <Popconfirm
            title="确定要删除这个工单吗？"
            onConfirm={() => handleDeleteOrder(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  const inventoryColumns = [
    {
      title: '物品名称',
      dataIndex: 'name',
      key: 'name',
      width: 150
    },
    {
      title: '分类',
      dataIndex: 'category',
      key: 'category',
      width: 120,
      render: (category: string) => <Tag color="purple">{category}</Tag>
    },
    {
      title: '当前库存',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 180,
      render: (quantity: number, record: InventoryItem) => (
        <div>
          <Progress 
            percent={Math.min(Math.round((quantity / (record.min_stock * 3)) * 100), 100)} 
            showInfo={false}
            size="small"
            strokeColor={quantity <= record.min_stock ? '#ff4d4f' : quantity <= record.min_stock * 1.5 ? '#faad14' : '#52c41a'}
          />
          <span style={{ 
            marginLeft: 8, 
            fontWeight: 'bold',
            color: quantity <= record.min_stock ? '#ff4d4f' : quantity <= record.min_stock * 1.5 ? '#faad14' : '#52c41a'
          }}>
            {quantity} {record.unit}
          </span>
        </div>
      )
    },
    {
      title: '安全库存',
      dataIndex: 'min_stock',
      key: 'min_stock',
      width: 100,
      render: (min: number, record: InventoryItem) => `${min} ${record.unit}`
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_: any, record: InventoryItem) => (
        record.quantity <= record.min_stock ? (
          <Tag icon={<ExclamationCircleOutlined />} color="red">库存不足</Tag>
        ) : record.quantity <= record.min_stock * 1.5 ? (
          <Tag icon={<ClockCircleOutlined />} color="orange">库存偏低</Tag>
        ) : (
          <Tag icon={<CheckCircleOutlined />} color="green">库存充足</Tag>
        )
      )
    },
    {
      title: '最后更新',
      dataIndex: 'last_updated',
      key: 'last_updated',
      width: 160,
      render: (time: string) => time?.slice(0, 16)
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_: any, record: InventoryItem) => (
        <Button type="link" size="small" onClick={() => handleUpdateInventory(record)}>
          更新库存
        </Button>
      )
    }
  ];

  const handleStartOrder = async (id: string) => {
    try {
      await api.maintenance.updateOrderStatus(id, 'in_progress');
      await loadData();
      message.success('工单已开始处理');
    } catch (e) {
      message.error('操作失败，请稍后重试');
    }
  };

  const handleCompleteOrder = async (id: string) => {
    try {
      await api.maintenance.updateOrderStatus(id, 'completed');
      await loadData();
      message.success('工单已完成');
    } catch (e) {
      message.error('操作失败，请稍后重试');
    }
  };

  const handleDeleteOrder = async (id: string) => {
    try {
      setOrders(prev => prev.filter(o => o.id !== id));
      message.success('工单已删除');
    } catch (e) {
      message.error('删除失败，请稍后重试');
    }
  };

  const handleGenerateOrders = async () => {
    try {
      const result = await api.maintenance.checkGenerate();
      await loadData();
      if (result?.generated) {
        message.success(`已自动生成 ${result.generated} 条维保工单`);
      } else {
        message.success('已自动生成维保工单');
      }
    } catch (e) {
      message.error('生成失败，请稍后重试');
    }
  };

  const handleUpdateInventory = (record: InventoryItem) => {
    let newQuantity = record.quantity;
    Modal.confirm({
      title: '更新库存',
      content: (
        <Form layout="vertical">
          <Form.Item label="新库存数量">
            <InputNumber 
              min={0} 
              style={{ width: '100%' }} 
              defaultValue={record.quantity}
              onChange={(value) => { newQuantity = value || 0; }}
            />
          </Form.Item>
        </Form>
      ),
      onOk: async () => {
        try {
          await api.maintenance.updateInventory(record.id, { quantity: newQuantity });
          await loadData();
          message.success('库存已更新');
        } catch (e) {
          message.error('库存更新失败，请稍后重试');
        }
      }
    });
  };

  const handleCreateOrder = () => {
    form.resetFields();
    setIsModalVisible(true);
  };

  const handleModalOk = async () => {
    try {
      const values = await form.validateFields();
      const facility = facilities.find(f => f.id === values.facility_id);
      
      const newOrderData = {
        ...values,
        facility_name: facility?.name,
        status: 'pending',
        created_at: new Date().toISOString()
      };

      await api.maintenance.createOrder(newOrderData);
      await loadData();
      setIsModalVisible(false);
      message.success('工单创建成功');
    } catch (e) {
      message.error('创建失败，请稍后重试');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">设施维保管理</div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>刷新数据</Button>
          <Button icon={<PlusOutlined />} type="primary" onClick={handleCreateOrder}>
            创建工单
          </Button>
          <Button icon={<SafetyCertificateOutlined />} onClick={handleGenerateOrders}>
            自动生成工单
          </Button>
        </Space>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="待处理工单"
              value={pendingOrders}
              prefix={<ClockCircleOutlined style={{ color: '#faad14' }} />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="进行中工单"
              value={inProgressOrders}
              prefix={<ToolOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="已完成工单"
              value={completedOrders}
              prefix={<CheckCircleOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="库存预警物品"
              value={lowStockItems}
              prefix={<BoxPlotOutlined style={{ color: '#ff4d4f' }} />}
              valueStyle={{ color: '#ff4d4f' }}
              suffix={`/ ${inventory.length}`}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={8}>
          <Card title="工单状态分布">
            <ReactECharts option={getOrderStatusOption()} style={{ height: 250 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card title="维保类型统计">
            <ReactECharts option={getMaintenanceTypeOption()} style={{ height: 250 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card title="库存预警">
            {lowStockItems > 0 ? (
              <div>
                <div style={{ marginBottom: 12, color: '#ff4d4f', fontWeight: 'bold' }}>
                  有 {lowStockItems} 种物品库存不足，请及时补充
                </div>
                {inventory.filter(i => i.quantity <= i.min_stock).map(item => (
                  <div key={item.id} style={{ 
                    padding: '8px 12px', 
                    background: '#fff1f0', 
                    borderRadius: 4, 
                    marginBottom: 8,
                    border: '1px solid #ffa39e'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{item.name}</span>
                      <span style={{ color: '#ff4d4f', fontWeight: 'bold' }}>
                        {item.quantity}/{item.min_stock} {item.unit}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '40px 0', color: '#52c41a' }}>
                <CheckCircleOutlined style={{ fontSize: 48, marginBottom: 12 }} />
                <div>所有物品库存充足</div>
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card title="维保工单列表">
            <Table
              columns={orderColumns}
              dataSource={orders}
              rowKey="id"
              size="middle"
              pagination={{ pageSize: 8 }}
              scroll={{ y: 400 }}
              loading={loading}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card title="库存管理">
            <Table
              columns={inventoryColumns}
              dataSource={inventory}
              rowKey="id"
              size="middle"
              pagination={{ pageSize: 8 }}
              loading={loading}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        title="创建维保工单"
        open={isModalVisible}
        onOk={handleModalOk}
        onCancel={() => setIsModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="facility_id"
            label="选择设施"
            rules={[{ required: true, message: '请选择设施' }]}
          >
            <Select placeholder="请选择设施">
              {facilities.map(f => (
                <Option key={f.id} value={f.id}>{f.name} - {f.area}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="type"
            label="维保类型"
            rules={[{ required: true, message: '请选择维保类型' }]}
          >
            <Select placeholder="请选择维保类型">
              <Option value="定期保养">定期保养</Option>
              <Option value="故障维修">故障维修</Option>
              <Option value="安全检查">安全检查</Option>
              <Option value="零部件更换">零部件更换</Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="priority"
            label="优先级"
            rules={[{ required: true, message: '请选择优先级' }]}
          >
            <Select placeholder="请选择优先级">
              <Option value="紧急">紧急</Option>
              <Option value="高">高</Option>
              <Option value="中">中</Option>
              <Option value="低">低</Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="assigned_team"
            label="分配班组"
          >
            <Select placeholder="请选择分配班组">
              <Option value="维修一组">维修一组</Option>
              <Option value="维修二组">维修二组</Option>
              <Option value="维修三组">维修三组</Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="estimated_duration"
            label="预计时长（分钟）"
          >
            <InputNumber min={10} max={480} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="description"
            label="描述"
            rules={[{ required: true, message: '请输入描述' }]}
          >
            <TextArea rows={4} placeholder="请输入维保内容描述" />
          </Form.Item>
          <Form.Item
            name="parts_needed"
            label="所需零部件"
          >
            <TextArea rows={2} placeholder="请输入所需零部件，多个用逗号分隔" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Maintenance;
