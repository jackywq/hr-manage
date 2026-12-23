import type { ThemeConfig } from 'antd';

export const theme: ThemeConfig = {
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
