import React, { useState, useEffect } from 'react';
import { Table, Button, DatePicker, Card, Row, Col, Tag, Space, message, Spin } from 'antd';
import { CalendarOutlined, SunOutlined, CloudOutlined, ThunderboltOutlined, RobotOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { OperationPlan as OperationPlanType, WeatherForecast, Holiday } from '../types';

const OperationPlan: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());
  const [plans, setPlans] = useState<OperationPlanType[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [holiday, setHoliday] = useState<Holiday | null>(null);

  useEffect(() => {
    loadPlanData();
  }, [selectedDate]);

  const loadPlanData = async () => {
    setLoading(true);
    const dateStr = selectedDate.format('YYYY-MM-DD');
    try {
      if (window.electronAPI) {
        const [plansData, weatherData, holidaysData] = await Promise.all([
          window.electronAPI.getOperationPlans(dateStr),
          window.electronAPI.getWeatherForecast(),
          window.electronAPI.getHolidays()
        ]);
        setPlans(plansData);
        const todayWeather = weatherData.find(w => w.date === dateStr);
        setWeather(todayWeather || null);
        const todayHoliday = holidaysData.find(h => h.date === dateStr);
        setHoliday(todayHoliday || null);
      } else {
        setPlans(mockPlans);
        setWeather(mockWeather);
        setHoliday(mockHoliday);
      }
    } catch (e) {
      setPlans(mockPlans);
      setWeather(mockWeather);
      setHoliday(mockHoliday);
    }
    setLoading(false);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    const dateStr = selectedDate.format('YYYY-MM-DD');
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.generateOperationPlan(dateStr);
        if (result.success) {
          message.success(`成功生成 ${result.generated} 条运营计划`);
          loadPlanData();
        } else {
          message.error('生成失败');
        }
      } else {
        await new Promise(resolve => setTimeout(resolve, 1000));
        message.success('成功生成 12 条运营计划');
        setPlans(mockPlans);
      }
    } catch (e) {
      message.error('生成失败');
    }
    setGenerating(false);
  };

  const getWeatherIcon = (condition: string) => {
    if (condition.includes('雨') || condition.includes('雷')) {
      return <ThunderboltOutlined style={{ fontSize: 32, color: '#1677ff' }} />;
    } else if (condition.includes('云') || condition.includes('阴')) {
      return <CloudOutlined style={{ fontSize: 32, color: '#8c8c8c' }} />;
    }
    return <SunOutlined style={{ fontSize: 32, color: '#faad14' }} />;
  };

  const getStatusTag = (status: string) => {
    const colorMap: Record<string, string> = {
      '开放': 'green',
      '维护': 'orange',
      '关闭': 'default'
    };
    return <Tag color={colorMap[status] || 'default'}>{status}</Tag>;
  };

  const columns = [
    { title: '设施名称', dataIndex: 'facility_name', key: 'facility_name' },
    { title: '区域', dataIndex: 'area', key: 'area' },
    { title: '开放时段', key: 'time', render: (_: any, record: OperationPlanType) => `${record.start_time} - ${record.end_time}` },
    { title: '班次', dataIndex: 'shifts', key: 'shifts' },
    { title: '预计游客数', dataIndex: 'estimated_visitors', key: 'estimated_visitors' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (status: string) => getStatusTag(status) }
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">每日运营计划</div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <CalendarOutlined style={{ fontSize: 32, color: '#1677ff' }} />
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>选择日期</div>
                <DatePicker
                  value={selectedDate}
                  onChange={(date) => date && setSelectedDate(date)}
                  style={{ width: 200 }}
                  format="YYYY-MM-DD"
                />
              </div>
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              {weather ? getWeatherIcon(weather.condition) : <Spin size="large" />}
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>天气预报</div>
                {weather ? (
                  <Space direction="vertical" size={0}>
                    <span style={{ fontSize: 16, fontWeight: 500 }}>{weather.condition}</span>
                    <span style={{ fontSize: 14, color: '#888' }}>
                      {weather.temperature_min}°C ~ {weather.temperature_max}°C | 降水概率 {weather.precipitation}%
                    </span>
                  </Space>
                ) : (
                  <span>暂无数据</span>
                )}
              </div>
            </div>
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <RobotOutlined style={{ fontSize: 32, color: '#52c41a' }} />
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>节假日信息</div>
                {holiday ? (
                  <Space direction="vertical" size={0}>
                    <Tag color="red" style={{ fontSize: 14, fontWeight: 500 }}>{holiday.name}</Tag>
                    <span style={{ fontSize: 12, color: '#888' }}>{holiday.type}</span>
                  </Space>
                ) : (
                  <span style={{ fontSize: 14, color: '#888' }}>普通工作日</span>
                )}
              </div>
            </div>
          </Card>
        </Col>
      </Row>

      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<RobotOutlined />} onClick={handleGenerate} loading={generating}>
          一键生成计划
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={plans}
        rowKey="id"
        loading={loading}
      />
    </div>
  );
};

const mockPlans: OperationPlanType[] = [
  { id: '1', date: '2026-06-06', facility_id: '1', facility_name: '雷霆过山车', area: '冒险世界', start_time: '09:00', end_time: '21:00', shifts: 4, estimated_visitors: 2500, status: '开放' },
  { id: '2', date: '2026-06-06', facility_id: '2', facility_name: '梦幻摩天轮', area: '梦幻王国', start_time: '09:00', end_time: '21:00', shifts: 4, estimated_visitors: 1800, status: '开放' },
  { id: '3', date: '2026-06-06', facility_id: '3', facility_name: '旋转木马', area: '童话小镇', start_time: '09:00', end_time: '20:00', shifts: 3, estimated_visitors: 1200, status: '开放' },
  { id: '4', date: '2026-06-06', facility_id: '4', facility_name: '激流探险', area: '水上乐园', start_time: '10:00', end_time: '19:00', shifts: 3, estimated_visitors: 900, status: '维护' },
  { id: '5', date: '2026-06-06', facility_id: '5', facility_name: '太空坠落', area: '未来科技城', start_time: '09:00', end_time: '21:00', shifts: 4, estimated_visitors: 2200, status: '开放' },
  { id: '6', date: '2026-06-06', facility_id: '6', facility_name: '疯狂大摆锤', area: '冒险世界', start_time: '09:00', end_time: '20:00', shifts: 3, estimated_visitors: 1600, status: '开放' },
  { id: '7', date: '2026-06-06', facility_id: '7', facility_name: '加勒比海盗', area: '探险岛', start_time: '09:00', end_time: '20:00', shifts: 3, estimated_visitors: 1400, status: '开放' },
  { id: '8', date: '2026-06-06', facility_id: '8', facility_name: '欢乐碰碰车', area: '欢乐时光区', start_time: '09:00', end_time: '21:00', shifts: 4, estimated_visitors: 1000, status: '开放' },
  { id: '9', date: '2026-06-06', facility_id: '9', facility_name: '星际探险', area: '未来科技城', start_time: '10:00', end_time: '20:00', shifts: 3, estimated_visitors: 1500, status: '开放' },
  { id: '10', date: '2026-06-06', facility_id: '10', facility_name: '惊魂鬼屋', area: '冒险世界', start_time: '10:00', end_time: '21:00', shifts: 3, estimated_visitors: 800, status: '开放' },
  { id: '11', date: '2026-06-06', facility_id: '11', facility_name: '大峡谷漂流', area: '探险岛', start_time: '10:00', end_time: '19:00', shifts: 3, estimated_visitors: 1100, status: '开放' },
  { id: '12', date: '2026-06-06', facility_id: '12', facility_name: '小飞象', area: '童话小镇', start_time: '09:00', end_time: '20:00', shifts: 3, estimated_visitors: 900, status: '开放' }
];

const mockWeather: WeatherForecast = {
  id: '1',
  date: '2026-06-06',
  condition: '晴',
  temperature_min: 22,
  temperature_max: 32,
  precipitation: 10,
  wind_speed: 8
};

const mockHoliday: Holiday | null = null;

export default OperationPlan;
