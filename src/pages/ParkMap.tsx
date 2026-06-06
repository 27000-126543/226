import React, { useState, useEffect, useMemo } from 'react';
import { Card, Radio, Space, Tooltip, Tag, Row, Col, message } from 'antd';
import { EnvironmentOutlined, ClockCircleOutlined, TeamOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { Facility, RealTimeTraffic, MapArea } from '../types';
import api from '@/api';

type DisplayMode = 'heatmap' | 'status';

interface ParkMapProps {}

const ParkMap: React.FC<ParkMapProps> = () => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [traffic, setTraffic] = useState<RealTimeTraffic[]>([]);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('heatmap');
  const [hoveredFacility, setHoveredFacility] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [mapData, trafficData] = await Promise.all([
        api.map.getData(),
        api.traffic.getAll()
      ]);
      if (mapData && mapData.facilities) {
        setFacilities(mapData.facilities);
      } else if (Array.isArray(mapData)) {
        setFacilities(mapData);
      }
      setTraffic(trafficData);
    } catch (e) {
      message.error('加载地图数据失败');
    }
    setLoading(false);
  };

  const areas: MapArea[] = [
    { name: '欢乐时光区', x: 50, y: 50, width: 200, height: 180, color: '#FFB6C1' },
    { name: '冒险世界', x: 280, y: 50, width: 220, height: 200, color: '#FFA07A' },
    { name: '梦幻王国', x: 530, y: 50, width: 200, height: 180, color: '#DDA0DD' },
    { name: '水上乐园', x: 50, y: 260, width: 200, height: 160, color: '#87CEEB' },
    { name: '未来科技城', x: 530, y: 260, width: 200, height: 180, color: '#98FB98' },
    { name: '童话小镇', x: 280, y: 280, width: 220, height: 160, color: '#F0E68C' },
    { name: '探险岛', x: 50, y: 450, width: 680, height: 140, color: '#DEB887' }
  ];

  const getWaitTime = (facilityId: string): number => {
    const t = traffic.find(item => item.facility_id === facilityId);
    return t?.wait_time || 0;
  };

  const getQueueLength = (facilityId: string): number => {
    const t = traffic.find(item => item.facility_id === facilityId);
    return t?.queue_length || 0;
  };

  const getCurrentVisitors = (facilityId: string): number => {
    const t = traffic.find(item => item.facility_id === facilityId);
    return t?.current_visitors || 0;
  };

  const getHeatColor = (waitTime: number): string => {
    if (waitTime <= 20) return '#52c41a';
    if (waitTime <= 40) return '#faad14';
    return '#ff4d4f';
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case '运行中': return '#52c41a';
      case '维护中': return '#faad14';
      case '暂停': return '#ff4d4f';
      case '关闭': return '#8c8c8c';
      default: return '#8c8c8c';
    }
  };

  const getMarkerColor = (facility: Facility): string => {
    if (displayMode === 'heatmap') {
      return getHeatColor(getWaitTime(facility.id));
    }
    return getStatusColor(facility.status);
  };

  const getAreaHeatIntensity = (areaName: string): number => {
    const areaFacilities = facilities.filter(f => f.area === areaName);
    if (areaFacilities.length === 0) return 0;
    const avgWaitTime = areaFacilities.reduce((sum, f) => sum + getWaitTime(f.id), 0) / areaFacilities.length;
    return Math.min(avgWaitTime / 60, 1);
  };

  const getAreaColor = (area: MapArea): string => {
    if (displayMode === 'heatmap') {
      const intensity = getAreaHeatIntensity(area.name);
      const r = Math.floor(255);
      const g = Math.floor(255 - intensity * 200);
      const b = Math.floor(255 - intensity * 200);
      return `rgba(${r}, ${g}, ${b}, 0.6)`;
    }
    return area.color + '80';
  };

  const renderLegend = () => {
    if (displayMode === 'heatmap') {
      return (
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: '#666' }}>等待时间：</span>
          <Space size={8}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#52c41a' }}></span>
              <span style={{ fontSize: 12 }}>空闲 (≤20分钟)</span>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#faad14' }}></span>
              <span style={{ fontSize: 12 }}>中等 (21-40分钟)</span>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ff4d4f' }}></span>
              <span style={{ fontSize: 12 }}>拥堵 (&gt;40分钟)</span>
            </span>
          </Space>
        </div>
      );
    }
    return (
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <span style={{ fontSize: 13, color: '#666' }}>设备状态：</span>
        <Space size={8}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#52c41a' }}></span>
            <span style={{ fontSize: 12 }}>运行中</span>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#faad14' }}></span>
            <span style={{ fontSize: 12 }}>维护中</span>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#ff4d4f' }}></span>
            <span style={{ fontSize: 12 }}>暂停</span>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: '#8c8c8c' }}></span>
            <span style={{ fontSize: 12 }}>关闭</span>
          </span>
        </Space>
      </div>
    );
  };

  const stats = useMemo(() => {
    const running = facilities.filter(f => f.status === '运行中').length;
    const maintenance = facilities.filter(f => f.status === '维护中').length;
    const avgWait = traffic.length > 0 
      ? Math.round(traffic.reduce((sum, t) => sum + t.wait_time, 0) / traffic.length) 
      : 0;
    const totalQueue = traffic.reduce((sum, t) => sum + t.queue_length, 0);
    return { running, maintenance, avgWait, totalQueue };
  }, [facilities, traffic]);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">园区地图</div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card size="small" className="stat-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>运行设施</div>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#52c41a' }}>
                  {stats.running} <span style={{ fontSize: 14, color: '#999' }}>/{facilities.length}</span>
                </div>
              </div>
              <EnvironmentOutlined style={{ fontSize: 32, color: '#52c41a40' }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="stat-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>平均等待时间</div>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#1677ff' }}>
                  {stats.avgWait} <span style={{ fontSize: 14, color: '#999' }}>分钟</span>
                </div>
              </div>
              <ClockCircleOutlined style={{ fontSize: 32, color: '#1677ff40' }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="stat-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>排队总人数</div>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#faad14' }}>
                  {stats.totalQueue} <span style={{ fontSize: 14, color: '#999' }}>人</span>
                </div>
              </div>
              <TeamOutlined style={{ fontSize: 32, color: '#faad1440' }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="stat-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>维护中设施</div>
                <div style={{ fontSize: 24, fontWeight: 600, color: '#ff4d4f' }}>
                  {stats.maintenance} <span style={{ fontSize: 14, color: '#999' }}>台</span>
                </div>
              </div>
              <InfoCircleOutlined style={{ fontSize: 32, color: '#ff4d4f40' }} />
            </div>
          </Card>
        </Col>
      </Row>

      <Card
        title="园区实时地图"
        extra={
          <Space>
            {renderLegend()}
            <Radio.Group
              value={displayMode}
              onChange={(e) => setDisplayMode(e.target.value)}
              size="small"
            >
              <Radio.Button value="heatmap">等待时间热力</Radio.Button>
              <Radio.Button value="status">设备状态分布</Radio.Button>
            </Radio.Group>
          </Space>
        }
        loading={loading}
      >
        <svg
          width="100%"
          height="620"
          viewBox="0 0 780 620"
          style={{ background: '#f5f5f5', borderRadius: 8 }}
        >
          <defs>
            <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="2" dy="2" stdDeviation="3" floodOpacity="0.2" />
            </filter>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e8e8e8" strokeWidth="0.5" />
            </pattern>
          </defs>
          
          <rect width="780" height="620" fill="url(#grid)" />

          {areas.map((area, index) => (
            <g key={area.name}>
              <rect
                x={area.x}
                y={area.y}
                width={area.width}
                height={area.height}
                fill={getAreaColor(area)}
                stroke="#333"
                strokeWidth="1.5"
                rx="8"
                filter="url(#shadow)"
              />
              <text
                x={area.x + area.width / 2}
                y={area.y + 25}
                textAnchor="middle"
                fontSize="14"
                fontWeight="600"
                fill="#333"
              >
                {area.name}
              </text>
            </g>
          ))}

          {facilities.map((facility) => {
            const isHovered = hoveredFacility === facility.id;
            const waitTime = getWaitTime(facility.id);
            const queueLength = getQueueLength(facility.id);
            const currentVisitors = getCurrentVisitors(facility.id);
            
            return (
              <g key={facility.id}>
                <circle
                  cx={facility.x_position}
                  cy={facility.y_position}
                  r={isHovered ? 14 : 10}
                  fill={getMarkerColor(facility)}
                  stroke="#fff"
                  strokeWidth="2"
                  style={{
                    cursor: 'pointer',
                    transition: 'r 0.2s ease',
                    filter: isHovered ? 'url(#shadow)' : 'none'
                  }}
                  onMouseEnter={() => setHoveredFacility(facility.id)}
                  onMouseLeave={() => setHoveredFacility(null)}
                />
                
                {isHovered && (
                  <g>
                    <rect
                      x={facility.x_position - 90}
                      y={facility.y_position - 110}
                      width="180"
                      height="90"
                      fill="#fff"
                      stroke="#ddd"
                      strokeWidth="1"
                      rx="6"
                      filter="url(#shadow)"
                    />
                    <text
                      x={facility.x_position}
                      y={facility.y_position - 88}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="600"
                      fill="#333"
                    >
                      {facility.name}
                    </text>
                    <line
                      x1={facility.x_position - 80}
                      y1={facility.y_position - 75}
                      x2={facility.x_position + 80}
                      y2={facility.y_position - 75}
                      stroke="#eee"
                      strokeWidth="1"
                    />
                    <text
                      x={facility.x_position - 75}
                      y={facility.y_position - 58}
                      fontSize="12"
                      fill="#666"
                    >
                      等待时间: <tspan fill={getHeatColor(waitTime)} fontWeight="500">{waitTime}分钟</tspan>
                    </text>
                    <text
                      x={facility.x_position - 75}
                      y={facility.y_position - 40}
                      fontSize="12"
                      fill="#666"
                    >
                      排队人数: <tspan fontWeight="500">{queueLength}人</tspan>
                    </text>
                    <text
                      x={facility.x_position - 75}
                      y={facility.y_position - 22}
                      fontSize="12"
                      fill="#666"
                    >
                      当前状态: <tspan fill={getStatusColor(facility.status)} fontWeight="500">{facility.status}</tspan>
                    </text>
                  </g>
                )}

                {!isHovered && (
                  <text
                    x={facility.x_position}
                    y={facility.y_position + 25}
                    textAnchor="middle"
                    fontSize="11"
                    fill="#666"
                  >
                    {facility.name.length > 6 ? facility.name.slice(0, 6) + '...' : facility.name}
                  </text>
                )}
              </g>
            );
          })}

          <g transform="translate(720, 560)">
            <rect x="0" y="0" width="50" height="50" fill="#fff" stroke="#ddd" rx="4" />
            <text x="25" y="18" textAnchor="middle" fontSize="10" fill="#999">N</text>
            <polygon points="25,42 15,28 35,28" fill="#1677ff" />
          </g>
        </svg>
      </Card>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={12}>
          <Card title="区域客流热力排名" loading={loading}>
            {areas.map((area, index) => {
              const intensity = getAreaHeatIntensity(area.name);
              const avgWait = Math.round(intensity * 60);
              return (
                <div key={area.name} style={{ marginBottom: 12, display: 'flex', alignItems: 'center' }}>
                  <span style={{ width: 24, height: 24, borderRadius: '50%', background: area.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, marginRight: 12 }}>
                    {index + 1}
                  </span>
                  <span style={{ width: 100, fontSize: 13 }}>{area.name}</span>
                  <div style={{ flex: 1, height: 8, background: '#f0f0f0', borderRadius: 4, overflow: 'hidden', margin: '0 12px' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${intensity * 100}%`,
                        background: `linear-gradient(90deg, #52c41a 0%, #faad14 50%, #ff4d4f 100%)`,
                        borderRadius: 4
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 12, color: '#666', width: 80, textAlign: 'right' }}>
                    平均等待 {avgWait} 分钟
                  </span>
                </div>
              );
            })}
          </Card>
        </Col>
        <Col span={12}>
          <Card title="设施拥堵TOP5" loading={loading}>
            {facilities
              .map(f => ({ ...f, waitTime: getWaitTime(f.id) }))
              .sort((a, b) => b.waitTime - a.waitTime)
              .slice(0, 5)
              .map((f, index) => (
                <div key={f.id} style={{ marginBottom: 12, display: 'flex', alignItems: 'center' }}>
                  <Tag color={index < 3 ? 'red' : 'orange'} style={{ width: 32, textAlign: 'center' }}>
                    {index + 1}
                  </Tag>
                  <span style={{ flex: 1, fontSize: 13 }}>{f.name}</span>
                  <Tag color={getHeatColor(f.waitTime)}>
                    {f.waitTime} 分钟
                  </Tag>
                </div>
              ))}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default ParkMap;
