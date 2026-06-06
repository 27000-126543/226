import React, { useState, useEffect } from 'react';
import { Table, Button, DatePicker, Card, Row, Col, Tag, Space, message, Spin } from 'antd';
import { CalendarOutlined, SunOutlined, CloudOutlined, ThunderboltOutlined, RobotOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import api from '@/api';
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
      const [plansData, weatherData, holidaysData] = await Promise.all([
        api.operationPlans.getByDate(dateStr),
        api.weather.getForecast(),
        api.holidays.getAll()
      ]);
      setPlans(plansData);
      const todayWeather = Array.isArray(weatherData) ? weatherData.find((w: any) => w.date === dateStr) : null;
      setWeather(todayWeather || null);
      const todayHoliday = Array.isArray(holidaysData) ? holidaysData.find((h: any) => h.date === dateStr) : null;
      setHoliday(todayHoliday || null);
    } catch (e) {
      message.error('加载数据失败，请稍后重试');
      setPlans([]);
      setWeather(null);
      setHoliday(null);
    }
    setLoading(false);
  };

  const handleGenerate = async () => {
    setGenerating(true);
    const dateStr = selectedDate.format('YYYY-MM-DD');
    try {
      const result = await api.operationPlans.generate(dateStr);
      if (result && result.success !== false) {
        message.success(`成功生成运营计划`);
        loadPlanData();
      } else {
        message.error(result?.message || '生成失败');
      }
    } catch (e) {
      message.error('生成失败，请稍后重试');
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

export default OperationPlan;
