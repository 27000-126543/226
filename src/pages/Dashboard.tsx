import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Statistic, List, Tag, Progress, Space, Spin, message } from 'antd';
import {
  EnvironmentOutlined,
  TeamOutlined,
  SafetyOutlined,
  DollarOutlined,
  WarningOutlined,
  ToolOutlined
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import api from '@/api';
import { Facility, Alert, RealTimeTraffic, Statistic as StatisticType } from '../types';

const Dashboard: React.FC = () => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [traffic, setTraffic] = useState<RealTimeTraffic[]>([]);
  const [stats, setStats] = useState<StatisticType[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dashboardData, trafficData, alertsData, statsData] = await Promise.all([
        api.dashboard.getData(),
        api.traffic.getAll(),
        api.alerts.getAll(5),
        api.statistics.get({ period: 'daily', days: 7 })
      ]);

      setFacilities(Array.isArray(dashboardData.facilities) ? dashboardData.facilities : (Array.isArray(dashboardData) ? dashboardData : []));
      setAlerts(Array.isArray(alertsData) ? alertsData.filter((alert: Alert) => alert.status === 'active').slice(0, 5) : []);
      setTraffic(Array.isArray(trafficData) ? trafficData : []);
      setStats(Array.isArray(statsData) ? statsData.slice(0, 7) : []);
    } catch (e) {
      message.error('加载数据失败，请稍后重试');
      console.error('Failed to load dashboard data:', e);
    } finally {
      setLoading(false);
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
    <Spin spinning={loading}>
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
    </Spin>
  );
};

export default Dashboard;
