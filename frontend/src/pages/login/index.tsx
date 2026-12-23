import { useEffect, useState } from 'react';
import { history, Navigate, useLocation } from 'umi';
import { App as AntdApp, Button, ConfigProvider, Input } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import BrandMark from '@/components/common/BrandMark';
import { DEMO_ACCOUNTS } from '@/constants';
import { useAuth } from '@/contexts/auth-context';
import { getErrorMessage } from '@/services/http';
import { theme } from '@/theme';
import styles from './index.less';

/** 只接受站内相对路径作为登录后的跳转目标，避免开放重定向 */
function resolveRedirect(search: string): string {
  const target = new URLSearchParams(search).get('redirect') || '';
  if (target.startsWith('/') && !target.startsWith('//') && !target.startsWith('/login')) {
    return target;
  }
  return '/dashboard';
}

function LoginContent() {
  const location = useLocation();
  const { user, initializing, login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = resolveRedirect(location.search);

  useEffect(() => {
    document.title = '登录 · 禾木人事';
  }, []);

  if (initializing) {
    return (
      <div className={styles.page}>
        <div className={styles.bootCard} role="status" aria-live="polite">
          <span className={styles.bootSpinner} aria-hidden="true" />
          正在恢复登录状态…
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const account = username.trim();
    if (!account) {
      setError('请输入账号');
      return;
    }
    if (!password) {
      setError('请输入密码');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login({ username: account, password });
      history.replace(redirectTo);
    } catch (err) {
      setError(getErrorMessage(err));
      setSubmitting(false);
    }
  };

  const fillDemo = (demoUsername: string, demoPassword: string) => {
    setUsername(demoUsername);
    setPassword(demoPassword);
    setError(null);
  };

  return (
    <div className={styles.page}>
      <div className={styles.glowAccent} aria-hidden="true" />
      <div className={styles.glowBrand} aria-hidden="true" />
      <div className={styles.layout}>
        <section className={styles.brandPanel} aria-label="平台介绍">
          <div className={styles.brandHead}>
            <BrandMark className={styles.brandMark} />
            <span className={styles.brandText}>
              <span className={styles.brandName}>禾木人事</span>
              <span className={styles.brandSub}>HEMU PEOPLE OPS</span>
            </span>
          </div>

          <div className={styles.brandBody}>
            <span className={styles.eyebrow}>HR MANAGEMENT SUITE</span>
            <h1>
              让每一次人事决策
              <br />
              都有据可依
            </h1>
            <p>从入职登记到离职留存，从组织架构到人力洞察，一个工作台管理团队全生命周期。</p>
            <ul className={styles.featureList}>
              <li>
                <Users size={16} aria-hidden="true" />
                <span>
                  <strong>员工档案</strong>
                  入职、调岗、离复职全程留痕，档案可追溯
                </span>
              </li>
              <li>
                <Building2 size={16} aria-hidden="true" />
                <span>
                  <strong>组织架构</strong>
                  部门编制、人员分布与平均司龄一屏掌握
                </span>
              </li>
              <li>
                <ShieldCheck size={16} aria-hidden="true" />
                <span>
                  <strong>角色权限</strong>
                  人事管理员、部门经理、普通员工分级协作
                </span>
              </li>
            </ul>
          </div>

          <div className={styles.brandFoot}>
            <span className={styles.brandFootDot} aria-hidden="true" />
            Spring Boot API · 8099 &nbsp;|&nbsp; Umi · 8000
          </div>
        </section>

        <section className={styles.formPanel} aria-labelledby="login-title">
          <div className={styles.formCard}>
            <header className={styles.formHead}>
              <span className={styles.eyebrow}>SIGN IN</span>
              <h2 id="login-title">登录工作台</h2>
              <p>使用分配给你的账号与密码进入禾木人事</p>
            </header>

            <form onSubmit={handleSubmit} noValidate>
              <div className={styles.field}>
                <label htmlFor="login-username">账号</label>
                <Input
                  id="login-username"
                  size="large"
                  value={username}
                  onChange={(event) => {
                    setUsername(event.target.value);
                    setError(null);
                  }}
                  placeholder="请输入账号，如 hr_admin"
                  prefix={<UserRound size={16} aria-hidden="true" />}
                  autoComplete="username"
                  autoFocus
                  aria-invalid={Boolean(error)}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="login-password">密码</label>
                <Input
                  id="login-password"
                  size="large"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError(null);
                  }}
                  placeholder="请输入密码"
                  prefix={<LockKeyhole size={16} aria-hidden="true" />}
                  suffix={
                    <button
                      type="button"
                      className={styles.pwdToggle}
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? '隐藏密码' : '显示密码'}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  }
                  autoComplete="current-password"
                  aria-invalid={Boolean(error)}
                />
              </div>

              {error && (
                <div className={styles.errorBox} role="alert">
                  {error}
                </div>
              )}

              <Button
                type="primary"
                htmlType="submit"
                size="large"
                block
                loading={submitting}
                className={styles.submitButton}
              >
                {submitting ? '正在登录…' : '登录工作台'}
                {!submitting && <ArrowRight size={16} />}
              </Button>
            </form>

            <div className={styles.demoBlock}>
              <div className={styles.demoHead}>
                <span>演示账号</span>
                <small>点击卡片自动填充账号与密码</small>
              </div>
              <div className={styles.demoList}>
                {DEMO_ACCOUNTS.map((account) => {
                  const active = username.trim().toLowerCase() === account.username;
                  return (
                    <button
                      key={account.username}
                      type="button"
                      className={`${styles.demoCard} ${active ? styles.demoCardActive : ''}`}
                      onClick={() => fillDemo(account.username, account.password)}
                      aria-pressed={active}
                    >
                      <span className={styles.demoAvatar} aria-hidden="true">
                        {account.avatar}
                      </span>
                      <span className={styles.demoInfo}>
                        <span className={styles.demoTitle}>
                          {account.name}
                          <em>{account.en}</em>
                        </span>
                        <span className={styles.demoDesc}>{account.desc}</span>
                      </span>
                      <span className={styles.demoCred}>
                        {account.username} / {account.password}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <ConfigProvider locale={zhCN} theme={theme}>
      <AntdApp>
        <LoginContent />
      </AntdApp>
    </ConfigProvider>
  );
}
