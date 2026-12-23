import { useEffect, useState } from 'react';
import { history, Link, Navigate, NavLink, Outlet, useLocation } from 'umi';
import { App as AntdApp, ConfigProvider, Drawer, Dropdown } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
} from 'lucide-react';
import BrandMark from '@/components/common/BrandMark';
import { useAuth } from '@/contexts/auth-context';
import { HrProvider, useHr } from '@/contexts/hr-context';
import { theme } from '@/theme';
import type { CurrentUser } from '@/types/auth';
import { getTodayLabel } from '@/utils/format';
import styles from './AppLayout.less';

const NAV_ITEMS = [
  { path: '/dashboard', label: '工作台', desc: '总览与动态', icon: LayoutDashboard },
  { path: '/employees', label: '员工管理', desc: '档案与异动', icon: Users },
  { path: '/departments', label: '部门管理', desc: '组织架构', icon: Building2 },
  { path: '/analytics', label: '数据洞察', desc: '结构分析', icon: BarChart3 },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { overview, overviewLoading } = useHr();
  const activeRate = overview && overview.total > 0 ? Math.round((overview.active / overview.total) * 100) : 0;

  return (
    <div className={styles.sidebarInner}>
      <Link to="/dashboard" className={styles.brand} onClick={onNavigate}>
        <BrandMark className={styles.brandMark} />
        <span className={styles.brandText}>
          <span className={styles.brandName}>禾木人事</span>
          <span className={styles.brandSub}>HEMU PEOPLE OPS</span>
        </span>
      </Link>

      <div className={styles.navLabel}>工作空间</div>
      <nav className={styles.nav} aria-label="主导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onNavigate}
              className={({ isActive }) => `${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
            >
              <span className={styles.navIcon}>
                <Icon size={18} strokeWidth={1.9} />
              </span>
              <span className={styles.navText}>
                <span className={styles.navName}>{item.label}</span>
                <span className={styles.navDesc}>{item.desc}</span>
              </span>
              <ChevronRight size={15} className={styles.navArrow} />
            </NavLink>
          );
        })}
      </nav>

      <div className={styles.sidebarSpacer} />

      <div className={styles.pulseCard}>
        <div className={styles.pulseTop}>
          <span>人员脉搏</span>
          <Activity size={15} />
        </div>
        {overview ? (
          <>
            <div className={styles.pulseNumbers}>
              <span>
                <strong>{overview.active}</strong> 在职
              </span>
              <i />
              <span>
                <strong>{overview.resigned}</strong> 离职
              </span>
            </div>
            <div
              className={styles.pulseBar}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={activeRate}
              aria-label="在职率"
            >
              <span style={{ width: `${activeRate}%` }} />
            </div>
            <div className={styles.pulseHint}>在职率 {activeRate}% · 共 {overview.total} 人</div>
          </>
        ) : (
          <div className={styles.pulseHint}>{overviewLoading ? '数据同步中…' : '暂未连接后端服务'}</div>
        )}
      </div>

      <div className={styles.sidebarFoot}>
        <span className={styles.footDot} />
        Spring Boot API · 8099
      </div>
    </div>
  );
}

function UserPanel({ user }: { user: CurrentUser }) {
  return (
    <div className={styles.userPanel}>
      <div className={styles.userPanelHead}>
        <span className={styles.userPanelAvatar} aria-hidden="true">
          {user.avatar}
        </span>
        <span className={styles.userPanelIdentity}>
          <strong>{user.name}</strong>
          <span>
            {user.roleName} · {user.position}
          </span>
        </span>
      </div>
      <dl className={styles.userPanelMeta}>
        <div>
          <dt>账号</dt>
          <dd>{user.username}</dd>
        </div>
        <div>
          <dt>部门</dt>
          <dd>{user.department}</dd>
        </div>
        <div>
          <dt>邮箱</dt>
          <dd>{user.email}</dd>
        </div>
      </dl>
      <p className={styles.userPanelDesc}>{user.roleDesc}</p>
    </div>
  );
}

function UserMenu({
  user,
  loggingOut,
  onLogout,
}: {
  user: CurrentUser;
  loggingOut: boolean;
  onLogout: () => void;
}) {
  return (
    <Dropdown
      trigger={['click']}
      placement="bottomRight"
      menu={{
        items: [
          {
            key: 'profile',
            disabled: true,
            label: <UserPanel user={user} />,
            style: { height: 'auto', padding: '10px 12px', lineHeight: 1.45, cursor: 'default', opacity: 1 },
          },
          { type: 'divider', style: { margin: '4px 0' } },
          {
            key: 'logout',
            icon: <LogOut size={15} />,
            label: loggingOut ? '正在退出…' : '退出登录',
            danger: true,
          },
        ],
        onClick: ({ key }) => {
          if (key === 'logout') onLogout();
        },
      }}
    >
      <button
        type="button"
        className={styles.userChip}
        aria-label={`当前账号 ${user.name}（${user.roleName}），打开账号菜单`}
      >
        <span className={styles.userAvatar} aria-hidden="true">
          {user.avatar}
        </span>
        <span className={styles.userMeta}>
          <strong>{user.name}</strong>
          <small>{user.roleEn}</small>
        </span>
        <ChevronDown size={14} className={styles.userCaret} aria-hidden="true" />
      </button>
    </Dropdown>
  );
}

function Shell() {
  const location = useLocation();
  const { user, loggingOut, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));
  const pageTitle = current?.label || '页面未找到';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.title = `${pageTitle} · 禾木人事`;
  }, [pageTitle]);

  const handleLogout = async () => {
    if (loggingOut) return;
    await logout();
    history.replace('/login');
  };

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar} aria-label="侧边栏">
        <SidebarContent />
      </aside>

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        placement="left"
        width={286}
        closable={false}
        styles={{ body: { padding: 0, background: '#16362d' }, header: { display: 'none' } }}
        rootClassName={styles.mobileDrawer}
      >
        <SidebarContent onNavigate={() => setMobileOpen(false)} />
      </Drawer>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.menuButton}
              onClick={() => setMobileOpen(true)}
              aria-label="打开导航菜单"
            >
              <Menu size={20} />
            </button>
            <div className={styles.crumb} aria-label="当前位置">
              <span className={styles.crumbRoot}>禾木人事</span>
              <ChevronRight size={14} aria-hidden="true" />
              <span className={styles.crumbCurrent}>{pageTitle}</span>
            </div>
          </div>
          <div className={styles.topbarRight}>
            <div className={styles.dateChip}>
              <CalendarDays size={15} aria-hidden="true" />
              <span>{getTodayLabel()}</span>
            </div>
            {user && <UserMenu user={user} loggingOut={loggingOut} onLogout={handleLogout} />}
          </div>
        </header>

        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function AuthGuard() {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) {
    return (
      <div className={styles.bootScreen} role="status" aria-live="polite">
        <span className={styles.bootSpinner} aria-hidden="true" />
        <p>正在验证登录状态…</p>
      </div>
    );
  }

  if (!user) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  return (
    <HrProvider>
      <Shell />
    </HrProvider>
  );
}

export default function AppLayout() {
  return (
    <ConfigProvider locale={zhCN} theme={theme}>
      <AntdApp>
        <AuthGuard />
      </AntdApp>
    </ConfigProvider>
  );
}
