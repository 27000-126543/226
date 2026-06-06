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
import api from '@/api';

const { Option } = Select;

const EmployeeScheduling: React.FC = () => {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [shiftRequests, setShiftRequests] = useState<ShiftChangeRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Dayjs>(dayjs());

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setDataLoading(true);
    try {
      const startDate = dayjs().startOf('week').format('YYYY-MM-DD');
      const endDate = dayjs().endOf('week').format('YYYY-MM-DD');
      
      const [employeesData, schedulesData, requestsData] = await Promise.all([
        api.employees.getAll(),
        api.schedules.getByRange(startDate, endDate),
        api.shiftChanges.getAll()
      ]);
      
      setEmployees(employeesData);
      setSchedules(schedulesData);
      setShiftRequests(requestsData);
    } catch (e) {
      message.error('加载数据失败，请稍后重试');
    } finally {
      setDataLoading(false);
    }
  };

  const handleGenerateSchedule = async () => {
    setLoading(true);
    try {
      const startDate = dayjs().startOf('week').format('YYYY-MM-DD');
      const endDate = dayjs().endOf('week').format('YYYY-MM-DD');
      
      const result = await api.schedules.generate(startDate, endDate);
      await loadData();
      
      if (result?.generated) {
        message.success(`成功生成 ${result.generated} 条排班记录`);
      } else {
        message.success('成功生成本周排班记录');
      }
    } catch (e) {
      message.error('生成排班失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleApproveRequest = async (id: string, approved: boolean) => {
    try {
      await api.shiftChanges.approve(id, approved);
      await loadData();
      message.success(approved ? '已批准调班申请' : '已拒绝调班申请');
    } catch (e) {
      message.error('操作失败，请稍后重试');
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
          {skills && skills.split(',').map((skill, idx) => (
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
              loading={dataLoading}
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
              loading={dataLoading}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default EmployeeScheduling;
