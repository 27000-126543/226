import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Table, Tag, Progress, Space, Alert, Button, Switch, InputNumber, Form, Statistic } from 'antd';
import {
  EnvironmentOutlined,
  TeamOutlined,
  WarningOutlined,
  RocketOutlined,
  ReloadOutlined
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { RealTimeTraffic, FastPassStrategy, Alert as AlertType } from '../types';

const TrafficMonitoring: React.FC = () => {
  const [traffic, setTraffic] = useState<RealTimeTraffic[]>([]);
  const [fastPassStrategies, setFastPassStrategies] = useState<FastPassStrategy[]>([]);
  const [alerts, setAlerts] = useState<AlertType[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        const [t, f, a] = await Promise.all([
          window.electronAPI.getRealTimeTraffic(),
          window.electronAPI.getFastPassStrategy(),
          window.electronAPI.getAlerts()
        ]);
        setTraffic(t);
        setFastPassStrategies(f);
        setAlerts(a.filter(alert => alert.status === 'active' && (alert.type === '客流预警' || alert.level === 'danger' || alert.level === 'critical')));
      } else {
        setTraffic(mockTraffic);
        setFastPassStrategies(mockFastPassStrategies);
        setAlerts(mockAlerts);
      }
    } catch (e) {
      setTraffic(mockTraffic);
      setFastPassStrategies(mockFastPassStrategies);
      setAlerts(mockAlerts);
    }
  };

  const totalVisitors = traffic.reduce((sum, t) => sum + t.current_visitors, 0);
  const avgWaitTime = traffic.length > 0 ? Math.round(traffic.reduce((sum, t) => sum + t.wait_time, 0) / traffic.length) : 0;
  const overCapacityAreas = alerts.filter(a => a.type === '客流预警').length;

  const getHeatmapOption = () => {
    const areaData: Record<string, number> = {};
    traffic.forEach(t => {
      areaData[t.area] = (areaData[t.area] || 0) + t.current_visitors;
    });
    
    const maxValue = Math.max(...Object.values(areaData), 1);
    const areas = Object.keys(areaData);
    
    return {
      tooltip: {
        trigger: 'item',
        formatter: (params: any) => `${params.name}<br/>客流: ${params.value} 人`
      },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: {
        type: 'category',
        data: areas,
        axisLabel: { rotate: 30 }
      },
      yAxis: {
        type: 'category',
        data: ['客流密度'],
        axisLabel: { show: false }
      },
      visualMap: {
        min: 0,
        max: maxValue,
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: '0%',
        inRange: {
          color: ['#52c41a', '#faad14', '#ff4d4f']
        }
      },
      series: [{
        type: 'heatmap',
        data: areas.map((area, idx) => [idx, 0, areaData[area]]),
        label: {
          show: true,
          formatter: (params: any) => `${params.value[2]}人`,
          fontSize: 14,
          fontWeight: 'bold'
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(0, 0, 0, 0.5)'
          }
        }
      }]
    };
  };

  const getAreaTrafficTrendOption = () => {
    const areaMap: Record<string, number> = {};
    traffic.forEach(t => {
      areaMap[t.area] = (areaMap[t.area] || 0) + t.current_visitors;
    });
    
    const sortedAreas = Object.entries(areaMap).sort((a, b) => b[1] - a[1]);
    
    return {
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
      xAxis: { type: 'value', name: '游客数' },
      yAxis: { 
        type: 'category', 
        data: sortedAreas.map(item => item[0]),
        axisLabel: { interval: 0 }
      },
      series: [{
        type: 'bar',
        data: sortedAreas.map(([name, value]) => ({
          value,
          itemStyle: {
            color: value > 500 ? '#ff4d4f' : value > 300 ? '#faad14' : '#52c41a'
          }
        })),
        label: {
          show: true,
          position: 'right',
          formatter: '{c} 人'
        }
      }]
    };
  };

  const queueColumns = [
    {
      title: '设施名称',
      dataIndex: 'facility_name',
      key: 'facility_name',
      width: 150
    },
    {
      title: '所属区域',
      dataIndex: 'area',
      key: 'area',
      width: 120,
      render: (area: string) => <Tag color="blue">{area}</Tag>
    },
    {
      title: '排队人数',
      dataIndex: 'queue_length',
      key: 'queue_length',
      width: 100,
      sorter: (a: RealTimeTraffic, b: RealTimeTraffic) => a.queue_length - b.queue_length,
      render: (len: number) => <span style={{ fontWeight: 'bold' }}>{len} 人</span>
    },
    {
      title: '等待时间',
      dataIndex: 'wait_time',
      key: 'wait_time',
      width: 200,
      sorter: (a: RealTimeTraffic, b: RealTimeTraffic) => a.wait_time - b.wait_time,
      render: (time: number) => (
        <div>
          <Progress 
            percent={Math.min(time * 2, 100)} 
            showInfo={false}
            size="small"
            strokeColor={time > 40 ? '#ff4d4f' : time > 20 ? '#faad14' : '#52c41a'}
          />
          <span style={{ marginLeft: 8, color: time > 40 ? '#ff4d4f' : time > 20 ? '#faad14' : '#52c41a' }}>
            {time} 分钟
          </span>
        </div>
      )
    },
    {
      title: '当前游客',
      dataIndex: 'current_visitors',
      key: 'current_visitors',
      width: 100,
      render: (visitors: number) => `${visitors} 人`
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (_: any, record: RealTimeTraffic) => (
        <Tag color={record.wait_time > 40 ? 'red' : record.wait_time > 20 ? 'orange' : 'green'}>
          {record.wait_time > 40 ? '拥堵' : record.wait_time > 20 ? '繁忙' : '正常'}
        </Tag>
      )
    }
  ];

  const handleEdit = (record: FastPassStrategy) => {
    setEditingId(record.id);
    form.setFieldsValue({
      max_passes_per_hour: record.max_passes_per_hour,
      min_wait_time_threshold: record.min_wait_time_threshold
    });
  };

  const handleSave = async (id: string) => {
    try {
      const values = await form.validateFields();
      if (window.electronAPI) {
        await window.electronAPI.updateFastPassStrategy({ id, ...values });
      }
      setFastPassStrategies(prev => prev.map(item => 
        item.id === id ? { ...item, ...values, last_updated: new Date().toISOString() } : item
      ));
      setEditingId(null);
    } catch (e) {
      console.error('保存失败', e);
    }
  };

  const handleToggleEnabled = async (id: string, enabled: boolean) => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.updateFastPassStrategy({ id, enabled: enabled ? 1 : 0 });
      }
      setFastPassStrategies(prev => prev.map(item => 
        item.id === id ? { ...item, enabled: enabled ? 1 : 0, last_updated: new Date().toISOString() } : item
      ));
    } catch (e) {
      console.error('更新失败', e);
    }
  };

  const fastPassColumns = [
    {
      title: '设施名称',
      dataIndex: 'facility_name',
      key: 'facility_name',
      width: 150
    },
    {
      title: '启用状态',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 100,
      render: (enabled: number, record: FastPassStrategy) => (
        <Switch 
          checked={enabled === 1} 
          onChange={(checked) => handleToggleEnabled(record.id, checked)}
        />
      )
    },
    {
      title: '每小时最大发放数',
      dataIndex: 'max_passes_per_hour',
      key: 'max_passes_per_hour',
      width: 180,
      render: (value: number, record: FastPassStrategy) => (
        editingId === record.id ? (
          <Form.Item name="max_passes_per_hour" style={{ margin: 0 }}>
            <InputNumber min={10} max={200} style={{ width: '100%' }} />
          </Form.Item>
        ) : (
          <span>{value} 张/小时</span>
        )
      )
    },
    {
      title: '最小等待时间阈值',
      dataIndex: 'min_wait_time_threshold',
      key: 'min_wait_time_threshold',
      width: 180,
      render: (value: number, record: FastPassStrategy) => (
        editingId === record.id ? (
          <Form.Item name="min_wait_time_threshold" style={{ margin: 0 }}>
            <InputNumber min={5} max={60} style={{ width: '100%' }} suffix="分钟" />
          </Form.Item>
        ) : (
          <span>{value} 分钟</span>
        )
      )
    },
    {
      title: '当前已分配',
      dataIndex: 'current_allocated',
      key: 'current_allocated',
      width: 120,
      render: (value: number) => (
        <Progress 
          percent={Math.round(value / (fastPassStrategies.find(s => s.current_allocated === value)?.max_passes_per_hour || 50) * 100)} 
          size="small"
          format={() => `${value} 张`}
        />
      )
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_: any, record: FastPassStrategy) => (
        editingId === record.id ? (
          <Space>
            <Button type="primary" size="small" onClick={() => handleSave(record.id)}>保存</Button>
            <Button size="small" onClick={() => setEditingId(null)}>取消</Button>
          </Space>
        ) : (
          <Button type="link" size="small" onClick={() => handleEdit(record)}>编辑</Button>
        )
      )
    }
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">实时客流监控</div>
        <Button icon={<ReloadOutlined />} onClick={loadData}>刷新数据</Button>
      </div>

      {alerts.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          {alerts.map(alert => (
            <Alert
              key={alert.id}
              message={alert.message}
              type={alert.level === 'critical' ? 'error' : alert.level === 'danger' ? 'error' : 'warning'}
              showIcon
              icon={<WarningOutlined />}
              style={{ marginBottom: 8 }}
              action={
                <Button size="small" type={alert.level === 'critical' ? 'primary' : 'text'} danger>
                  立即处理
                </Button>
              }
            />
          ))}
        </div>
      )}

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="当前在园游客"
              value={totalVisitors}
              prefix={<TeamOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
              suffix="人"
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="平均等待时间"
              value={avgWaitTime}
              prefix={<EnvironmentOutlined style={{ color: '#faad14' }} />}
              valueStyle={{ color: avgWaitTime > 30 ? '#ff4d4f' : '#faad14' }}
              suffix="分钟"
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="超容量预警区域"
              value={overCapacityAreas}
              prefix={<WarningOutlined style={{ color: '#ff4d4f' }} />}
              valueStyle={{ color: '#ff4d4f' }}
              suffix="个"
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="启用快速通行证设施"
              value={fastPassStrategies.filter(s => s.enabled === 1).length}
              prefix={<RocketOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
              suffix={`/ ${fastPassStrategies.length}`}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card title="各区域客流密度热力图">
            <ReactECharts option={getHeatmapOption()} style={{ height: 200 }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={10}>
          <Card title="各区域游客分布">
            <ReactECharts option={getAreaTrafficTrendOption()} style={{ height: 400 }} />
          </Card>
        </Col>
        <Col span={14}>
          <Card title="各设施排队情况">
            <Table
              columns={queueColumns}
              dataSource={traffic}
              rowKey="id"
              size="middle"
              pagination={{ pageSize: 6 }}
              scroll={{ y: 350 }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card title="快速通行证策略配置">
            <Form form={form} component={false}>
              <Table
                columns={fastPassColumns}
                dataSource={fastPassStrategies}
                rowKey="id"
                size="middle"
                pagination={{ pageSize: 8 }}
              />
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

const mockTraffic: RealTimeTraffic[] = [
  { id: '1', facility_id: '1', facility_name: '雷霆过山车', timestamp: new Date().toISOString(), queue_length: 65, wait_time: 45, current_visitors: 180, area: '冒险世界' },
  { id: '2', facility_id: '2', facility_name: '梦幻摩天轮', timestamp: new Date().toISOString(), queue_length: 45, wait_time: 30, current_visitors: 150, area: '梦幻王国' },
  { id: '3', facility_id: '3', facility_name: '旋转木马', timestamp: new Date().toISOString(), queue_length: 25, wait_time: 15, current_visitors: 100, area: '童话小镇' },
  { id: '4', facility_id: '5', facility_name: '太空坠落', timestamp: new Date().toISOString(), queue_length: 75, wait_time: 55, current_visitors: 200, area: '未来科技城' },
  { id: '5', facility_id: '6', facility_name: '疯狂大摆锤', timestamp: new Date().toISOString(), queue_length: 50, wait_time: 35, current_visitors: 160, area: '冒险世界' },
  { id: '6', facility_id: '7', facility_name: '加勒比海盗', timestamp: new Date().toISOString(), queue_length: 35, wait_time: 25, current_visitors: 120, area: '探险岛' },
  { id: '7', facility_id: '8', facility_name: '欢乐碰碰车', timestamp: new Date().toISOString(), queue_length: 20, wait_time: 12, current_visitors: 80, area: '欢乐时光区' },
  { id: '8', facility_id: '9', facility_name: '星际探险', timestamp: new Date().toISOString(), queue_length: 55, wait_time: 40, current_visitors: 170, area: '未来科技城' },
  { id: '9', facility_id: '10', facility_name: '惊魂鬼屋', timestamp: new Date().toISOString(), queue_length: 30, wait_time: 20, current_visitors: 90, area: '冒险世界' },
  { id: '10', facility_id: '11', facility_name: '大峡谷漂流', timestamp: new Date().toISOString(), queue_length: 40, wait_time: 28, current_visitors: 130, area: '探险岛' },
  { id: '11', facility_id: '12', facility_name: '小飞象', timestamp: new Date().toISOString(), queue_length: 15, wait_time: 8, current_visitors: 60, area: '童话小镇' },
  { id: '12', facility_id: '15', facility_name: '太空梭', timestamp: new Date().toISOString(), queue_length: 70, wait_time: 50, current_visitors: 190, area: '未来科技城' }
];

const mockFastPassStrategies: FastPassStrategy[] = [
  { id: '1', facility_id: '1', facility_name: '雷霆过山车', enabled: 1, max_passes_per_hour: 60, min_wait_time_threshold: 20, current_allocated: 45, last_updated: new Date().toISOString() },
  { id: '2', facility_id: '2', facility_name: '梦幻摩天轮', enabled: 1, max_passes_per_hour: 80, min_wait_time_threshold: 15, current_allocated: 52, last_updated: new Date().toISOString() },
  { id: '3', facility_id: '5', facility_name: '太空坠落', enabled: 1, max_passes_per_hour: 50, min_wait_time_threshold: 25, current_allocated: 48, last_updated: new Date().toISOString() },
  { id: '4', facility_id: '6', facility_name: '疯狂大摆锤', enabled: 0, max_passes_per_hour: 45, min_wait_time_threshold: 20, current_allocated: 0, last_updated: new Date().toISOString() },
  { id: '5', facility_id: '9', facility_name: '星际探险', enabled: 1, max_passes_per_hour: 70, min_wait_time_threshold: 18, current_allocated: 38, last_updated: new Date().toISOString() },
  { id: '6', facility_id: '11', facility_name: '大峡谷漂流', enabled: 1, max_passes_per_hour: 55, min_wait_time_threshold: 22, current_allocated: 30, last_updated: new Date().toISOString() },
  { id: '7', facility_id: '15', facility_name: '太空梭', enabled: 1, max_passes_per_hour: 40, min_wait_time_threshold: 25, current_allocated: 35, last_updated: new Date().toISOString() }
];

const mockAlerts: AlertType[] = [
  { id: '1', type: '客流预警', level: 'danger', source: '系统监测', message: '冒险世界区域客流密度达到85%，建议启动客流疏导预案', status: 'active', created_at: '2026-06-06 14:25:00' },
  { id: '2', type: '客流预警', level: 'warning', source: '系统监测', message: '未来科技城区域客流密度达到70%，请密切关注', status: 'active', created_at: '2026-06-06 14:20:00' }
];

export default TrafficMonitoring;
