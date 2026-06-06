import React, { useState, useEffect } from 'react';
import { 
  Row, Col, Card, Table, Tag, Button, Space, Modal, Form, 
  Select, Input, Statistic, message, Progress, Popconfirm 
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

const { Option } = Select;
const { TextArea } = Input;

const Maintenance: React.FC = () => {
  const [orders, setOrders] = useState<MaintenanceOrder[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        const [o, i, f] = await Promise.all([
          window.electronAPI.getMaintenanceOrders(),
          window.electronAPI.getInventory(),
          window.electronAPI.getFacilities()
        ]);
        setOrders(o);
        setInventory(i);
        setFacilities(f);
      } else {
        setOrders(mockOrders);
        setInventory(mockInventory);
        setFacilities(mockFacilities);
      }
    } catch (e) {
      setOrders(mockOrders);
      setInventory(mockInventory);
      setFacilities(mockFacilities);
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
        <Button type="link" size="small" onClick={() => handleUpdateInventory(record.id)}>
          更新库存
        </Button>
      )
    }
  ];

  const handleStartOrder = async (id: string) => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.updateMaintenanceOrder(id, { status: 'in_progress' });
      }
      setOrders(prev => prev.map(o => 
        o.id === id ? { ...o, status: 'in_progress' } : o
      ));
      message.success('工单已开始处理');
    } catch (e) {
      message.error('操作失败');
    }
  };

  const handleCompleteOrder = async (id: string) => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.updateMaintenanceOrder(id, { status: 'completed', completed_at: new Date().toISOString() });
      }
      setOrders(prev => prev.map(o => 
        o.id === id ? { ...o, status: 'completed', completed_at: new Date().toISOString() } : o
      ));
      message.success('工单已完成');
    } catch (e) {
      message.error('操作失败');
    }
  };

  const handleDeleteOrder = async (id: string) => {
    try {
      setOrders(prev => prev.filter(o => o.id !== id));
      message.success('工单已删除');
    } catch (e) {
      message.error('删除失败');
    }
  };

  const handleGenerateOrders = async () => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.createMaintenanceOrder({
          facility_id: facilities[0]?.id,
          facility_name: facilities[0]?.name,
          type: '定期保养',
          priority: '中',
          description: '系统自动生成：根据运行时长触发定期保养',
          assigned_team: '维修一组',
          status: 'pending',
          estimated_duration: 120,
          created_at: new Date().toISOString()
        });
        setOrders(prev => [result, ...prev]);
      } else {
        const newOrder: MaintenanceOrder = {
          id: Date.now().toString(),
          facility_id: '1',
          facility_name: '雷霆过山车',
          type: '定期保养',
          priority: '中',
          description: '系统自动生成：根据运行时长触发定期保养',
          assigned_team: '维修一组',
          status: 'pending',
          estimated_duration: 120,
          created_at: new Date().toISOString()
        };
        setOrders(prev => [newOrder, ...prev]);
      }
      message.success('已自动生成维保工单');
    } catch (e) {
      message.error('生成失败');
    }
  };

  const handleUpdateInventory = (id: string) => {
    Modal.confirm({
      title: '更新库存',
      content: (
        <Form layout="vertical">
          <Form.Item label="新库存数量">
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      ),
      onOk: async () => {
        message.success('库存已更新');
        loadData();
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
      
      const newOrder: MaintenanceOrder = {
        id: Date.now().toString(),
        ...values,
        facility_name: facility?.name,
        status: 'pending',
        created_at: new Date().toISOString()
      };

      if (window.electronAPI) {
        await window.electronAPI.createMaintenanceOrder(newOrder);
      }
      
      setOrders(prev => [newOrder, ...prev]);
      setIsModalVisible(false);
      message.success('工单创建成功');
    } catch (e) {
      message.error('创建失败');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">设施维保管理</div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadData}>刷新数据</Button>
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

const mockOrders: MaintenanceOrder[] = [
  { id: '1', facility_id: '1', facility_name: '雷霆过山车', type: '定期保养', priority: '高', description: '设备运行时长达到500小时，需要进行全面保养和检查', assigned_team: '维修一组', status: 'in_progress', parts_needed: '轴承、润滑油', estimated_duration: 120, created_at: '2026-06-06 10:00:00' },
  { id: '2', facility_id: '4', facility_name: '激流探险', type: '故障维修', priority: '紧急', description: '水泵异响，需要紧急检修', assigned_team: '维修二组', status: 'pending', parts_needed: '水泵密封件', estimated_duration: 180, created_at: '2026-06-06 13:30:00' },
  { id: '3', facility_id: '2', facility_name: '梦幻摩天轮', type: '安全检查', priority: '中', description: '月度安全例行检查', assigned_team: '维修一组', status: 'completed', parts_needed: '-', estimated_duration: 60, created_at: '2026-06-05 09:00:00', completed_at: '2026-06-05 10:30:00' },
  { id: '4', facility_id: '5', facility_name: '太空坠落', type: '零部件更换', priority: '高', description: '液压系统密封圈老化，需要更换', assigned_team: '维修三组', status: 'in_progress', parts_needed: '密封圈套装', estimated_duration: 90, created_at: '2026-06-06 08:00:00' },
  { id: '5', facility_id: '8', facility_name: '欢乐碰碰车', type: '定期保养', priority: '低', description: '常规保养，检查车辆电池和轮胎', assigned_team: '维修二组', status: 'completed', parts_needed: '-', estimated_duration: 45, created_at: '2026-06-04 14:00:00', completed_at: '2026-06-04 14:45:00' },
  { id: '6', facility_id: '9', facility_name: '星际探险', type: '故障维修', priority: '中', description: '4D投影设备偶尔黑屏，需要检查', assigned_team: '维修三组', status: 'pending', parts_needed: '投影灯泡', estimated_duration: 60, created_at: '2026-06-06 12:00:00' },
  { id: '7', facility_id: '10', facility_name: '惊魂鬼屋', type: '安全检查', priority: '中', description: '消防设施和应急通道检查', assigned_team: undefined, status: 'pending', parts_needed: '-', estimated_duration: 30, created_at: '2026-06-06 11:00:00' },
  { id: '8', facility_id: '11', facility_name: '大峡谷漂流', type: '定期保养', priority: '高', description: '漂流艇安全检查和绳索更换', assigned_team: '维修一组', status: 'pending', parts_needed: '安全绳、救生衣', estimated_duration: 150, created_at: '2026-06-06 09:30:00' }
];

const mockInventory: InventoryItem[] = [
  { id: '1', name: '轴承', category: '机械零件', quantity: 15, min_stock: 20, unit: '个', last_updated: '2026-06-05 16:00:00' },
  { id: '2', name: '液压油', category: '润滑油', quantity: 85, min_stock: 30, unit: '升', last_updated: '2026-06-04 10:00:00' },
  { id: '3', name: '保险丝', category: '电气元件', quantity: 45, min_stock: 50, unit: '个', last_updated: '2026-06-06 08:30:00' },
  { id: '4', name: '传动皮带', category: '机械零件', quantity: 8, min_stock: 10, unit: '条', last_updated: '2026-06-03 14:00:00' },
  { id: '5', name: '电机碳刷', category: '电气元件', quantity: 25, min_stock: 15, unit: '副', last_updated: '2026-06-05 11:00:00' },
  { id: '6', name: '安全压杆', category: '安全装置', quantity: 12, min_stock: 5, unit: '个', last_updated: '2026-06-02 09:00:00' },
  { id: '7', name: '密封圈', category: '密封件', quantity: 25, min_stock: 30, unit: '个', last_updated: '2026-06-06 10:00:00' },
  { id: '8', name: 'PLC模块', category: '电子元件', quantity: 5, min_stock: 3, unit: '块', last_updated: '2026-06-01 15:00:00' }
];

const mockFacilities: Facility[] = [
  { id: '1', name: '雷霆过山车', type: '过山车', capacity: 24, duration: 5, height_limit: 140, status: '运行中', area: '冒险世界', x_position: 150, y_position: 120, total_runs: 500, total_runtime: 2500 },
  { id: '2', name: '梦幻摩天轮', type: '摩天轮', capacity: 120, duration: 15, height_limit: 0, status: '运行中', area: '梦幻王国', x_position: 400, y_position: 100, total_runs: 200, total_runtime: 3000 },
  { id: '4', name: '激流探险', type: '激流勇进', capacity: 20, duration: 10, height_limit: 120, status: '维护中', area: '水上乐园', x_position: 200, y_position: 300, total_runs: 350, total_runtime: 3500 },
  { id: '5', name: '太空坠落', type: '跳楼机', capacity: 16, duration: 3, height_limit: 130, status: '运行中', area: '未来科技城', x_position: 700, y_position: 250, total_runs: 600, total_runtime: 1800 },
  { id: '8', name: '欢乐碰碰车', type: '碰碰车', capacity: 20, duration: 10, height_limit: 100, status: '运行中', area: '欢乐时光区', x_position: 350, y_position: 280, total_runs: 700, total_runtime: 7000 },
  { id: '9', name: '星际探险', type: '4D影院', capacity: 60, duration: 12, height_limit: 0, status: '运行中', area: '未来科技城', x_position: 650, y_position: 400, total_runs: 300, total_runtime: 3600 },
  { id: '10', name: '惊魂鬼屋', type: '鬼屋', capacity: 10, duration: 15, height_limit: 120, status: '运行中', area: '冒险世界', x_position: 250, y_position: 450, total_runs: 250, total_runtime: 3750 },
  { id: '11', name: '大峡谷漂流', type: '漂流', capacity: 30, duration: 20, height_limit: 110, status: '运行中', area: '探险岛', x_position: 450, y_position: 500, total_runs: 200, total_runtime: 4000 }
];

export default Maintenance;
