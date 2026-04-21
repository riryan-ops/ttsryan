/**
 * Layout组件 - 应用主布局
 * 包含侧边导航栏和主内容区域，采用响应式设计
 */
import { NavLink, Outlet } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Calendar, 
  Store, 
  Package,
  FileText, 
  Settings, 
  Bell, 
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Globe
} from 'lucide-react';
import { useState } from 'react';
import { useLanguage } from '../hooks/useLanguage.tsx';

export function Layout() {
  const { t, lang, setLang } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [notifications] = useState(0);

  const menuItems = [
    { path: '/dashboard', icon: LayoutDashboard, label: t('nav.dashboard') },
    { path: '/events', icon: Calendar, label: t('nav.events') },
    { path: '/merchants', icon: Store, label: t('nav.merchants') },
    { path: '/products', icon: Package, label: t('nav.products') },
    { path: '/approval', icon: FileText, label: t('nav.approval') },
    { path: '/settings', icon: Settings, label: t('nav.settings') },
  ];

  return (
    <div className="flex h-screen bg-[hsl(var(--background-secondary))]">
      {/* Sidebar */}
      <aside 
        className={`bg-white border-r border-[hsl(var(--border))] flex flex-col transition-all duration-300 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center px-4 border-b border-[hsl(var(--border))]">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[hsl(217,91%,60%)] to-[hsl(263,70%,50%)] flex items-center justify-center shadow-lg shadow-blue-500/30">
            <Package className="w-5 h-5 text-white" />
          </div>
          {!collapsed && (
            <div className="ml-3">
              <h1 className="font-bold text-[hsl(var(--foreground))] text-lg">EU8</h1>
              <p className="text-xs text-[hsl(var(--foreground-muted))]">Merchant System</p>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 px-2 space-y-1">
          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group ${
                  isActive
                    ? 'bg-gradient-to-r from-[hsl(217,91%,60%)]/10 to-[hsl(263,70%,50%)]/5 text-[hsl(217,91%,60%)]'
                    : 'text-[hsl(var(--foreground-secondary))] hover:bg-[hsl(var(--background-tertiary))] hover:text-[hsl(var(--foreground))]'
                }`
              }
            >
              <item.icon className={`w-5 h-5 flex-shrink-0 ${
                collapsed ? '' : 'mr-3'
              }`} />
              {!collapsed && <span>{item.label}</span>}
              {collapsed && (
                <div className="absolute left-16 bg-[hsl(var(--foreground))] text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                  {item.label}
                </div>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Collapse Button */}
        <div className="p-2 border-t border-[hsl(var(--border))]">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center p-2 rounded-lg text-[hsl(var(--foreground-muted))] hover:bg-[hsl(var(--background-tertiary))] hover:text-[hsl(var(--foreground))] transition-colors"
          >
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-16 bg-white/80 backdrop-blur-md border-b border-[hsl(var(--border))] flex items-center justify-between px-6 sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-[hsl(var(--foreground))]">
              {menuItems.find(item => location.pathname.includes(item.path))?.label || t('nav.dashboard')}
            </h2>
          </div>
          
          <div className="flex items-center gap-3">
            {/* Language Switcher */}
            <div className="relative">
              <button 
                onClick={() => setShowLangMenu(!showLangMenu)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-[hsl(var(--foreground-secondary))] hover:bg-[hsl(var(--background-tertiary))] transition-colors"
              >
                <Globe className="w-4 h-4" />
                <span className="text-sm font-medium">{lang === 'zh' ? '中文' : 'EN'}</span>
              </button>
              
              {showLangMenu && (
                <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg border border-[hsl(var(--border))] py-1 z-50 min-w-[120px]">
                  <button
                    onClick={() => { setLang('zh'); setShowLangMenu(false); }}
                    className={`w-full px-4 py-2 text-left text-sm hover:bg-[hsl(var(--background-secondary))] ${lang === 'zh' ? 'text-[hsl(217,91%,60%)] font-medium' : 'text-[hsl(var(--foreground))]'}`}
                  >
                    中文 (Chinese)
                  </button>
                  <button
                    onClick={() => { setLang('en'); setShowLangMenu(false); }}
                    className={`w-full px-4 py-2 text-left text-sm hover:bg-[hsl(var(--background-secondary))] ${lang === 'en' ? 'text-[hsl(217,91%,60%)] font-medium' : 'text-[hsl(var(--foreground))]'}`}
                  >
                    English
                  </button>
                </div>
              )}
            </div>

            <button className="relative p-2 rounded-lg text-[hsl(var(--foreground-secondary))] hover:bg-[hsl(var(--background-tertiary))] transition-colors">
              <Bell className="w-5 h-5" />
              {notifications > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-[hsl(var(--error))] text-white text-xs rounded-full flex items-center justify-center">
                  {notifications}
                </span>
              )}
            </button>
            
            <div className="flex items-center gap-3 pl-3 border-l border-[hsl(var(--border))]">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[hsl(217,91%,60%)] to-[hsl(263,70%,50%)] flex items-center justify-center text-white font-medium text-sm">
                AM
              </div>
              <div className="hidden sm:block">
                <p className="text-sm font-medium text-[hsl(var(--foreground))]">Account Manager</p>
                <p className="text-xs text-[hsl(var(--foreground-muted))]">am@eu8.com</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}