import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';
import { AuthProvider } from '@/contexts/auth-context';

dayjs.locale('zh-cn');

export function rootContainer(container: React.ReactNode) {
  return <AuthProvider>{container}</AuthProvider>;
}
