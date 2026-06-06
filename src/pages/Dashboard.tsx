import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, List, Tag, Progress, Space } from 'antd';
import {
  EnvironmentOutlined,
  TeamOutlined,
  SafetyOutlined,
  DollarOutlined,
  WarningOutlined,
  ToolOutlined
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { Facility, Alert, RealTimeTraffic, Statistic as StatisticType } from '../types';

const Dashboard: React.FC = () => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [traffic, setTraffic] = useState<RealTimeTraffic[]>([]);
  const [stats, setStats] = useState<StatisticType[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        const [f, a, t, s] = await Promise.all([
          window.electronAPI.getFacilities(),
          window.electronAPI.getAlerts(),
          window.electronAPI.getRealTimeTraffic(),
          window.electronAPI.getStatistics({ period: 'daily', days: 7 })
        ]);
        setFacilities(f);
        setAlerts(a.filter(alert => alert.status === 'active').slice(0, 5));
        setTraffic(t);
        setStats(s.slice(0, 7));
      } else {
        setFacilities(mockFacilities);
        setAlerts(mockAlerts);
        setTraffic(mockTraffic);
        setStats(mockStats);
      }
    } catch (e) {
      setFacilities(mockFacilities);
      setAlerts(mockAlerts);
      setTraffic(mockTraffic);
      setStats(mockStats);
    }
  };

  const runningFacilities = facilities.filter(f => f.status === '运行中').length;
  const totalVisitors = traffic.reduce((sum, t) => sum + t.current_visitors, 0);
  const activeAlerts = alerts.filter(a => a.status === 'active').length;
  const todayRevenue = stats.length > 0 ? stats[0].revenue : 0;

  const getVisitorTrendOption = () => ({
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: stats.map(s => s.date?.slice(5) || '')
    },
    yAxis: { type: 'value', name: '游客量' },
    series: [{
      data: stats.map(s => s.total_visitors),
      type: 'line',
      smooth: true,
      areaStyle: {},
      itemStyle: { color: '#1677ff' }
    }]
  });

  const getFacilityStatusOption = () => ({
    tooltip: { trigger: 'item' },
    series: [{
      type: 'pie',
      radius: ['40%', '70%'],
      data: [
        { value: runningFacilities, name: '运行中', itemStyle: { color: '#52c41a' } },
        { value: facilities.filter(f => f.status === '维护中').length, name: '维护中', itemStyle: { color: '#faad14' } },
        { value: facilities.filter(f => f.status === '暂停').length, name: '暂停', itemStyle: { color: '#ff4d4f' } },
        { value: facilities.filter(f => f.status === '关闭').length, name: '关闭', itemStyle: { color: '#8c8c8c' } }
      ],
      label: { show: true, formatter: '{b}: {c}' }
    }]
  });

  const getAreaTrafficOption = () => {
    const areaMap: Record<string, number> = {};
    traffic.forEach(t => {
      areaMap[t.area] = (areaMap[t.area] || 0) + t.current_visitors;
    });
    return {
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'value', name: '游客数' },
      yAxis: { type: 'category', data: Object.keys(areaMap) },
      series: [{
        data: Object.values(areaMap),
        type: 'bar',
        itemStyle: { color: '#1677ff' }
      }]
    };
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">系统概览</div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="运行设施"
              value={runningFacilities}
              suffix={`/ ${facilities.length}`}
              prefix={<EnvironmentOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="当前在园游客"
              value={totalVisitors}
              prefix={<TeamOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="活跃告警"
              value={activeAlerts}
              prefix={<WarningOutlined style={{ color: '#ff4d4f' }} />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="今日营收"
              value={todayRevenue}
              precision={2}
              prefix={<DollarOutlined style={{ color: '#faad14' }} />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={16}>
          <Card title="游客量趋势（近7天）">
            <ReactECharts option={getVisitorTrendOption()} style={{ height: 300 }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card title="设施状态分布">
            <ReactECharts option={getFacilityStatusOption()} style={{ height: 300 }} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={12}>
          <Card title="各区域实时客流">
            <ReactECharts option={getAreaTrafficOption()} style={{ height: 350 }} />
          </Card>
        </Col>
        <Col span={12}>
          <Card 
            title="实时告警" 
            extra={<Tag color="red">{activeAlerts} 条未处理</Tag>}
          >
            <List
              dataSource={alerts}
              renderItem={(item) => (
                <List.Item style={{ padding: '12px 0' }}>
                  <List.Item.Meta
                    avatar={
                      <Tag color={item.level === 'critical' || item.level === 'danger' ? 'red' : item.level === 'warning' ? 'orange' : 'blue'}>
                        {item.level === 'critical' ? '紧急' : item.level === 'danger' ? '危险' : item.level === 'warning' ? '警告' : '提示'}
                      </Tag>
                    }
                    title={item.message}
                    description={
                      <Space>
                        <span>{item.type}</span>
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
          <Card title="热门设施排队情况">
            <Row gutter={[16, 16]}>
              {traffic.slice(0, 6).map(t => (
                <Col span={8} key={t.id}>
                  <Card size="small">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontWeight: 500 }}>{t.facility_name}</span>
                      <Tag color={t.wait_time > 40 ? 'red' : t.wait_time > 20 ? 'orange' : 'green'}>
                        等待 {t.wait_time} 分钟
                      </Tag>
                    </div>
                    <Progress 
                      percent={Math.min(t.wait_time * 2, 100)} 
                      showInfo={false}
                      strokeColor={t.wait_time > 40 ? '#ff4d4f' : t.wait_time > 20 ? '#faad14' : '#52c41a'}
                    />
                    <div style={{ marginTop: 8, fontSize: 12, color: '#666' }}>
                      排队人数: {t.queue_length} | 当前游客: {t.current_visitors}
                    </div>
                  </Card>
                </Col>
              ))}
            </Row>
          </Card>
        </Col>
      </Row>
    </div>
  );
};

const mockFacilities: Facility[] = [
  { id: '1', name: '雷霆过山车', type: '过山车', capacity: 24, duration: 5, height_limit: 140, status: '运行中', area: '冒险世界', x_position: 150, y_position: 120, total_runs: 500, total_runtime: 2500 },
  { id: '2', name: '梦幻摩天轮', type: '摩天轮', capacity: 120, duration: 15, height_limit: 0, status: '运行中', area: '梦幻王国', x_position: 400, y_position: 100, total_runs: 200, total_runtime: 3000 },
  { id: '3', name: '旋转木马', type: '旋转木马', capacity: 40, duration: 8, height_limit: 0, status: '运行中', area: '童话小镇', x_position: 600, y_position: 150, total_runs: 800, total_runtime: 6400 },
  { id: '4', name: '激流探险', type: '激流勇进', capacity: 20, duration: 10, height_limit: 120, status: '维护中', area: '水上乐园', x_position: 200, y_position: 300, total_runs: 350, total_runtime: 3500 },
  { id: '5', name: '太空坠落', type: '跳楼机', capacity: 16, duration: 3, height_limit: 130, status: '运行中', area: '未来科技城', x_position: 700, y_position: 250, total_runs: 600, total_runtime: 1800 },
  { id: '6', name: '疯狂大摆锤', type: '大摆锤', capacity: 30, duration: 6, height_limit: 130, status: '运行中', area: '冒险世界', x_position: 100, y_position: 250, total_runs: 450, total_runtime: 2700 },
  { id: '7', name: '加勒比海盗', type: '海盗船', capacity: 50, duration: 8, height_limit: 110, status: '运行中', area: '探险岛', x_position: 500, y_position: 350, total_runs: 400, total_runtime: 3200 },
  { id: '8', name: '欢乐碰碰车', type: '碰碰车', capacity: 20, duration: 10, height_limit: 100, status: '运行中', area: '欢乐时光区', x_position: 350, y_position: 280, total_runs: 700, total_runtime: 7000 },
  { id: '9', name: '星际探险', type: '4D影院', capacity: 60, duration: 12, height_limit: 0, status: '运行中', area: '未来科技城', x_position: 650, y_position: 400, total_runs: 300, total_runtime: 3600 },
  { id: '10', name: '惊魂鬼屋', type: '鬼屋', capacity: 10, duration: 15, height_limit: 120, status: '运行中', area: '冒险世界', x_position: 250, y_position: 450, total_runs: 250, total_runtime: 3750 },
  { id: '11', name: '大峡谷漂流', type: '漂流', capacity: 30, duration: 20, height_limit: 110, status: '运行中', area: '探险岛', x_position: 450, y_position: 500, total_runs: 200, total_runtime: 4000 },
  { id: '12', name: '小飞象', type: '小飞象', capacity: 32, duration: 5, height_limit: 90, status: '运行中', area: '童话小镇', x_position: 150, y_position: 550, total_runs: 900, total_runtime: 4500 },
  { id: '13', name: '旋转咖啡杯', type: '旋转杯', capacity: 24, duration: 6, height_limit: 0, status: '暂停', area: '欢乐时光区', x_position: 550, y_position: 200, total_runs: 650, total_runtime: 3900 },
  { id: '14', name: '垂直过山车', type: '云霄飞车', capacity: 20, duration: 4, height_limit: 140, status: '关闭', area: '冒险世界', x_position: 300, y_position: 380, total_runs: 0, total_runtime: 0 },
  { id: '15', name: '太空梭', type: '太空梭', capacity: 12, duration: 2, height_limit: 130, status: '运行中', area: '未来科技城', x_position: 750, y_position: 500, total_runs: 550, total_runtime: 1100 }
];

const mockAlerts: Alert[] = [
  { id: '1', type: '设备异常', level: 'warning', source: '系统监测', message: '雷霆过山车转速超过正常范围，需要检查', status: 'active', created_at: '2026-06-06 14:30:00' },
  { id: '2', type: '客流预警', level: 'danger', source: '系统监测', message: '冒险世界区域客流密度达到85%', status: 'active', created_at: '2026-06-06 14:25:00' },
  { id: '3', type: '库存预警', level: 'info', source: '系统监测', message: '轴承库存接近安全库存阈值', status: 'active', created_at: '2026-06-06 14:20:00' },
  { id: '4', type: '安全告警', level: 'critical', source: '系统监测', message: '梦幻摩天轮温度传感器读数异常', status: 'resolved', created_at: '2026-06-06 13:00:00' },
  { id: '5', type: '客流预警', level: 'warning', source: '系统监测', message: '未来科技城区域客流密度达到70%', status: 'resolved', created_at: '2026-06-06 12:30:00' }
];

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

const mockStats: StatisticType[] = [
  { id: '1', date: '2026-06-06', total_visitors: 15800, avg_wait_time: 28, utilization_rate: 72, revenue: 520000, period: 'daily' },
  { id: '2', date: '2026-06-05', total_visitors: 14200, avg_wait_time: 25, utilization_rate: 68, revenue: 480000, period: 'daily' },
  { id: '3', date: '2026-06-04', total_visitors: 13500, avg_wait_time: 22, utilization_rate: 65, revenue: 450000, period: 'daily' },
  { id: '4', date: '2026-06-03', total_visitors: 16200, avg_wait_time: 30, utilization_rate: 75, revenue: 550000, period: 'daily' },
  { id: '5', date: '2026-06-02', total_visitors: 17500, avg_wait_time: 32, utilization_rate: 78, revenue: 580000, period: 'daily' },
  { id: '6', date: '2026-06-01', total_visitors: 22000, avg_wait_time: 40, utilization_rate: 85, revenue: 720000, period: 'daily' },
  { id: '7', date: '2026-05-31', total_visitors: 20500, avg_wait_time: 38, utilization_rate: 82, revenue: 680000, period: 'daily' }
];

export default Dashboard;
