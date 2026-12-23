import { Button, Drawer, Popconfirm } from 'antd';
import {
  Briefcase,
  CalendarDays,
  Clock3,
  Hash,
  Mail,
  Pencil,
  Phone,
  RotateCcw,
  Trash2,
  UserMinus,
  UserRound,
} from 'lucide-react';
import { DeptBadge, EmployeeAvatar, StatusPill } from '@/components/common';
import { DEPT_COLORS } from '@/constants';
import type { Employee } from '@/types/hr';
import { formatDate, formatTenure, pickDeptColor } from '@/utils/format';
import styles from './employee.less';

interface EmployeeDetailDrawerProps {
  open: boolean;
  employee: Employee | null;
  onClose: () => void;
  onEdit: (employee: Employee) => void;
  onStatusChange: (employee: Employee) => void;
  onDelete: (employee: Employee) => Promise<void>;
  canEdit?: boolean;
  canStatusChange?: boolean;
  canDelete?: boolean;
}

export default function EmployeeDetailDrawer({
  open,
  employee,
  onClose,
  onEdit,
  onStatusChange,
  onDelete,
  canEdit = true,
  canStatusChange = true,
  canDelete = true,
}: EmployeeDetailDrawerProps) {
  if (!employee) return null;

  const isActive = employee.status === '在职';
  const tenureEnd = !isActive && employee.leaveDate ? employee.leaveDate : undefined;
  const hasActions = canEdit || canStatusChange || canDelete;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width="min(500px, 100vw)"
      title="员工档案"
    >
      <div className={styles.profileCard}>
        <div className={styles.profileTop}>
          <EmployeeAvatar name={employee.name} size={64} radius={20} />
          <div className={styles.profileMain}>
            <div className={styles.profileNameRow}>
              <h2>{employee.name}</h2>
              <StatusPill status={employee.status} />
            </div>
            <p>
              {employee.position} · {employee.department}
            </p>
            <span className={styles.employeeNo}>工号 EMP-{String(employee.id).padStart(4, '0')}</span>
          </div>
        </div>
        {hasActions && (
          <div className={styles.profileActions}>
            {canEdit && (
              <Button type="primary" icon={<Pencil size={14} />} onClick={() => onEdit(employee)}>
                编辑信息
              </Button>
            )}
            {canStatusChange && (
              <Button
                icon={isActive ? <UserMinus size={14} /> : <RotateCcw size={14} />}
                onClick={() => onStatusChange(employee)}
                danger={isActive}
              >
                {isActive ? '办理离职' : '办理复职'}
              </Button>
            )}
            {canDelete && (
              <Popconfirm
                title={`删除 ${employee.name} 的档案？`}
                description="删除后无法恢复，请谨慎操作。"
                okText="确认删除"
                cancelText="取消"
                okButtonProps={{ danger: true }}
                onConfirm={() => onDelete(employee)}
              >
                <Button danger type="text" icon={<Trash2 size={14} />} aria-label={`删除 ${employee.name} 的档案`}>
                  删除
                </Button>
              </Popconfirm>
            )}
          </div>
        )}
      </div>

      <section className={styles.detailSection}>
        <h3>基础信息</h3>
        <dl className={styles.infoGrid}>
          <div>
            <dt>
              <UserRound size={13} />
              姓名
            </dt>
            <dd>{employee.name}</dd>
          </div>
          <div>
            <dt>
              <Hash size={13} />
              员工编号
            </dt>
            <dd>EMP-{String(employee.id).padStart(4, '0')}</dd>
          </div>
          <div>
            <dt>
              <Mail size={13} />
              邮箱
            </dt>
            <dd className={styles.breakText}>{employee.email}</dd>
          </div>
          <div>
            <dt>
              <Phone size={13} />
              手机号
            </dt>
            <dd>{employee.phone || '未填写'}</dd>
          </div>
          <div>
            <dt>
              <CalendarDays size={13} />
              年龄
            </dt>
            <dd>{employee.age} 岁</dd>
          </div>
        </dl>
      </section>

      <section className={styles.detailSection}>
        <h3>任职信息</h3>
        <dl className={styles.infoGrid}>
          <div>
            <dt>
              <Briefcase size={13} />
              所属部门
            </dt>
            <dd>
              <DeptBadge name={employee.department} color={pickDeptColor(employee.department, DEPT_COLORS)} />
            </dd>
          </div>
          <div>
            <dt>
              <Briefcase size={13} />
              职位
            </dt>
            <dd>{employee.position}</dd>
          </div>
          <div>
            <dt>
              <CalendarDays size={13} />
              入职日期
            </dt>
            <dd>{formatDate(employee.hireDate)}</dd>
          </div>
          <div>
            <dt>
              <Clock3 size={13} />
              司龄
            </dt>
            <dd>{formatTenure(employee.hireDate, tenureEnd)}</dd>
          </div>
          {!isActive && employee.leaveDate && (
            <div>
              <dt>
                <CalendarDays size={13} />
                离职日期
              </dt>
              <dd>{formatDate(employee.leaveDate)}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className={styles.detailSection}>
        <h3>任职轨迹</h3>
        <ol className={styles.timeline}>
          <li>
            <span className={`${styles.timelineDot} ${styles.timelineDotBrand}`} />
            <div>
              <strong>入职登记</strong>
              <span>
                {formatDate(employee.hireDate)} · 加入 {employee.department}，担任 {employee.position}
              </span>
            </div>
          </li>
          {!isActive && (
            <li>
              <span className={`${styles.timelineDot} ${styles.timelineDotMuted}`} />
              <div>
                <strong>办理离职</strong>
                <span>
                  {employee.leaveDate ? formatDate(employee.leaveDate) : '离职日期未记录'} · 档案已留存，可随时办理复职
                </span>
              </div>
            </li>
          )}
        </ol>
      </section>
    </Drawer>
  );
}
