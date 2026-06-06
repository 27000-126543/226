import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Select, Tag, Space, message, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import api from '@/api';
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
      const data = await api.facilities.getAll();
      setFacilities(Array.isArray(data) ? data : []);
    } catch (e) {
      message.error('加载设施列表失败，请稍后重试');
      console.error('Failed to load facilities:', e);
    } finally {
      setLoading(false);
    }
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
      await api.facilities.delete(id);
      message.success('删除成功');
      loadFacilities();
    } catch (e) {
      message.error('删除失败，请稍后重试');
      console.error('Failed to delete facility:', e);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      if (editingId) {
        await api.facilities.update(editingId, values);
        message.success('更新成功');
      } else {
        await api.facilities.create(values);
        message.success('添加成功');
      }
      setModalVisible(false);
      loadFacilities();
    } catch (e) {
      message.error('操作失败，请稍后重试');
      console.error('Failed to submit facility:', e);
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

export default FacilityManagement;
