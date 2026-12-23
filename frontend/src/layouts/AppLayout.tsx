import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'umi';
import { App as AntdApp, ConfigProvider, Drawer } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronRight,
  LayoutDashboard,
  Menu,
  Users,
} from 'lucide-react';
import { HrProvider, useHr } from '@/contexts/hr-context';
import { getTodayLabel } from '@/utils/format';
import styles from './AppLayout.less';

const theme = {
  token: {
    colorPrimary: '#1F5C47',
    colorInfo: '#1F5C47',
    colorSuccess: '#2E7D5B',
    colorWarning: '#C98A2C',
    colorError: '#C24B3A',
    colorText: '#1C2722',
    colorTextSecondary: '#68716B',
    colorTextTertiary: '#8E9690',
    colorBorder: '#E3DDCF',
    colorBorderSecondary: '#ECE7DC',
    colorBgContainer: '#FFFEFA',
    colorBgElevated: '#FFFEFA',
    borderRadius: 12,
    borderRadiusLG: 16,
    controlHeight: 40,
    fontFamily:
      "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif",
    boxShadowSecondary: '0 18px 48px -24px rgba(23, 36, 31, 0.35)',
  },
  components: {
    Button: {
      fontWeight: 600,
      primaryShadow: 'none',
      defaultShadow: 'none',
      borderRadius: 10,
      controlHeight: 40,
    },
    Input: {
      activeShadow: '0 0 0 3px rgba(31, 92, 71, 0.12)',
      hoverBorderColor: '#1F5C47',
      activeBorderColor: '#1F5C47',
      borderRadius: 10,
    },
    InputNumber: {
      activeShadow: '0 0 0 3px rgba(31, 92, 71, 0.12)',
      hoverBorderColor: '#1F5C47',
      activeBorderColor: '#1F5C47',
      borderRadius: 10,
    },
    Select: {
      activeBorderColor: '#1F5C47',
      hoverBorderColor: '#1F5C47',
      activeOutlineColor: 'rgba(31, 92, 71, 0.12)',
      borderRadius: 10,
    },
    DatePicker: {
      activeBorderColor: '#1F5C47',
      hoverBorderColor: '#1F5C47',
      activeShadow: '0 0 0 3px rgba(31, 92, 71, 0.12)',
      borderRadius: 10,
    },
    Modal: {
      borderRadiusLG: 20,
      titleFontSize: 20,
    },
    Drawer: {
      colorBgElevated: '#FFFEFA',
    },
    Pagination: {
      itemActiveBg: '#1F5C47',
      itemSize: 36,
      borderRadius: 10,
    },
    Message: {
      contentBg: '#FFFEFA',
    },
  },
};

const NAV_ITEMS = [
  { path: '/dashboard', label: '工作台', desc: '总览与动态', icon: LayoutDashboard },
  { path: '/employees', label: '员工管理', desc: '档案与异动', icon: Users },
  { path: '/departments', label: '部门管理', desc: '组织架构', icon: Building2 },
  { path: '/analytics', label: '数据洞察', desc: '结构分析', icon: BarChart3 },
];

function BrandMark() {
  return (
    <span className={styles.brandMark} aria-hidden="true">
      <svg viewBox="0 0 48 48" role="presentation">
        <rect width="48" height="48" rx="14" fill="#F5EFE2" />
        <path d="M24 36V20" stroke="#1F5C47" strokeWidth="3" strokeLinecap="round" />
        <path d="M24 25C24 17 18 12.5 10 12.5C10 20 15.5 25 24 25Z" fill="#1F5C47" />
        <path d="M24 21.5C24 14 30 9.5 38 9.5C38 16.5 32.5 21.5 24 21.5Z" fill="#E0784B" />
        <path d="M24 35C18 35 13 32 11 27" stroke="#E0784B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </svg>
    </span>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { overview, overviewLoading } = useHr();
  const activeRate = overview && overview.total > 0 ? Math.round((overview.active / overview.total) * 100) : 0;

  return (
    <div className={styles.sidebarInner}>
      <Link to="/dashboard" className={styles.brand} onClick={onNavigate}>
        <BrandMark />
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

function Shell() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const current = NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));
  const pageTitle = current?.label || '页面未找到';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.title = `${pageTitle} · 禾木人事`;
  }, [pageTitle]);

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
            <div className={styles.userChip}>
              <span className={styles.userAvatar} aria-hidden="true">
                HR
              </span>
              <span className={styles.userMeta}>
                <strong>人事管理员</strong>
                <small>People Ops</small>
              </span>
            </div>
          </div>
        </header>

        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default function AppLayout() {
  return (
    <ConfigProvider locale={zhCN} theme={theme}>
      <AntdApp>
        <HrProvider>
          <Shell />
        </HrProvider>
      </AntdApp>
    </ConfigProvider>
  );
}
