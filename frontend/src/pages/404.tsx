import { Button } from 'antd';
import { useNavigate } from 'umi';
import { Compass } from 'lucide-react';
import pageStyles from '@/styles/page.less';
import styles from './404.less';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className={`${pageStyles.card} ${styles.wrap}`}>
      <span className={styles.badge}>
        <Compass size={30} strokeWidth={1.6} />
      </span>
      <span className={styles.code}>404</span>
      <h1>没有找到这个页面</h1>
      <p>你访问的页面可能已被移动或不存在，可以返回工作台继续处理人事工作。</p>
      <div className={styles.actions}>
        <Button type="primary" onClick={() => navigate('/dashboard')}>
          返回工作台
        </Button>
        <Button onClick={() => navigate('/employees')}>查看员工名册</Button>
      </div>
    </div>
  );
}
