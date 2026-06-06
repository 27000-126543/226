import React, { useState, useEffect, useMemo } from 'react';
import { Card, Radio, Space, Tooltip, Tag, Row, Col } from 'antd';
import { EnvironmentOutlined, ClockCircleOutlined, TeamOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { Facility, RealTimeTraffic, MapArea } from '../types';

type DisplayMode = 'heatmap' | 'status';

interface ParkMapProps {}

const ParkMap: React.FC<ParkMapProps> = () => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [traffic, setTraffic] = useState<RealTimeTraffic[]>([]);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('heatmap');
  const [hoveredFacility, setHoveredFacility] = useState<string | null>(null);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        const [f, t] = await Promise.all([
          window.electronAPI.getFacilities(),
          window.electronAPI.getRealTimeTraffic()
        ]);
        setFacilities(f);
        setTraffic(t);
      } else {
        setFacilities(mockFacilities);
        setTraffic(mockTraffic);
      }
    } catch (e) {
      setFacilities(mockFacilities);
      setTraffic(mockTraffic);
    }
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
          <Card title="区域客流热力排名">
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
          <Card title="设施拥堵TOP5">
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

const mockFacilities: Facility[] = [
  { id: '1', name: '雷霆过山车', type: '过山车', capacity: 24, duration: 5, height_limit: 140, status: '运行中', area: '冒险世界', x_position: 320, y_position: 120, total_runs: 500, total_runtime: 2500 },
  { id: '2', name: '梦幻摩天轮', type: '摩天轮', capacity: 120, duration: 15, height_limit: 0, status: '运行中', area: '梦幻王国', x_position: 600, y_position: 130, total_runs: 200, total_runtime: 3000 },
  { id: '3', name: '旋转木马', type: '旋转木马', capacity: 40, duration: 8, height_limit: 0, status: '运行中', area: '童话小镇', x_position: 370, y_position: 360, total_runs: 800, total_runtime: 6400 },
  { id: '4', name: '激流探险', type: '激流勇进', capacity: 20, duration: 10, height_limit: 120, status: '维护中', area: '水上乐园', x_position: 120, y_position: 340, total_runs: 350, total_runtime: 3500 },
  { id: '5', name: '太空坠落', type: '跳楼机', capacity: 16, duration: 3, height_limit: 130, status: '运行中', area: '未来科技城', x_position: 630, y_position: 340, total_runs: 600, total_runtime: 1800 },
  { id: '6', name: '疯狂大摆锤', type: '大摆锤', capacity: 30, duration: 6, height_limit: 130, status: '运行中', area: '冒险世界', x_position: 400, y_position: 180, total_runs: 450, total_runtime: 2700 },
  { id: '7', name: '加勒比海盗', type: '海盗船', capacity: 50, duration: 8, height_limit: 110, status: '运行中', area: '探险岛', x_position: 500, y_position: 520, total_runs: 400, total_runtime: 3200 },
  { id: '8', name: '欢乐碰碰车', type: '碰碰车', capacity: 20, duration: 10, height_limit: 100, status: '运行中', area: '欢乐时光区', x_position: 120, y_position: 140, total_runs: 700, total_runtime: 7000 },
  { id: '9', name: '星际探险', type: '4D影院', capacity: 60, duration: 12, height_limit: 0, status: '运行中', area: '未来科技城', x_position: 690, y_position: 390, total_runs: 300, total_runtime: 3600 },
  { id: '10', name: '惊魂鬼屋', type: '鬼屋', capacity: 10, duration: 15, height_limit: 120, status: '运行中', area: '冒险世界', x_position: 460, y_position: 200, total_runs: 250, total_runtime: 3750 },
  { id: '11', name: '大峡谷漂流', type: '漂流', capacity: 30, duration: 20, height_limit: 110, status: '运行中', area: '探险岛', x_position: 250, y_position: 520, total_runs: 200, total_runtime: 4000 },
  { id: '12', name: '小飞象', type: '小飞象', capacity: 32, duration: 5, height_limit: 90, status: '运行中', area: '童话小镇', x_position: 320, y_position: 400, total_runs: 900, total_runtime: 4500 },
  { id: '13', name: '旋转咖啡杯', type: '旋转杯', capacity: 24, duration: 6, height_limit: 0, status: '暂停', area: '欢乐时光区', x_position: 180, y_position: 180, total_runs: 650, total_runtime: 3900 },
  { id: '14', name: '垂直过山车', type: '云霄飞车', capacity: 20, duration: 4, height_limit: 140, status: '关闭', area: '冒险世界', x_position: 350, y_position: 220, total_runs: 0, total_runtime: 0 },
  { id: '15', name: '太空梭', type: '太空梭', capacity: 12, duration: 2, height_limit: 130, status: '运行中', area: '未来科技城', x_position: 580, y_position: 380, total_runs: 550, total_runtime: 1100 }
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

export default ParkMap;
