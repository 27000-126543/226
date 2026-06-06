import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Badge } from 'antd';
import {
  AppstoreOutlined,
  ScheduleOutlined,
  TeamOutlined,
  ToolOutlined,
  UserOutlined,
  SafetyOutlined,
  CreditCardOutlined,
  BarChartOutlined,
  EnvironmentOutlined
} from '@ant-design/icons';
import Dashboard from './pages/Dashboard';
import FacilityManagement from './pages/FacilityManagement';
import OperationPlan from './pages/OperationPlan';
import TrafficMonitoring from './pages/TrafficMonitoring';
import Maintenance from './pages/Maintenance';
import EmployeeScheduling from './pages/EmployeeScheduling';
import SafetyMonitoring from './pages/SafetyMonitoring';
import TicketManagement from './pages/TicketManagement';
import Statistics from './pages/Statistics';
import ParkMap from './pages/ParkMap';
import { Alert } from './types';

const { Header, Sider, Content } = Layout;

const menuItems = [
  { key: '/', icon: <AppstoreOutlined />, label: '系统概览' },
  { key: '/facilities', icon: <EnvironmentOutlined />, label: '设施管理' },
  { key: '/operation-plan', icon: <ScheduleOutlined />, label: '运营计划' },
  { key: '/traffic', icon: <TeamOutlined />, label: '客流监控' },
  { key: '/maintenance', icon: <ToolOutlined />, label: '维保管理' },
  { key: '/employees', icon: <UserOutlined />, label: '员工排班' },
  { key: '/safety', icon: <SafetyOutlined />, label: '安全监测' },
  { key: '/tickets', icon: <CreditCardOutlined />, label: '票务管理' },
  { key: '/statistics', icon: <BarChartOutlined />, label: '统计分析' },
  { key: '/map', icon: <EnvironmentOutlined />, label: '园区地图' }
];

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedKey, setSelectedKey] = useState('/');
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    setSelectedKey(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    const fetchAlerts = async () => {
      if (window.electronAPI?.getAlerts) {
        try {
          const alerts: Alert[] = await window.electronAPI.getAlerts();
          const activeAlerts = alerts.filter(a => a.status === 'active');
          setAlertCount(activeAlerts.length);
        } catch (e) {
          console.log('Running in browser mode, using mock data');
        }
      }
    };
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const menuItemsWithBadge = menuItems.map(item => {
    if (item.key === '/safety') {
      return {
        ...item,
        label: (
          <Badge count={alertCount} size="small" offset={[10, 0]}>
            {item.label}
          </Badge>
        )
      };
    }
    return item;
  });

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider width={220} theme="dark">
        <div className="logo">🎢 游乐园管理系统</div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItemsWithBadge}
          onClick={handleMenuClick}
        />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '18px', fontWeight: 600 }}>
            大型游乐园智能调度与设备管理系统
          </div>
          <div style={{ color: '#666' }}>
            {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
          </div>
        </Header>
        <Content style={{ margin: '16px', padding: '24px', background: '#fff', borderRadius: '8px', overflow: 'auto' }}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/facilities" element={<FacilityManagement />} />
            <Route path="/operation-plan" element={<OperationPlan />} />
            <Route path="/traffic" element={<TrafficMonitoring />} />
            <Route path="/maintenance" element={<Maintenance />} />
            <Route path="/employees" element={<EmployeeScheduling />} />
            <Route path="/safety" element={<SafetyMonitoring />} />
            <Route path="/tickets" element={<TicketManagement />} />
            <Route path="/statistics" element={<Statistics />} />
            <Route path="/map" element={<ParkMap />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

export default App;
