import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Select, Tag, Space, message, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { Facility } from '../types';

const { Option } = Select;

const FacilityManagement: React.FC = () => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    loadFacilities();
  }, []);

  const loadFacilities = async () => {
    setLoading(true);
    try {
      if (window.electronAPI) {
        const data = await window.electronAPI.getFacilities();
        setFacilities(data);
      } else {
        setFacilities(mockFacilities);
      }
    } catch (e) {
      setFacilities(mockFacilities);
    }
    setLoading(false);
  };

  const handleAdd = () => {
    setEditingId(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record: Facility) => {
    setEditingId(record.id);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id: string) => {
    try {
      if (window.electronAPI) {
        await window.electronAPI.deleteFacility(id);
      } else {
        setFacilities(prev => prev.filter(f => f.id !== id));
      }
      message.success('删除成功');
      loadFacilities();
    } catch (e) {
      message.error('删除失败');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingId) {
        if (window.electronAPI) {
          await window.electronAPI.updateFacility(editingId, values);
        } else {
          setFacilities(prev => prev.map(f => f.id === editingId ? { ...f, ...values } : f));
        }
        message.success('更新成功');
      } else {
        if (window.electronAPI) {
          await window.electronAPI.addFacility(values);
        } else {
          const newFacility: Facility = {
            id: String(Date.now()),
            ...values,
            x_position: 100,
            y_position: 100,
            total_runs: 0,
            total_runtime: 0
          };
          setFacilities(prev => [...prev, newFacility]);
        }
        message.success('添加成功');
      }
      setModalVisible(false);
      loadFacilities();
    } catch (e) {
      message.error('操作失败');
    }
  };

  const getStatusTag = (status: string) => {
    const colorMap: Record<string, string> = {
      '运行中': 'green',
      '维护中': 'orange',
      '暂停': 'red',
      '关闭': 'default'
    };
    return <Tag color={colorMap[status] || 'default'}>{status}</Tag>;
  };

  const columns = [
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '类型', dataIndex: 'type', key: 'type' },
    { title: '载客量', dataIndex: 'capacity', key: 'capacity' },
    { title: '运行时长(分钟)', dataIndex: 'duration', key: 'duration' },
    { title: '身高限制(cm)', dataIndex: 'height_limit', key: 'height_limit' },
    { title: '状态', dataIndex: 'status', key: 'status', render: (status: string) => getStatusTag(status) },
    { title: '区域', dataIndex: 'area', key: 'area' },
    {
      title: '操作',
      key: 'action',
      render: (_: any, record: Facility) => (
        <Space size="middle">
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(record)}>编辑</Button>
          <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-title">游乐设施信息管理</div>
      </div>

      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增设施</Button>
      </div>

      <Table
        columns={columns}
        dataSource={facilities}
        rowKey="id"
        loading={loading}
      />

      <Modal
        title={editingId ? '编辑设施' : '新增设施'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={600}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="设施名称" rules={[{ required: true, message: '请输入设施名称' }]}>
            <Input placeholder="请输入设施名称" />
          </Form.Item>
          <Form.Item name="type" label="设施类型" rules={[{ required: true, message: '请选择设施类型' }]}>
            <Select placeholder="请选择设施类型">
              <Option value="过山车">过山车</Option>
              <Option value="摩天轮">摩天轮</Option>
              <Option value="旋转木马">旋转木马</Option>
              <Option value="激流勇进">激流勇进</Option>
              <Option value="跳楼机">跳楼机</Option>
              <Option value="大摆锤">大摆锤</Option>
              <Option value="海盗船">海盗船</Option>
              <Option value="碰碰车">碰碰车</Option>
              <Option value="4D影院">4D影院</Option>
              <Option value="鬼屋">鬼屋</Option>
              <Option value="漂流">漂流</Option>
              <Option value="小飞象">小飞象</Option>
              <Option value="旋转杯">旋转杯</Option>
              <Option value="云霄飞车">云霄飞车</Option>
              <Option value="太空梭">太空梭</Option>
            </Select>
          </Form.Item>
          <Form.Item name="capacity" label="载客量" rules={[{ required: true, message: '请输入载客量' }]}>
            <InputNumber min={1} style={{ width: '100%' }} placeholder="请输入载客量" />
          </Form.Item>
          <Form.Item name="duration" label="运行时长(分钟)" rules={[{ required: true, message: '请输入运行时长' }]}>
            <InputNumber min={1} style={{ width: '100%' }} placeholder="请输入运行时长" />
          </Form.Item>
          <Form.Item name="height_limit" label="身高限制(cm)" rules={[{ required: true, message: '请输入身高限制' }]}>
            <InputNumber min={0} style={{ width: '100%' }} placeholder="0表示无限制" />
          </Form.Item>
          <Form.Item name="status" label="状态" rules={[{ required: true, message: '请选择状态' }]}>
            <Select placeholder="请选择状态">
              <Option value="运行中">运行中</Option>
              <Option value="维护中">维护中</Option>
              <Option value="暂停">暂停</Option>
              <Option value="关闭">关闭</Option>
            </Select>
          </Form.Item>
          <Form.Item name="area" label="所属区域" rules={[{ required: true, message: '请选择所属区域' }]}>
            <Select placeholder="请选择所属区域">
              <Option value="欢乐时光区">欢乐时光区</Option>
              <Option value="冒险世界">冒险世界</Option>
              <Option value="梦幻王国">梦幻王国</Option>
              <Option value="水上乐园">水上乐园</Option>
              <Option value="未来科技城">未来科技城</Option>
              <Option value="童话小镇">童话小镇</Option>
              <Option value="探险岛">探险岛</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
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

export default FacilityManagement;
