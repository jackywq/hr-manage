import { STATUS_COLOR } from '@/constants';
import type { EmployeeStatus } from '@/types/hr';
import { avatarChar, getAvatarTone } from '@/utils/format';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { Button } from 'antd';
import styles from './common.less';

export function StatusPill({ status }: { status: EmployeeStatus }) {
  const tone = STATUS_COLOR[status] || STATUS_COLOR['在职'];
  return (
    <span className={styles.statusPill} style={{ background: tone.bg, color: tone.fg }}>
      <i style={{ background: tone.dot }} aria-hidden="true" />
      {status}
    </span>
  );
}

export function EmployeeAvatar({
  name,
  size = 40,
  radius = 12,
}: {
  name: string;
  size?: number;
  radius?: number;
}) {
  const tone = getAvatarTone(name);
  return (
    <span
      className={styles.avatar}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: tone.bg,
        color: tone.fg,
        fontSize: Math.round(size * 0.42),
      }}
    >
      {avatarChar(name)}
    </span>
  );
}

export function DeptBadge({ name, color }: { name: string; color: string }) {
  return (
    <span className={styles.deptBadge}>
      <i style={{ background: color }} aria-hidden="true" />
      {name}
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className={styles.state}>
      <div className={styles.stateIcon}>{icon || <Inbox size={28} strokeWidth={1.6} />}</div>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && <div className={styles.stateAction}>{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = '数据加载遇到问题',
  message,
  onRetry,
  retryText = '重新加载',
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryText?: string;
}) {
  return (
    <div className={styles.errorState} role="alert">
      <span className={styles.errorIcon}>
        <AlertTriangle size={26} strokeWidth={1.8} />
      </span>
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry && (
        <Button onClick={onRetry} icon={<RefreshCw size={15} />}>
          {retryText}
        </Button>
      )}
    </div>
  );
}
