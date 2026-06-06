import React, { useState, useEffect, useRef } from 'react';
import { Row, Col, Card, Select, DatePicker, Button, Space, message, Statistic } from 'antd';
import { DownloadOutlined, BarChartOutlined, LineChartOutlined, PieChartOutlined, DollarOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { Statistic as StatisticType, Facility } from '../types';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import dayjs, { Dayjs } from 'dayjs';

const { RangePicker } = DatePicker;
const { Option } = Select;

const Statistics: React.FC = () => {
  const [statistics, setStatistics] = useState<StatisticType[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedFacility, setSelectedFacility] = useState<string>('all');
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(30, 'day'), dayjs()]);
  const chartRef = useRef<HTMLDivElement>(null);

  const areas = ['欢乐时光区', '冒险世界', '梦幻王国', '水上乐园', '未来科技城', '童话小镇', '探险岛'];

  useEffect(() => {
    loadData();
  }, [selectedFacility, selectedArea, dateRange]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (window.electronAPI) {
        const [stats, facs] = await Promise.all([
          window.electronAPI.getStatistics({
            facility_id: selectedFacility !== 'all' ? selectedFacility : undefined,
            area: selectedArea !== 'all' ? selectedArea : undefined,
            start_date: dateRange[0].format('YYYY-MM-DD'),
            end_date: dateRange[1].format('YYYY-MM-DD')
          }),
          window.electronAPI.getFacilities()
        ]);
        setStatistics(stats);
        setFacilities(facs);
      } else {
        setStatistics(mockStatistics);
        setFacilities(mockFacilities);
      }
    } catch (e) {
      setStatistics(mockStatistics);
      setFacilities(mockFacilities);
    }
    setLoading(false);
  };

  const getFilteredData = () => {
    let data = [...statistics];
    
    if (selectedFacility !== 'all') {
      data = data.filter(s => s.facility_id === selectedFacility);
    }
    if (selectedArea !== 'all') {
      data = data.filter(s => s.area === selectedArea);
    }
    
    const dateMap: Record<string, StatisticType> = {};
    data.forEach(s => {
      if (dateMap[s.date]) {
        dateMap[s.date].total_visitors += s.total_visitors;
        dateMap[s.date].avg_wait_time = (dateMap[s.date].avg_wait_time + s.avg_wait_time) / 2;
        dateMap[s.date].utilization_rate = (dateMap[s.date].utilization_rate + s.utilization_rate) / 2;
        dateMap[s.date].revenue += s.revenue;
      } else {
        dateMap[s.date] = { ...s };
      }
    });
    
    return Object.values(dateMap).sort((a, b) => a.date.localeCompare(b.date));
  };

  const filteredData = getFilteredData();

  const getVisitorTrendOption = () => ({
    tooltip: { trigger: 'axis' },
    legend: { data: ['游客量', '环比增长'] },
    xAxis: {
      type: 'category',
      data: filteredData.map(s => s.date.slice(5)),
      axisLabel: { rotate: 45 }
    },
    yAxis: [
      { type: 'value', name: '游客量' },
      { type: 'value', name: '增长率(%)', min: -20, max: 20 }
    ],
    series: [
      {
        name: '游客量',
        data: filteredData.map(s => s.total_visitors),
        type: 'bar',
        itemStyle: { color: '#1677ff' }
      },
      {
        name: '环比增长',
        data: filteredData.map((s, i, arr) => {
          if (i === 0) return 0;
          return ((s.total_visitors - arr[i - 1].total_visitors) / arr[i - 1].total_visitors * 100).toFixed(1);
        }),
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        itemStyle: { color: '#52c41a' }
      }
    ]
  });

  const getWaitTimeOption = () => ({
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: filteredData.map(s => s.date.slice(5))
    },
    yAxis: { type: 'value', name: '分钟' },
    series: [{
      data: filteredData.map(s => s.avg_wait_time),
      type: 'line',
      smooth: true,
      areaStyle: { color: 'rgba(250, 173, 20, 0.3)' },
      itemStyle: { color: '#faad14' },
      lineStyle: { color: '#faad14' }
    }]
  });

  const getUtilizationOption = () => ({
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: filteredData.map(s => s.date.slice(5))
    },
    yAxis: { type: 'value', name: '利用率(%)', max: 100 },
    series: [{
      data: filteredData.map(s => s.utilization_rate.toFixed(1)),
      type: 'line',
      smooth: true,
      areaStyle: { color: 'rgba(82, 196, 26, 0.3)' },
      itemStyle: { color: '#52c41a' },
      lineStyle: { color: '#52c41a' },
      markLine: {
        data: [{ type: 'average', name: '平均值' }]
      }
    }]
  });

  const getRevenueOption = () => {
    const areaData: Record<string, number> = {};
    statistics.forEach(s => {
      if (s.area) {
        areaData[s.area] = (areaData[s.area] || 0) + s.revenue;
      }
    });
    
    return {
      tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
      legend: { bottom: 0 },
      series: [{
        type: 'pie',
        radius: ['40%', '70%'],
        data: Object.entries(areaData).map(([name, value]) => ({ name, value })),
        label: { show: true, formatter: '{b}: ¥{c}' }
      }]
    };
  };

  const getAreaStats = () => {
    const areaMap: Record<string, { visitors: number; revenue: number; waitTime: number; count: number }> = {};
    statistics.forEach(s => {
      if (s.area) {
        if (!areaMap[s.area]) {
          areaMap[s.area] = { visitors: 0, revenue: 0, waitTime: 0, count: 0 };
        }
        areaMap[s.area].visitors += s.total_visitors;
        areaMap[s.area].revenue += s.revenue;
        areaMap[s.area].waitTime += s.avg_wait_time;
        areaMap[s.area].count += 1;
      }
    });
    return areaMap;
  };

  const exportPDF = async () => {
    try {
      message.loading('正在生成PDF报告...');
      
      if (window.electronAPI) {
        const result = await window.electronAPI.exportPDFReport({
          start_date: dateRange[0].format('YYYY-MM-DD'),
          end_date: dateRange[1].format('YYYY-MM-DD'),
          facility_id: selectedFacility !== 'all' ? selectedFacility : undefined,
          area: selectedArea !== 'all' ? selectedArea : undefined
        });
        if (result.success) {
          message.success(result.message);
        } else {
          throw new Error(result.message);
        }
      } else {
        if (chartRef.current) {
          const canvas = await html2canvas(chartRef.current, { scale: 2 });
          const imgData = canvas.toDataURL('image/png');
          const pdf = new jsPDF('l', 'mm', 'a4');
          const imgWidth = 280;
          const imgHeight = (canvas.height * imgWidth) / canvas.width;
          pdf.addImage(imgData, 'PNG', 10, 10, imgWidth, imgHeight);
          pdf.save(`统计报告_${dateRange[0].format('YYYYMMDD')}_${dateRange[1].format('YYYYMMDD')}.pdf`);
          message.success('PDF导出成功');
        }
      }
    } catch (e) {
      message.error('PDF导出失败');
    }
  };

  const totalVisitors = filteredData.reduce((sum, s) => sum + s.total_visitors, 0);
  const avgWaitTime = filteredData.length > 0 
    ? (filteredData.reduce((sum, s) => sum + s.avg_wait_time, 0) / filteredData.length).toFixed(1) 
    : 0;
  const avgUtilization = filteredData.length > 0 
    ? (filteredData.reduce((sum, s) => sum + s.utilization_rate, 0) / filteredData.length).toFixed(1) 
    : 0;
  const totalRevenue = filteredData.reduce((sum, s) => sum + s.revenue, 0);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">统计分析</div>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Space wrap>
          <span>设施筛选:</span>
          <Select 
            value={selectedFacility} 
            onChange={setSelectedFacility} 
            style={{ width: 200 }}
            allowClear
          >
            <Option value="all">全部设施</Option>
            {facilities.map(f => (
              <Option key={f.id} value={f.id}>{f.name}</Option>
            ))}
          </Select>

          <span>区域筛选:</span>
          <Select 
            value={selectedArea} 
            onChange={setSelectedArea} 
            style={{ width: 150 }}
            allowClear
          >
            <Option value="all">全部区域</Option>
            {areas.map(area => (
              <Option key={area} value={area}>{area}</Option>
            ))}
          </Select>

          <span>时间范围:</span>
          <RangePicker 
            value={dateRange} 
            onChange={(dates) => dates && setDateRange(dates as [Dayjs, Dayjs])}
          />

          <Button 
            type="primary" 
            icon={<DownloadOutlined />}
            onClick={exportPDF}
          >
            导出月度报告
          </Button>
        </Space>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="总游客量"
              value={totalVisitors}
              prefix={<BarChartOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="平均排队时间"
              value={avgWaitTime}
              suffix="分钟"
              prefix={<LineChartOutlined style={{ color: '#faad14' }} />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="平均设备利用率"
              value={avgUtilization}
              suffix="%"
              prefix={<PieChartOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Statistic
              title="总收入"
              value={totalRevenue}
              precision={2}
              prefix={<DollarOutlined style={{ color: '#722ed1' }} />}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      <div ref={chartRef}>
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col span={16}>
            <Card title="游客量趋势">
              <ReactECharts option={getVisitorTrendOption()} style={{ height: 300 }} />
            </Card>
          </Col>
          <Col span={8}>
            <Card title="各区域收入分布">
              <ReactECharts option={getRevenueOption()} style={{ height: 300 }} />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col span={12}>
            <Card title="平均排队时间趋势">
              <ReactECharts option={getWaitTimeOption()} style={{ height: 300 }} />
            </Card>
          </Col>
          <Col span={12}>
            <Card title="设备利用率趋势">
              <ReactECharts option={getUtilizationOption()} style={{ height: 300 }} />
            </Card>
          </Col>
        </Row>

        <Card title="各区域统计数据" style={{ marginTop: 16 }}>
          <Row gutter={[16, 16]}>
            {Object.entries(getAreaStats()).map(([area, data]) => (
              <Col span={8} key={area}>
                <Card size="small" title={area}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#666' }}>游客量:</span>
                      <span style={{ fontWeight: 500 }}>{data.visitors.toLocaleString()}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#666' }}>收入:</span>
                      <span style={{ fontWeight: 500, color: '#faad14' }}>¥{data.revenue.toLocaleString()}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#666' }}>平均排队:</span>
                      <span style={{ fontWeight: 500 }}>{(data.waitTime / data.count).toFixed(1)} 分钟</span>
                    </div>
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      </div>
    </div>
  );
};

const mockFacilities: Facility[] = [
  { id: '1', name: '雷霆过山车', type: '过山车', capacity: 24, duration: 5, height_limit: 140, status: '运行中', area: '冒险世界', x_position: 150, y_position: 120, total_runs: 500, total_runtime: 2500 },
  { id: '2', name: '梦幻摩天轮', type: '摩天轮', capacity: 120, duration: 15, height_limit: 0, status: '运行中', area: '梦幻王国', x_position: 400, y_position: 100, total_runs: 200, total_runtime: 3000 },
  { id: '3', name: '旋转木马', type: '旋转木马', capacity: 40, duration: 8, height_limit: 0, status: '运行中', area: '童话小镇', x_position: 600, y_position: 150, total_runs: 800, total_runtime: 6400 },
  { id: '4', name: '激流探险', type: '激流勇进', capacity: 20, duration: 10, height_limit: 120, status: '维护中', area: '水上乐园', x_position: 200, y_position: 300, total_runs: 350, total_runtime: 3500 },
  { id: '5', name: '太空坠落', type: '跳楼机', capacity: 16, duration: 3, height_limit: 130, status: '运行中', area: '未来科技城', x_position: 700, y_position: 250, total_runs: 600, total_runtime: 1800 }
];

const mockStatistics: StatisticType[] = Array.from({ length: 30 }, (_, i) => {
  const date = dayjs().subtract(29 - i, 'day').format('YYYY-MM-DD');
  const areas = ['欢乐时光区', '冒险世界', '梦幻王国', '水上乐园', '未来科技城', '童话小镇', '探险岛'];
  return areas.map((area, idx) => ({
    id: `${i}-${idx}`,
    date,
    facility_id: `facility-${idx}`,
    area,
    total_visitors: Math.floor(Math.random() * 3000) + 1000,
    avg_wait_time: Math.floor(Math.random() * 30) + 10,
    utilization_rate: Math.random() * 40 + 40,
    revenue: Math.floor(Math.random() * 80000) + 20000,
    period: 'daily'
  }));
}).flat();

export default Statistics;
