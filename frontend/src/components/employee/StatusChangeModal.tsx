import { useEffect, useState } from 'react';
import { App, Button, DatePicker, Modal } from 'antd';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { UserCheck, UserMinus } from 'lucide-react';
import { EmployeeAvatar } from '@/components/common';
import { getErrorMessage } from '@/services/http';
import type { Employee, EmployeeStatus } from '@/types/hr';
import styles from './employee.less';

interface StatusChangeModalProps {
  open: boolean;
  employee: Employee | null;
  onClose: () => void;
  onConfirm: (employee: Employee, status: EmployeeStatus, leaveDate?: string) => Promise<void>;
}

export default function StatusChangeModal({ open, employee, onClose, onConfirm }: StatusChangeModalProps) {
  const { message } = App.useApp();
  const [leaveDate, setLeaveDate] = useState<Dayjs | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isResign = employee?.status === '在职';

  useEffect(() => {
    if (!open || !employee) return;
    const hire = dayjs(employee.hireDate);
    const defaultDate = dayjs().isBefore(hire) ? hire : dayjs();
    setLeaveDate(defaultDate);
  }, [open, employee]);

  if (!employee) return null;

  const handleConfirm = async () => {
    if (isResign) {
      if (!leaveDate) {
        message.warning('请选择离职日期');
        return;
      }
      if (leaveDate.isBefore(dayjs(employee.hireDate), 'day')) {
        message.warning('离职日期不能早于入职日期');
        return;
      }
    }
    setSubmitting(true);
    try {
      const status: EmployeeStatus = isResign ? '离职' : '在职';
      await onConfirm(employee, status, isResign ? leaveDate?.format('YYYY-MM-DD') : undefined);
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={() => {
        if (!submitting) onClose();
      }}
      footer={null}
      width={460}
      maskClosable={!submitting}
      title={isResign ? '办理离职' : '办理复职'}
    >
      <div className={styles.statusModalBody}>
        <div className={styles.statusPerson}>
          <EmployeeAvatar name={employee.name} size={48} radius={14} />
          <div>
            <strong>{employee.name}</strong>
            <span>
              {employee.department} · {employee.position}
            </span>
          </div>
        </div>

        {isResign ? (
          <>
            <p className={styles.statusText}>
              确认要为 <strong>{employee.name}</strong> 办理离职吗？离职后档案将完整保留，可随时办理复职。
            </p>
            <label className={styles.dateField} htmlFor="leave-date-picker">
              <span>离职日期</span>
              <DatePicker
                id="leave-date-picker"
                style={{ width: '100%' }}
                value={leaveDate}
                onChange={(value) => setLeaveDate(value)}
                format="YYYY-MM-DD"
                allowClear={false}
                disabledDate={(current) => current.isBefore(dayjs(employee.hireDate), 'day')}
                placeholder="选择离职日期"
              />
            </label>
            <p className={styles.statusHint}>离职日期不能早于入职日期（{employee.hireDate}）。</p>
          </>
        ) : (
          <p className={styles.statusText}>
            确认为 <strong>{employee.name}</strong> 办理复职吗？复职后状态将恢复为「在职」，原离职日期将被清空。
          </p>
        )}

        <div className={styles.modalActions}>
          <Button onClick={onClose} disabled={submitting}>
            取消
          </Button>
          <Button
            type="primary"
            danger={isResign}
            loading={submitting}
            onClick={handleConfirm}
            icon={isResign ? <UserMinus size={15} /> : <UserCheck size={15} />}
            className={isResign ? undefined : styles.rejoinButton}
          >
            {isResign ? '确认离职' : '确认复职'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
