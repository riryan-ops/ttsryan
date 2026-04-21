/**
 * 应用入口模块
 * 配置路由和全局Tailwind主题
 */
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Events } from './pages/Events';
import { Merchants } from './pages/Merchants';
import { Products } from './pages/Products';
import { Reports } from './pages/Reports';
import { Settings } from './pages/Settings';
import { ApprovalBoard } from './pages/ApprovalBoard';
import { PublicRegistration } from './pages/PublicRegistration';
import { EventDetail } from './pages/EventDetail';
import { LanguageProvider } from './hooks/useLanguage.tsx';
import './global.css';

declare global {
  interface Window {
    tailwind: {
      config: Record<string, unknown>;
    };
  }
}

if (typeof window !== 'undefined') {
  window.tailwind = window.tailwind || { config: {} };
  window.tailwind.config = {
    ...window.tailwind.config,
    theme: {
      extend: {
        colors: {
          primary: {
            DEFAULT: '#3370FF',
            foreground: '#ffffff',
            glow: '#5B8AFF',
          },
          secondary: {
            DEFAULT: '#8B5CF6',
            foreground: '#ffffff',
          },
          success: {
            DEFAULT: '#34D399',
            foreground: '#ffffff',
          },
          warning: {
            DEFAULT: '#F59E0B',
            foreground: '#ffffff',
          },
          error: {
            DEFAULT: '#EF4444',
            foreground: '#ffffff',
          },
          background: {
            DEFAULT: '#ffffff',
            secondary: '#F3F4F6',
            tertiary: '#F9FAFB',
          },
          foreground: {
            DEFAULT: '#1F2937',
            secondary: '#6B7280',
            muted: '#9CA3AF',
          },
          border: {
            DEFAULT: '#E5E7EB',
            secondary: '#D1D5DB',
          },
        },
        borderRadius: {
          sm: '6px',
          md: '10px',
          lg: '16px',
          xl: '24px',
        },
      },
    },
  };
}

export default function App() {
  return (
    <LanguageProvider>
      <HashRouter>
        <Routes>
          {/* 公开报名页面 - 无需登录 */}
          <Route path="/register" element={<PublicRegistration />} />
          <Route path="/register/:eventId" element={<PublicRegistration />} />
          
          {/* 管理后台 - 需要Layout */}
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="events" element={<Events />} />
            <Route path="events/:eventId" element={<EventDetail />} />
            <Route path="merchants" element={<Merchants />} />
            <Route path="products" element={<Products />} />
            <Route path="approval" element={<ApprovalBoard />} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<Settings />} />
          </Route>
        </Routes>
      </HashRouter>
    </LanguageProvider>
  );
}