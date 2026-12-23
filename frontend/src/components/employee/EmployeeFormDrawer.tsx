import { useEffect, useState } from 'react';
import { App, Button, DatePicker, Drawer, Form, Input, InputNumber, Select } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { Briefcase, Mail, Phone, UserRound } from 'lucide-react';
import { getErrorMessage } from '@/services/http';
import type { Employee, EmployeePayload } from '@/types/hr';
import styles from './employee.less';

interface FormValues {
  name: string;
  department: string;
  position: string;
  age: number;
  email: string;
  phone?: string;
  hireDate: Dayjs;
}

interface EmployeeFormDrawerProps {
  open: boolean;
  employee: Employee | null;
  departments: string[];
  onClose: () => void;
  onSubmit: (payload: EmployeePayload) => Promise<void>;
}

export default function EmployeeFormDrawer({
  open,
  employee,
  departments,
  onClose,
  onSubmit,
}: EmployeeFormDrawerProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const [submitting, setSubmitting] = useState(false);
  const isEdit = Boolean(employee);

  useEffect(() => {
    if (!open) return;
    if (employee) {
      form.setFieldsValue({
        name: employee.name,
        department: employee.department,
        position: employee.position,
        age: employee.age,
        email: employee.email,
        phone: employee.phone || '',
        hireDate: dayjs(employee.hireDate),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        hireDate: dayjs(),
        department: departments.length === 1 ? departments[0] : undefined,
      });
    }
  }, [open, employee, departments, form]);

  const handleFinish = async (values: FormValues) => {
    const payload: EmployeePayload = {
      name: values.name.trim(),
      department: values.department,
      position: values.position.trim(),
      age: values.age,
      email: values.email.trim(),
      phone: (values.phone || '').trim(),
      hireDate: values.hireDate.format('YYYY-MM-DD'),
      status: employee?.status || '在职',
      leaveDate: employee?.leaveDate || '',
    };

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      open={open}
      onClose={() => {
        if (!submitting) onClose();
      }}
      width="min(560px, 100vw)"
      maskClosable={!submitting}
      closable={!submitting}
      afterOpenChange={(visible) => {
        if (!visible) form.resetFields();
      }}
      title={
        <div className={styles.drawerTitle}>
          <span>{isEdit ? '编辑员工档案' : '入职登记'}</span>
          <small>{isEdit ? '更新基础信息与任职信息，保存后即时生效' : '为新伙伴建立完整的人事档案'}</small>
        </div>
      }
      footer={
        <div className={styles.drawerFooter}>
          <Button onClick={onClose} disabled={submitting}>
            取消
          </Button>
          <Button type="primary" loading={submitting} onClick={() => form.submit()}>
            {isEdit ? '保存修改' : '确认入职'}
          </Button>
        </div>
      }
    >
      {isEdit && employee?.status === '离职' && (
        <div className={styles.notice}>
          该员工当前为「离职」状态。编辑档案不会改变在职状态；如需恢复在职，请使用「办理复职」。
        </div>
      )}

      <Form<FormValues> form={form} layout="vertical" requiredMark onFinish={handleFinish} autoComplete="off">
        <div className={styles.formSection}>
          <div className={styles.formSectionHead}>
            <span className={styles.formSectionIcon}>
              <UserRound size={16} />
            </span>
            <div>
              <strong>基本信息</strong>
              <small>用于识别与联系员工本人</small>
            </div>
          </div>

          <Form.Item
            label="姓名"
            name="name"
            rules={[
              { required: true, whitespace: true, message: '请输入员工姓名' },
              { max: 30, message: '姓名不能超过 30 个字符' },
            ]}
          >
            <Input placeholder="请输入姓名，如 张伟" maxLength={30} prefix={<UserRound size={15} />} />
          </Form.Item>

          <div className={styles.formRow}>
            <Form.Item
              label="邮箱"
              name="email"
              rules={[
                { required: true, whitespace: true, message: '请输入邮箱' },
                { pattern: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, message: '邮箱格式不正确，如 name@example.com' },
              ]}
            >
              <Input placeholder="name@example.com" prefix={<Mail size={15} />} />
            </Form.Item>
            <Form.Item
              label="手机号（选填）"
              name="phone"
              rules={[{ pattern: /^[0-9+\-\s]{6,20}$/, message: '手机号格式不正确' }]}
            >
              <Input placeholder="6–20 位数字" prefix={<Phone size={15} />} />
            </Form.Item>
          </div>

          <Form.Item
            label="年龄"
            name="age"
            rules={[
              { required: true, message: '请输入年龄' },
              {
                validator: async (_, value) => {
                  if (value === undefined || value === null) return;
                  if (value < 16 || value > 80) {
                    throw new Error('年龄需在 16 ~ 80 岁之间');
                  }
                },
              },
            ]}
          >
            <InputNumber
              placeholder="请输入年龄（16–80）"
              min={16}
              max={80}
              precision={0}
              style={{ width: '100%' }}
              controls={false}
            />
          </Form.Item>
        </div>

        <div className={styles.formSection}>
          <div className={styles.formSectionHead}>
            <span className={`${styles.formSectionIcon} ${styles.formSectionIconAccent}`}>
              <Briefcase size={16} />
            </span>
            <div>
              <strong>任职信息</strong>
              <small>决定所属团队与入职时间</small>
            </div>
          </div>

          <div className={styles.formRow}>
            <Form.Item
              label="所属部门"
              name="department"
              rules={[{ required: true, message: '请选择所属部门' }]}
            >
              <Select
                placeholder="选择部门"
                showSearch
                optionFilterProp="label"
                options={departments.map((name) => ({ label: name, value: name }))}
                notFoundContent="暂无部门，请先到「部门管理」新增"
              />
            </Form.Item>
            <Form.Item
              label="职位"
              name="position"
              rules={[
                { required: true, whitespace: true, message: '请输入职位名称' },
                { max: 30, message: '职位不能超过 30 个字符' },
              ]}
            >
              <Input placeholder="如 前端工程师" maxLength={30} />
            </Form.Item>
          </div>

          <Form.Item
            label="入职日期"
            name="hireDate"
            rules={[{ required: true, message: '请选择入职日期' }]}
          >
            <DatePicker
              style={{ width: '100%' }}
              format="YYYY-MM-DD"
              placeholder="选择入职日期"
              allowClear={false}
            />
          </Form.Item>
        </div>
      </Form>
    </Drawer>
  );
}
