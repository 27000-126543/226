import React, { useState, useEffect } from 'react';
import { Row, Col, Card, Table, Button, Tag, Space, Modal, message, Calendar, Badge, Select } from 'antd';
import {
  TeamOutlined,
  CalendarOutlined,
  SwapOutlined,
  CheckOutlined,
  CloseOutlined,
  ThunderboltOutlined
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { Employee, Schedule, ShiftChangeRequest } from '../types';

const { Option } = Select;

const EmployeeScheduling: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [shiftRequests, setShiftRequests] = useState<ShiftChangeRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      if (window.electronAPI) {
        const [e, s, r] = await Promise.all([
          window.electronAPI.getEmployees(),
          window.electronAPI.getSchedules(),
          window.electronAPI.getShiftChangeRequests()
        ]);
        setEmployees(e);
        setSchedules(s);
        setShiftRequests(r);
      } else {
        setEmployees(mockEmployees);
        setSchedules(mockSchedules);
        setShiftRequests(mockShiftRequests);
      }
    } catch (e) {
      setEmployees(mockEmployees);
      setSchedules(mockSchedules);
      setShiftRequests(mockShiftRequests);
    }
  };

  const handleGenerateSchedule = async () => {
    setLoading(true);
    try {
      const startDate = dayjs().startOf('week').format('YYYY-MM-DD');
      const endDate = dayjs().endOf('week').format('YYYY-MM-DD');
      
      if (window.electronAPI) {
        const result = await window.electronAPI.generateSchedule(startDate, endDate);
        if (result.success) {
          message.success(`成功生成 ${result.generated} 条排班记录`);
          loadData();
        }
      } else {
        message.success('成功生成本周排班记录');
        setSchedules(generateMockSchedules());
      }
    } catch (e) {
      message.error('生成排班失败');
    } finally {
      setLoading(false);
    }
  };

  const handleApproveRequest = async (id: string, approved: boolean) => {
    try {
      if (window.electronAPI) {
        const result = await window.electronAPI.approveShiftChange(id, approved);
        if (result.success) {
          message.success(approved ? '已批准调班申请' : '已拒绝调班申请');
          loadData();
        }
      } else {
        setShiftRequests(prev => prev.map(r => 
          r.id === id ? { ...r, status: approved ? 'approved' : 'rejected' } : r
        ));
        message.success(approved ? '已批准调班申请' : '已拒绝调班申请');
      }
    } catch (e) {
      message.error('操作失败');
    }
  };

  const employeeColumns: ColumnsType<Employee> = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      width: 120
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      width: 100,
      render: (role: string) => (
        <Tag color={getRoleColor(role)}>{role}</Tag>
      )
    },
    {
      title: '技能',
      dataIndex: 'skills',
      key: 'skills',
      render: (skills: string) => (
        <Space wrap>
          {skills.split(',').map((skill, idx) => (
            <Tag key={idx} color="blue">{skill}</Tag>
          ))}
        </Space>
      )
    },
    {
      title: '本周工时',
      key: 'hours',
      width: 120,
      render: (_, record) => (
        <div>
          <span style={{ fontWeight: 500 }}>{record.current_hours}</span>
          <span style={{ color: '#999', marginLeft: 4 }}>/ {record.max_hours_per_week} h</span>
        </div>
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: string) => (
        <Tag color={status === 'active' ? 'green' : 'default'}>
          {status === 'active' ? '在岗' : '休假'}
        </Tag>
      )
    }
  ];

  const requestColumns: ColumnsType<ShiftChangeRequest> = [
    {
      title: '申请人',
      dataIndex: 'employee_name',
      key: 'employee_name',
      width: 100
    },
    {
      title: '申请日期',
      dataIndex: 'request_date',
      key: 'request_date',
      width: 120
    },
    {
      title: '申请班次',
      dataIndex: 'requested_shift',
      key: 'requested_shift',
      width: 100,
      render: (shift?: string) => shift || '-'
    },
    {
      title: '原因',
      dataIndex: 'reason',
      key: 'reason',
      ellipsis: true
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const colorMap: Record<string, string> = {
          pending: 'orange',
          approved: 'green',
          rejected: 'red'
        };
        const textMap: Record<string, string> = {
          pending: '待审批',
          approved: '已批准',
          rejected: '已拒绝'
        };
        return <Tag color={colorMap[status]}>{textMap[status]}</Tag>;
      }
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_, record) => (
        record.status === 'pending' ? (
          <Space>
            <Button
              type="primary"
              size="small"
              icon={<CheckOutlined />}
              onClick={() => handleApproveRequest(record.id, true)}
            >
              批准
            </Button>
            <Button
              danger
              size="small"
              icon={<CloseOutlined />}
              onClick={() => handleApproveRequest(record.id, false)}
            >
              拒绝
            </Button>
          </Space>
        ) : null
      )
    }
  ];

  const getRoleColor = (role: string): string => {
    const colorMap: Record<string, string> = {
      '操作员': 'blue',
      '演员': 'purple',
      '安保': 'red',
      '维修工': 'orange',
      '客服': 'green'
    };
    return colorMap[role] || 'default';
  };

  const getShiftTypeColor = (type: string): string => {
    const colorMap: Record<string, string> = {
      '早班': 'blue',
      '中班': 'green',
      '晚班': 'purple',
      '休息': 'default'
    };
    return colorMap[type] || 'default';
  };

  const dateCellRender = (value: Dayjs) => {
    const dateStr = value.format('YYYY-MM-DD');
    const daySchedules = schedules.filter(s => s.date === dateStr);
    
    return (
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {daySchedules.slice(0, 3).map(s => (
          <li key={s.id} style={{ fontSize: 12, marginBottom: 2 }}>
            <Badge color={getShiftTypeColor(s.shift_type) === 'default' ? '#999' : undefined} text={
              <span>
                {s.employee_name} - {s.shift_type}
              </span>
            } />
          </li>
        ))}
        {daySchedules.length > 3 && (
          <li style={{ fontSize: 12, color: '#999' }}>
            +{daySchedules.length - 3} 更多
          </li>
        )}
      </ul>
    );
  };

  const onSelectDate = (value: Dayjs) => {
    setSelectedDate(value);
  };

  const selectedDaySchedules = schedules.filter(
    s => s.date === selectedDate.format('YYYY-MM-DD')
  );

  const pendingRequests = shiftRequests.filter(r => r.status === 'pending').length;
  const activeEmployees = employees.filter(e => e.status === 'active').length;

  return (
    <div>
      <div className="page-header">
        <div className="page-title">员工排班管理</div>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>在岗员工</div>
                <div style={{ fontSize: 28, fontWeight: 600, color: '#52c41a' }}>
                  {activeEmployees} / {employees.length}
                </div>
              </div>
              <TeamOutlined style={{ fontSize: 40, color: '#52c41a', opacity: 0.6 }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>本周排班</div>
                <div style={{ fontSize: 28, fontWeight: 600, color: '#1677ff' }}>
                  {schedules.length} 条
                </div>
              </div>
              <CalendarOutlined style={{ fontSize: 40, color: '#1677ff', opacity: 0.6 }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>待审批调班</div>
                <div style={{ fontSize: 28, fontWeight: 600, color: '#faad14' }}>
                  {pendingRequests} 条
                </div>
              </div>
              <SwapOutlined style={{ fontSize: 40, color: '#faad14', opacity: 0.6 }} />
            </div>
          </Card>
        </Col>
        <Col span={6}>
          <Card className="stat-card">
            <Button
              type="primary"
              size="large"
              icon={<ThunderboltOutlined />}
              loading={loading}
              onClick={handleGenerateSchedule}
              style={{ width: '100%', height: 60, fontSize: 16 }}
            >
              一键生成排班
            </Button>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={16}>
          <Card title="排班日历">
            <Calendar
              cellRender={dateCellRender}
              onSelect={onSelectDate}
              value={selectedDate}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card title={`${selectedDate.format('YYYY-MM-DD')} 排班详情`}>
            {selectedDaySchedules.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#999', padding: '40px 0' }}>
                当日暂无排班
              </div>
            ) : (
              <Space direction="vertical" style={{ width: '100%' }}>
                {selectedDaySchedules.map(s => (
                  <Card key={s.id} size="small">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 500 }}>{s.employee_name}</div>
                        <div style={{ fontSize: 12, color: '#666' }}>{s.role}</div>
                      </div>
                      <Space>
                        <Tag color={getShiftTypeColor(s.shift_type)}>{s.shift_type}</Tag>
                        <span style={{ fontSize: 12, color: '#999' }}>
                          {s.start_time} - {s.end_time}
                        </span>
                      </Space>
                    </div>
                    {s.facility_name && (
                      <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                        负责区域: {s.facility_name}
                      </div>
                    )}
                  </Card>
                ))}
              </Space>
            )}
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card title="员工列表">
            <Table
              columns={employeeColumns}
              dataSource={employees}
              rowKey="id"
              pagination={{ pageSize: 8 }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={24}>
          <Card 
            title="调班申请列表" 
            extra={<Tag color="orange">{pendingRequests} 条待处理</Tag>}
          >
            <Table
              columns={requestColumns}
              dataSource={shiftRequests}
              rowKey="id"
              pagination={{ pageSize: 5 }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

const mockEmployees: Employee[] = [
  { id: '1', name: '张伟', role: '操作员', skills: '过山车操作,设备点检,安全检查', max_hours_per_week: 48, current_hours: 32, status: 'active' },
  { id: '2', name: '李娜', role: '演员', skills: '舞蹈表演,角色扮演,互动主持', max_hours_per_week: 40, current_hours: 28, status: 'active' },
  { id: '3', name: '王强', role: '安保', skills: '巡逻执勤,人流疏导,应急处置,消防检查', max_hours_per_week: 48, current_hours: 36, status: 'active' },
  { id: '4', name: '刘洋', role: '维修工', skills: '机械维修,电气维修,液压系统', max_hours_per_week: 44, current_hours: 30, status: 'active' },
  { id: '5', name: '陈静', role: '客服', skills: '游客咨询,投诉处理,票务服务,广播播报', max_hours_per_week: 40, current_hours: 24, status: 'active' },
  { id: '6', name: '杨帆', role: '操作员', skills: '摩天轮操作,设备点检', max_hours_per_week: 48, current_hours: 28, status: 'active' },
  { id: '7', name: '赵敏', role: '演员', skills: '魔术表演,互动主持', max_hours_per_week: 40, current_hours: 20, status: 'active' },
  { id: '8', name: '周杰', role: '维修工', skills: 'PLC编程,电气维修', max_hours_per_week: 44, current_hours: 38, status: 'active' },
  { id: '9', name: '吴涛', role: '安保', skills: '巡逻执勤,应急处置', max_hours_per_week: 48, current_hours: 40, status: 'active' },
  { id: '10', name: '郑爽', role: '客服', skills: '游客咨询,广播播报', max_hours_per_week: 40, current_hours: 22, status: 'active' },
  { id: '11', name: '孙磊', role: '操作员', skills: '过山车操作,安全检查', max_hours_per_week: 48, current_hours: 0, status: 'on_leave' },
  { id: '12', name: '马丽', role: '演员', skills: '舞蹈表演,角色扮演', max_hours_per_week: 40, current_hours: 26, status: 'active' }
];

const generateMockSchedules = (): Schedule[] => {
  const schedules: Schedule[] = [];
  const shiftTypes = ['早班', '中班', '晚班', '休息'];
  const shiftTimes: Record<string, [string, string]> = {
    '早班': ['08:00', '16:00'],
    '中班': ['12:00', '20:00'],
    '晚班': ['16:00', '22:00'],
    '休息': ['--:--', '--:--']
  };
  const facilities = ['雷霆过山车', '梦幻摩天轮', '旋转木马', '太空坠落', '疯狂大摆锤'];

  for (let i = 0; i < 7; i++) {
    const date = dayjs().startOf('week').add(i, 'day');
    const dateStr = date.format('YYYY-MM-DD');
    
    mockEmployees.forEach((emp, idx) => {
      const shiftIdx = (idx + i) % 4;
      const shiftType = shiftTypes[shiftIdx];
      const [start, end] = shiftTimes[shiftType];
      
      if (shiftType !== '休息') {
        schedules.push({
          id: `sched-${dateStr}-${emp.id}`,
          employee_id: emp.id,
          employee_name: emp.name,
          role: emp.role,
          date: dateStr,
          shift_type: shiftType,
          start_time: start,
          end_time: end,
          facility_name: facilities[idx % facilities.length]
        });
      }
    });
  }
  
  return schedules;
};

const mockSchedules = generateMockSchedules();

const mockShiftRequests: ShiftChangeRequest[] = [
  { id: 'r1', employee_id: '1', employee_name: '张伟', request_date: '2026-06-08', requested_shift: '晚班', reason: '家中有急事，需要调整到晚上班', status: 'pending', created_at: '2026-06-06 10:30:00' },
  { id: 'r2', employee_id: '3', employee_name: '王强', request_date: '2026-06-07', requested_shift: '早班', reason: '需要参加培训课程', status: 'pending', created_at: '2026-06-06 09:15:00' },
  { id: 'r3', employee_id: '5', employee_name: '陈静', request_date: '2026-06-09', requested_shift: '休息', reason: '身体不适，需要请假一天', status: 'approved', created_at: '2026-06-05 16:00:00' },
  { id: 'r4', employee_id: '7', employee_name: '赵敏', request_date: '2026-06-10', requested_shift: '中班', reason: '需要和同事换班', status: 'rejected', created_at: '2026-06-04 14:20:00' },
  { id: 'r5', employee_id: '9', employee_name: '吴涛', request_date: '2026-06-07', requested_shift: '晚班', reason: '个人事务处理', status: 'pending', created_at: '2026-06-06 11:00:00' }
];

export default EmployeeScheduling;
