import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Table, Button, Tag, Space, List, Modal, message, Progress } from 'antd';
import {
  SafetyOutlined,
  WarningOutlined,
  ThunderboltOutlined,
  DashboardOutlined,
  AlertOutlined,
  FireOutlined,
  LogoutOutlined,
  UserOutlined,
  PhoneOutlined
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import type { ColumnsType } from 'antd/es/table';
import { SafetyMonitoring as SafetyMonitoringType, Alert } from '../types';

const SafetyMonitoring: React.FC = () => {
  const [monitoringData, setMonitoringData] = useState<SafetyMonitoringType[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [evacuationModalVisible, setEvacuationModalVisible] = useState(false);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        const [m, a] = await Promise.all([
          window.electronAPI.getSafetyMonitoring(),
          window.electronAPI.getAlerts()
        ]);
        setMonitoringData(m);
        setAlerts(a);
      } else {
        setMonitoringData(mockMonitoringData);
        setAlerts(mockAlerts);
      }
    } catch (e) {
      setMonitoringData(mockMonitoringData);
      setAlerts(mockAlerts);
    }
  };

  const handleStartEvacuation = () => {
    Modal.confirm({
      title: '启动应急疏散',
      icon: <WarningOutlined style={{ color: '#ff4d4f' }} />,
      content: '确认启动全园应急疏散流程吗？此操作将通知所有工作人员并启动应急广播。',
      okText: '确认启动',
      okType: 'danger',
      cancelText: '取消',
      onOk: () => {
        message.success('应急疏散流程已启动！正在通知所有工作人员...');
        setEvacuationModalVisible(true);
      }
    });
  };

  const getGaugeOption = (value: number, max: number, title: string, unit: string, color: string) => ({
    series: [{
      type: 'gauge',
      startAngle: 200,
      endAngle: -20,
      min: 0,
      max: max,
      splitNumber: 10,
      radius: '90%',
      itemStyle: { color: color },
      progress: {
        show: true,
        width: 15
      },
      pointer: {
        show: true,
        length: '60%',
        width: 5
      },
      axisLine: {
        lineStyle: {
          width: 15,
          color: [
            [0.6, '#52c41a'],
            [0.8, '#faad14'],
            [1, '#ff4d4f']
          ]
        }
      },
      axisTick: {
        distance: -20,
        splitNumber: 5,
        lineStyle: {
          width: 1,
          color: '#999'
        }
      },
      splitLine: {
        distance: -25,
        length: 10,
        lineStyle: {
          width: 2,
          color: '#999'
        }
      },
      axisLabel: {
        distance: -30,
        color: '#999',
        fontSize: 10
      },
      anchor: {
        show: true,
        size: 10,
        itemStyle: {
          color: color
        }
      },
      title: {
        show: true,
        offsetCenter: [0, '70%'],
        fontSize: 14,
        color: '#666'
      },
      detail: {
        valueAnimation: true,
        fontSize: 24,
        fontWeight: 'bold',
        offsetCenter: [0, '30%'],
        formatter: `{value} ${unit}`,
        color: color
      },
      data: [{ value: value, name: title }]
    }]
  });

  const getTrendOption = () => {
    const hours = Array.from({ length: 12 }, (_, i) => `${i + 8}:00`);
    return {
      tooltip: { trigger: 'axis' },
      legend: {
        data: ['转速', '温度', '振动'],
        bottom: 0
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '15%',
        top: '10%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: hours
      },
      yAxis: {
        type: 'value'
      },
      series: [
        {
          name: '转速',
          type: 'line',
          smooth: true,
          data: hours.map(() => 60 + Math.random() * 40),
          itemStyle: { color: '#1677ff' },
          areaStyle: { opacity: 0.1 }
        },
        {
          name: '温度',
          type: 'line',
          smooth: true,
          data: hours.map(() => 30 + Math.random() * 20),
          itemStyle: { color: '#fa8c16' },
          areaStyle: { opacity: 0.1 }
        },
        {
          name: '振动',
          type: 'line',
          smooth: true,
          data: hours.map(() => 1 + Math.random() * 3),
          itemStyle: { color: '#722ed1' },
          areaStyle: { opacity: 0.1 }
        }
      ]
    };
  };

  const getAlertLevelColor = (level: string): string => {
    const colorMap: Record<string, string> = {
      critical: 'red',
      danger: 'volcano',
      warning: 'orange',
      info: 'blue'
    };
    return colorMap[level] || 'default';
  };

  const getAlertLevelText = (level: string): string => {
    const textMap: Record<string, string> = {
      critical: '紧急',
      danger: '危险',
      warning: '警告',
      info: '提示'
    };
    return textMap[level] || level;
  };

  const monitoringColumns: ColumnsType<SafetyMonitoringType> = [
    {
      title: '设备名称',
      dataIndex: 'facility_name',
      key: 'facility_name',
      width: 150
    },
    {
      title: '转速 (rpm)',
      dataIndex: 'rotation_speed',
      key: 'rotation_speed',
      width: 120,
      render: (value?: number) => {
        const v = value || 0;
        const status = v > 90 ? 'exception' : v > 70 ? 'normal' : 'success';
        return (
          <Progress
            percent={Math.min(v, 100)}
            status={status}
            size="small"
            format={() => `${v.toFixed(1)}`}
          />
        );
      }
    },
    {
      title: '电流 (A)',
      dataIndex: 'current',
      key: 'current',
      width: 120,
      render: (value?: number) => {
        const v = value || 0;
        const status = v > 45 ? 'exception' : v > 35 ? 'normal' : 'success';
        return (
          <Progress
            percent={Math.min(v * 2, 100)}
            status={status}
            size="small"
            format={() => `${v.toFixed(1)}`}
          />
        );
      }
    },
    {
      title: '温度 (°C)',
      dataIndex: 'temperature',
      key: 'temperature',
      width: 120,
      render: (value?: number) => {
        const v = value || 0;
        const status = v > 50 ? 'exception' : v > 40 ? 'normal' : 'success';
        return (
          <Progress
            percent={Math.min(v * 1.5, 100)}
            status={status}
            size="small"
            format={() => `${v.toFixed(1)}`}
          />
        );
      }
    },
    {
      title: '振动 (mm/s)',
      dataIndex: 'vibration',
      key: 'vibration',
      width: 120,
      render: (value?: number) => {
        const v = value || 0;
        const status = v > 4.5 ? 'exception' : v > 3 ? 'normal' : 'success';
        return (
          <Progress
            percent={Math.min(v * 18, 100)}
            status={status}
            size="small"
            format={() => `${v.toFixed(2)}`}
          />
        );
      }
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={status === 'warning' ? 'orange' : 'green'}>
          {status === 'warning' ? '异常' : '正常'}
        </Tag>
      )
    }
  ];

  const criticalAlerts = alerts.filter(a => a.level === 'critical' && a.status === 'active').length;
  const warningAlerts = alerts.filter(a => (a.level === 'warning' || a.level === 'danger') && a.status === 'active').length;
  const normalDevices = monitoringData.filter(m => m.status === 'normal').length;

  const evacuationSteps = [
    { title: '第一步', content: '立即停止所有游乐设施运行，确保游客安全' },
    { title: '第二步', content: '启动应急广播系统，告知游客疏散路线' },
    { title: '第三步', content: '各区域工作人员引导游客前往最近的安全集合点' },
    { title: '第四步', content: '安保人员维持秩序，防止踩踏事故发生' },
    { title: '第五步', content: '医护人员到达指定位置待命，准备救治伤员' },
    { title: '第六步', content: '清点各区域人数，确认所有人员安全撤离' }
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">安全监测与应急</div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>正常设备</div>
                <div style={{ fontSize: 28, fontWeight: 600, color: '#52c41a' }}>
                  {normalDevices} / {monitoringData.length}
                </div>
              </div>
              <DashboardOutlined style={{ fontSize: 40, color: '#52c41a', opacity: 0.6 }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>紧急告警</div>
                <div style={{ fontSize: 28, fontWeight: 600, color: '#ff4d4f' }}>
                  {criticalAlerts}
                </div>
              </div>
              <ThunderboltOutlined style={{ fontSize: 40, color: '#ff4d4f', opacity: 0.6 }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>一般告警</div>
                <div style={{ fontSize: 28, fontWeight: 600, color: '#faad14' }}>
                  {warningAlerts}
                </div>
              </div>
              <WarningOutlined style={{ fontSize: 40, color: '#faad14', opacity: 0.6 }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Button
              type="primary"
              size="large"
              danger
              icon={<FireOutlined />}
              onClick={handleStartEvacuation}
              style={{ width: '100%', height: 60, fontSize: 16 }}
            >
              应急疏散流程
            </Button>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={6}>
          <Card title="转速监测">
            <ReactECharts
              option={getGaugeOption(75.6, 120, '平均转速', 'rpm', '#1677ff')}
              style={{ height: 220 }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card title="电流监测">
            <ReactECharts
              option={getGaugeOption(32.4, 60, '平均电流', 'A', '#52c41a')}
              style={{ height: 220 }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card title="温度监测">
            <ReactECharts
              option={getGaugeOption(38.5, 70, '平均温度', '°C', '#fa8c16')}
              style={{ height: 220 }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card title="振动监测">
            <ReactECharts
              option={getGaugeOption(2.8, 6, '平均振动', 'mm/s', '#722ed1')}
              style={{ height: 220 }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={14}>
          <Card title="设备实时监测数据">
            <Table
              columns={monitoringColumns}
              dataSource={monitoringData}
              rowKey="id"
              pagination={{ pageSize: 6 }}
              size="small"
            />
          </Card>
        </Col>
        <Col span={10}>
          <Card 
            title="实时告警列表" 
            extra={<Tag color="red">{criticalAlerts + warningAlerts} 条未处理</Tag>}
          >
            <List
              dataSource={alerts.filter(a => a.status === 'active').slice(0, 6)}
              renderItem={(item) => (
                <List.Item style={{ padding: '12px 0', borderBottom: '1px solid #f0f0f0' }}>
                  <List.Item.Meta
                    avatar={
                      <Tag color={getAlertLevelColor(item.level)} style={{ marginRight: 0 }}>
                        {getAlertLevelText(item.level)}
                      </Tag>
                    }
                    title={
                      <span style={{ fontSize: 14 }}>{item.message}</span>
                    }
                    description={
                      <Space size={[8, 4]} wrap style={{ fontSize: 12, color: '#999' }}>
                        <span>{item.type}</span>
                        <span>{item.source}</span>
                        <span>{item.created_at}</span>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card title="参数趋势（近12小时）">
            <ReactECharts option={getTrendOption()} style={{ height: 300 }} />
          </Card>
        </Col>
      </Row>

      <Modal
        title={
          <Space>
            <FireOutlined style={{ color: '#ff4d4f', fontSize: 20 }} />
            <span>应急疏散流程</span>
          </Space>
        }
        open={evacuationModalVisible}
        onCancel={() => setEvacuationModalVisible(false)}
        width={700}
        footer={[
          <Button key="close" onClick={() => setEvacuationModalVisible(false)}>
            关闭
          </Button>,
          <Button key="contact" type="primary" icon={<PhoneOutlined />}>
            联系应急指挥部
          </Button>
        ]}
      >
        <div style={{ padding: '16px 0' }}>
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            {evacuationSteps.map((step, idx) => (
              <Card key={idx} size="small">
                <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                  <div style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: idx === 0 ? '#ff4d4f' : '#1677ff',
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 'bold',
                    marginRight: 16,
                    flexShrink: 0
                  }}>
                    {idx + 1}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{step.title}</div>
                    <div style={{ color: '#666' }}>{step.content}</div>
                  </div>
                </div>
              </Card>
            ))}
          </Space>

          <Card size="small" style={{ marginTop: 16, background: '#fff7e6', border: '1px solid #ffd591' }}>
            <Space align="start">
              <AlertOutlined style={{ color: '#fa8c16', fontSize: 20, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 600, color: '#d46b08', marginBottom: 4 }}>紧急联系方式</div>
                <Space direction="vertical" size="small">
                  <Space>
                    <PhoneOutlined />
                    <span>应急指挥部: 110（内线）</span>
                  </Space>
                  <Space>
                    <UserOutlined />
                    <span>安全主管: 张经理 138****1234</span>
                  </Space>
                  <Space>
                    <LogoutOutlined />
                    <span>安全集合点: 正门广场、中心花园、后门停车场</span>
                  </Space>
                </Space>
              </div>
            </Space>
          </Card>
        </div>
      </Modal>
    </div>
  );
};

const mockMonitoringData: SafetyMonitoringType[] = [
  { id: 'm1', facility_id: '1', facility_name: '雷霆过山车', timestamp: new Date().toISOString(), rotation_speed: 85.6, current: 42.3, temperature: 45.2, vibration: 3.2, status: 'normal' },
  { id: 'm2', facility_id: '2', facility_name: '梦幻摩天轮', timestamp: new Date().toISOString(), rotation_speed: 25.4, current: 18.5, temperature: 32.1, vibration: 1.2, status: 'normal' },
  { id: 'm3', facility_id: '3', facility_name: '旋转木马', timestamp: new Date().toISOString(), rotation_speed: 15.2, current: 8.3, temperature: 28.5, vibration: 0.5, status: 'normal' },
  { id: 'm4', facility_id: '5', facility_name: '太空坠落', timestamp: new Date().toISOString(), rotation_speed: 95.8, current: 52.1, temperature: 58.3, vibration: 4.8, status: 'warning' },
  { id: 'm5', facility_id: '6', facility_name: '疯狂大摆锤', timestamp: new Date().toISOString(), rotation_speed: 68.4, current: 35.6, temperature: 42.0, vibration: 2.8, status: 'normal' },
  { id: 'm6', facility_id: '7', facility_name: '加勒比海盗', timestamp: new Date().toISOString(), rotation_speed: 32.1, current: 22.4, temperature: 35.2, vibration: 1.8, status: 'normal' },
  { id: 'm7', facility_id: '8', facility_name: '欢乐碰碰车', timestamp: new Date().toISOString(), rotation_speed: 0, current: 15.2, temperature: 30.5, vibration: 0.3, status: 'normal' },
  { id: 'm8', facility_id: '9', facility_name: '星际探险', timestamp: new Date().toISOString(), rotation_speed: 0, current: 25.8, temperature: 38.2, vibration: 0.8, status: 'normal' },
  { id: 'm9', facility_id: '12', facility_name: '小飞象', timestamp: new Date().toISOString(), rotation_speed: 20.5, current: 12.3, temperature: 29.8, vibration: 0.9, status: 'normal' },
  { id: 'm10', facility_id: '15', facility_name: '太空梭', timestamp: new Date().toISOString(), rotation_speed: 88.2, current: 48.5, temperature: 52.1, vibration: 4.2, status: 'warning' }
];

const mockAlerts: Alert[] = [
  { id: 'a1', type: '设备异常', level: 'critical', source: '系统监测', message: '太空坠落振动值超过安全阈值，需要紧急停机检查', status: 'active', created_at: '2026-06-06 14:35:00' },
  { id: 'a2', type: '设备异常', level: 'danger', source: '系统监测', message: '太空梭温度传感器读数偏高，建议检查散热系统', status: 'active', created_at: '2026-06-06 14:30:00' },
  { id: 'a3', type: '安全告警', level: 'warning', source: '安保系统', message: '冒险世界区域发现未授权人员进入', status: 'active', created_at: '2026-06-06 14:25:00' },
  { id: 'a4', type: '设备异常', level: 'warning', source: '系统监测', message: '雷霆过山车电流波动异常，需要关注', status: 'active', created_at: '2026-06-06 14:20:00' },
  { id: 'a5', type: '客流预警', level: 'info', source: '系统监测', message: '梦幻王国区域客流密度达到65%', status: 'active', created_at: '2026-06-06 14:15:00' },
  { id: 'a6', type: '安全告警', level: 'critical', source: '消防系统', message: '梦幻摩天轮温度传感器读数异常', status: 'resolved', created_at: '2026-06-06 13:00:00', resolved_at: '2026-06-06 13:15:00', resolved_by: '张工' }
];

export default SafetyMonitoring;
