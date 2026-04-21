/**
 * Dashboard页面 - 数据可视化看板
 * 展示整体数据统计和审批情况
 */
import { useState } from 'react';
import { 
  BarChart3, 
  Users, 
  Store, 
  ClipboardCheck, 
  TrendingUp, 
  Calendar,
  ArrowRight,
  Clock,
  CheckCircle,
  XCircle,
  MapPin
} from 'lucide-react';
import { useEvents, useMerchants, useRegistrations, useApprovalStats } from '../hooks/useLocalData';
import { useLanguage } from '../hooks/useLanguage.tsx';
import type { Region } from '../types';

export function Dashboard() {
  const { t, lang } = useLanguage();
  const { data: events } = useEvents();
  const { data: merchants } = useMerchants();
  const { data: registrations } = useRegistrations();
  const stats = useApprovalStats();

  const REGION_NAMES: Record<Region, string> = {
    PL: lang === 'zh' ? '波兰 (Poland)' : 'Poland',
    NL: lang === 'zh' ? '荷兰 (Netherlands)' : 'Netherlands',
    BE: lang === 'zh' ? '比利时 (Belgium)' : 'Belgium',
    CZ: lang === 'zh' ? '捷克共和国 (Czech Republic)' : 'Czech Republic',
    AT: lang === 'zh' ? '奥地利 (Austria)' : 'Austria',
    GR: lang === 'zh' ? '希腊 (Greece)' : 'Greece',
    PT: lang === 'zh' ? '葡萄牙 (Portugal)' : 'Portugal',
    HU: lang === 'zh' ? '匈牙利 (Hungary)' : 'Hungary',
  };

const REGION_COLORS: Record<Region, string> = {
  PL: 'bg-red-500',
  NL: 'bg-orange-500',
  BE: 'bg-yellow-500',
  CZ: 'bg-green-500',
  AT: 'bg-teal-500',
  GR: 'bg-blue-500',
  PT: 'bg-indigo-500',
  HU: 'bg-purple-500',
};

// Empty line removed

  // 计算数据
  const totalEvents = events.length;
  const upcomingEvents = events.filter(e => e.status === 'upcoming').length;
  const activeEvents = events.filter(e => e.status === 'active').length;
  
  const pendingCount = registrations.filter(r => r.status === 'pending').length;
  const approvedCount = registrations.filter(r => r.status === 'approved').length;
  const rejectedCount = registrations.filter(r => r.status === 'rejected').length;

  // 获取最近的报名
  const recentRegistrations = [...registrations]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5);

  // 获取即将开始的活动
  const upcomingEventList = events
    .filter(e => e.status === 'upcoming')
    .sort((a, b) => a.startDate - b.startDate)
    .slice(0, 3);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">{t('dashboard.title')}</h1>
        <p className="text-[hsl(var(--foreground-muted))] mt-1">{t('dashboard.subtitle')}</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('dashboard.totalRegistrations')}</p>
            <ClipboardCheck className="w-5 h-5 text-[hsl(217,91%,60%)]" />
          </div>
          <p className="text-3xl font-bold text-[hsl(var(--foreground))]">{stats.total}</p>
          <div className="flex gap-2 mt-2 text-xs">
            <span className="text-amber-500">{t('app.pending')} {stats.pending}</span>
            <span className="text-green-500">{t('app.approved')} {stats.approved}</span>
            <span className="text-red-500">{t('app.rejected')} {stats.rejected}</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('dashboard.totalMerchants')}</p>
            <Store className="w-5 h-5 text-[hsl(265,89%,65%)]" />
          </div>
          <p className="text-3xl font-bold text-[hsl(var(--foreground))]">{merchants.length}</p>
          <p className="text-xs text-[hsl(var(--foreground-muted))] mt-2">
            {t('dashboard.avgRegistrations', { count: merchants.length > 0 ? (stats.total / merchants.length).toFixed(1) : 0 })}
          </p>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('dashboard.totalEvents')}</p>
            <Calendar className="w-5 h-5 text-[hsl(45,93%,47%)]" />
          </div>
          <p className="text-3xl font-bold text-[hsl(var(--foreground))]">{totalEvents}</p>
          <div className="flex gap-2 mt-2 text-xs">
            <span className="text-green-500">{t('dashboard.active')} {activeEvents}</span>
            <span className="text-amber-500">{t('dashboard.upcoming')} {upcomingEvents}</span>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('dashboard.pendingApproval')}</p>
            <Clock className="w-5 h-5 text-amber-500" />
          </div>
          <p className="text-3xl font-bold text-amber-500">{stats.pending}</p>
          <a href="#/approval" className="text-xs text-[hsl(217,91%,60%)] hover:underline mt-2 inline-block">
            {t('dashboard.gotoApproval')} →
          </a>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Charts & Stats */}
        <div className="lg:col-span-2 space-y-6">
          {/* Approval Status Chart */}
          <div className="bg-white rounded-xl p-6 border border-[hsl(var(--border))]">
            <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[hsl(217,91%,60%)]" />
              {t('dashboard.approvalDistribution')}
            </h3>
            <div className="space-y-4">
              {/* Pending */}
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-[hsl(var(--foreground-muted))]">{t('approval.pending')}</span>
                  <span className="font-medium">{stats.pending} ({stats.total > 0 ? Math.round(stats.pending / stats.total * 100) : 0}%)</span>
                </div>
                <div className="w-full bg-[hsl(var(--background-secondary))] rounded-full h-3">
                  <div className="bg-amber-500 h-3 rounded-full transition-all" style={{ width: `${stats.total > 0 ? (stats.pending / stats.total * 100) : 0}%` }} />
                </div>
              </div>
              {/* Approved */}
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-[hsl(var(--foreground-muted))]">{t('approval.approved')}</span>
                  <span className="font-medium">{stats.approved} ({stats.total > 0 ? Math.round(stats.approved / stats.total * 100) : 0}%)</span>
                </div>
                <div className="w-full bg-[hsl(var(--background-secondary))] rounded-full h-3">
                  <div className="bg-green-500 h-3 rounded-full transition-all" style={{ width: `${stats.total > 0 ? (stats.approved / stats.total * 100) : 0}%` }} />
                </div>
              </div>
              {/* Rejected */}
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-[hsl(var(--foreground-muted))]">{t('approval.rejected')}</span>
                  <span className="font-medium">{stats.rejected} ({stats.total > 0 ? Math.round(stats.rejected / stats.total * 100) : 0}%)</span>
                </div>
                <div className="w-full bg-[hsl(var(--background-secondary))] rounded-full h-3">
                  <div className="bg-red-500 h-3 rounded-full transition-all" style={{ width: `${stats.total > 0 ? (stats.rejected / stats.total * 100) : 0}%` }} />
                </div>
              </div>
            </div>
          </div>

          {/* Regional Distribution */}
          <div className="bg-white rounded-xl p-6 border border-[hsl(var(--border))]">
            <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[hsl(217,91%,60%)]" />
              {t('dashboard.regionalDistribution')}
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(stats.byRegion).map(([region, data]) => (
                <div key={region} className="bg-[hsl(var(--background-secondary))] rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`w-3 h-3 rounded-full ${REGION_COLORS[region as Region]}`} />
                    <span className="font-medium text-sm">{REGION_NAMES[region as Region]}</span>
                  </div>
                  <p className="text-2xl font-bold">{data.approved + data.pending + data.rejected}</p>
                  <div className="text-xs text-[hsl(var(--foreground-muted))] mt-1">
                    {t('app.approved')} {data.approved} · {t('app.pending')} {data.pending}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Events Stats */}
          <div className="bg-white rounded-xl p-6 border border-[hsl(var(--border))]">
            <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[hsl(217,91%,60%)]" />
              {t('dashboard.eventRegistrations')}
            </h3>
            <div className="space-y-3">
              {events.map(event => {
                const eventStats = stats.byEvent[event.id] || { pending: 0, approved: 0, rejected: 0, totalSlots: event.totalSlots, filledSlots: event.filledSlots };
                const fillPercent = Math.round((eventStats.filledSlots / eventStats.totalSlots) * 100);
                return (
                  <div key={event.id} className="flex items-center gap-4">
                    <div className="flex-1">
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-[hsl(var(--foreground))]">{event.name}</span>
                        <span className="text-[hsl(var(--foreground-muted))]">{eventStats.filledSlots}/{eventStats.totalSlots}</span>
                      </div>
                      <div className="w-full bg-[hsl(var(--background-secondary))] rounded-full h-2">
                        <div 
                          className="bg-[hsl(217,91%,60%)] h-2 rounded-full transition-all"
                          style={{ width: `${Math.min(fillPercent, 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <span className="px-2 py-1 bg-green-100 text-green-600 rounded">{eventStats.approved}</span>
                      <span className="px-2 py-1 bg-amber-100 text-amber-600 rounded">{eventStats.pending}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column - Recent Activity */}
        <div className="space-y-6">
          {/* Recent Registrations */}
          <div className="bg-white rounded-xl p-6 border border-[hsl(var(--border))]">
            <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4">{t('dashboard.recentRegistrations')}</h3>
            {recentRegistrations.length === 0 ? (
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('dashboard.noRecentRegistrations')}</p>
            ) : (
              <div className="space-y-3">
                {recentRegistrations.map(reg => (
                  <div key={reg.id} className="flex items-start gap-3 pb-3 border-b border-[hsl(var(--border))] last:border-0">
                    <div className={`w-2 h-2 rounded-full mt-2 ${
                      reg.status === 'approved' ? 'bg-green-500' :
                      reg.status === 'rejected' ? 'bg-red-500' :
                      'bg-amber-500'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[hsl(var(--foreground))] truncate">{reg.shopName}</p>
                      <p className="text-xs text-[hsl(var(--foreground-muted))] truncate">{reg.productName}</p>
                      <p className="text-xs text-[hsl(var(--foreground-muted))]">
                        {new Date(reg.createdAt).toLocaleDateString('zh-CN')}
                      </p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded ${
                      reg.status === 'approved' ? 'bg-green-100 text-green-600' :
                      reg.status === 'rejected' ? 'bg-red-100 text-red-600' :
                      'bg-amber-100 text-amber-600'
                    }`}>
                      {reg.status === 'approved' ? t('approval.approved') : reg.status === 'rejected' ? t('approval.rejected') : t('approval.pending')}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <a href="#/approval" className="text-sm text-[hsl(217,91%,60%)] hover:underline mt-4 inline-block">
              {t('dashboard.viewAll')} →
            </a>
          </div>

          {/* Upcoming Events */}
          <div className="bg-white rounded-xl p-6 border border-[hsl(var(--border))]">
            <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4">{t('dashboard.upcomingEvents')}</h3>
            {upcomingEventList.length === 0 ? (
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('dashboard.noUpcomingEvents')}</p>
            ) : (
              <div className="space-y-3">
                {upcomingEventList.map(event => (
                  <div key={event.id} className="pb-3 border-b border-[hsl(var(--border))] last:border-0">
                    <p className="text-sm font-medium text-[hsl(var(--foreground))]">{event.name}</p>
                    <p className="text-xs text-[hsl(var(--foreground-muted))] mt-1">
                      {new Date(event.startDate).toLocaleDateString('zh-CN')} - {new Date(event.endDate).toLocaleDateString('zh-CN')}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex-1 bg-[hsl(var(--background-secondary))] rounded-full h-1.5">
                        <div 
                          className="bg-[hsl(217,91%,60%)] h-1.5 rounded-full"
                          style={{ width: `${Math.round((event.filledSlots / event.totalSlots) * 100)}%` }}
                        />
                      </div>
                      <span className="text-xs text-[hsl(var(--foreground-muted))]">{event.filledSlots}/{event.totalSlots}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <a href="#/events" className="text-sm text-[hsl(217,91%,60%)] hover:underline mt-4 inline-block">
              {t('dashboard.manageEvents')} →
            </a>
          </div>

          {/* Quick Actions */}
          <div className="bg-gradient-to-br from-[hsl(217,91%,60%)] to-[hsl(265,89%,65%)] rounded-xl p-6 text-white">
            <h3 className="font-semibold mb-2">{t('dashboard.quickActions')}</h3>
            <p className="text-sm text-white/80 mb-4">{t('dashboard.quickActionsDesc')}</p>
            <div className="space-y-2">
              <a 
                href="#/events" 
                className="block px-4 py-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors text-sm"
              >
                {t('dashboard.createEvent')}
              </a>
              <a 
                href="#/approval" 
                className="block px-4 py-2 bg-white/20 rounded-lg hover:bg-white/30 transition-colors text-sm"
              >
                {t('dashboard.approveRegistrations')} ({stats.pending})
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}