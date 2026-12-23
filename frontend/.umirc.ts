import { defineConfig } from 'umi';

export default defineConfig({
  npmClient: 'npm',
  title: '禾木人事 · HR 管理系统',
  // 关闭 MFSU：避免 Module Federation 缓存与多实例/中文路径导致的 container 报错
  mfsu: false,
  routes: [
    { path: '/login', component: '@/pages/login', title: '登录' },
    {
      path: '/',
      component: '@/layouts/AppLayout',
      routes: [
        { path: '/', redirect: '/dashboard' },
        { path: '/dashboard', component: '@/pages/dashboard', title: '工作台' },
        { path: '/employees', component: '@/pages/employees', title: '员工管理' },
        { path: '/departments', component: '@/pages/departments', title: '部门管理' },
        { path: '/analytics', component: '@/pages/analytics', title: '数据洞察' },
        { path: '*', component: '@/pages/404', title: '页面不存在' },
      ],
    },
  ],
  proxy: {
    '/api': {
      target: 'http://localhost:8099',
      changeOrigin: true,
    },
  },
});
