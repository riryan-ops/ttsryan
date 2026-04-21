/**
 * Reports页面 - 审批报告
 * 展示审批统计和导出功能
 */
import { useState, useEffect } from 'react';
import { 
  FileText, 
  Download, 
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  MapPin,
  Store,
  TrendingUp
} from 'lucide-react';
import { useEvents, useRegistrations, useMerchants, useApprovalStats } from '../hooks/useLocalData';
import { useLanguage } from '../hooks/useLanguage.tsx';
import type { Region, RegistrationStatus } from '../types';

export function Reports() {
  const { t, lang } = useLanguage();
  const { data: events } = useEvents();
  const { data: registrations, forceReload: reloadRegistrations } = useRegistrations();
  const { data: merchants, forceReload: reloadMerchants } = useMerchants();

  // 组件挂载时强制重新加载数据
  useEffect(() => {
    reloadRegistrations();
    reloadMerchants();
    
    // 定时刷新数据（每3秒）
    const interval = setInterval(() => {
      reloadRegistrations();
      reloadMerchants();
    }, 3000);
    
    return () => clearInterval(interval);
  }, [reloadRegistrations, reloadMerchants]);
  const stats = useApprovalStats();
  const [selectedEvent, setSelectedEvent] = useState<string>('all');

  const REGION_NAMES: Record<Region, string> = lang === 'zh' ? {
    SG: '新加坡',
    MY: '马来西亚',
    TH: '泰国',
    VN: '越南',
    PH: '菲律宾',
    ID: '印尼',
    CN: '中国',
    Other: '其他',
  } : {
    SG: 'Singapore',
    MY: 'Malaysia',
    TH: 'Thailand',
    VN: 'Vietnam',
    PH: 'Philippines',
    ID: 'Indonesia',
    CN: 'China',
    Other: 'Other',
  };



  // 导出CSV报告
  const exportCSV = () => {
    const filteredRegs = selectedEvent === 'all' 
      ? registrations 
      : registrations.filter(r => r.eventId === selectedEvent);

    const headers = ['活动名称', '店铺名称', '公司名称', '地区', '联系人', '电话', '邮箱', '产品名称', '产品描述', '样品数量', '状态', '审批备注', '报名时间'];
    
    const rows: any[] = [];
    filteredRegs.forEach(reg => {
      reg.products.forEach((product, index) => {
        rows.push([
          reg.eventName,
          reg.shopName,
          reg.companyName,
          REGION_NAMES[reg.region],
          reg.contactName,
          reg.contactPhone,
          reg.contactEmail,
          product.name,
          product.description,
          product.sampleCount,
          reg.status === 'approved' ? '已通过' : reg.status === 'rejected' ? '已拒绝' : '待审批',
          reg.reviewNotes || '',
          new Date(reg.createdAt).toLocaleString('zh-CN'),
        ]);
      });
    });

    const csv = [headers.join(','), ...rows.map(row => row.map(cell => `"${cell}"`).join(','))].join('\n');
    
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `审批报告-${selectedEvent === 'all' ? '全部活动' : events.find(e => e.id === selectedEvent)?.name}-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">{t('reports.title')}</h1>
          <p className="text-[hsl(var(--foreground-muted))] mt-1">{t('reports.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <select
            value={selectedEvent}
            onChange={(e) => setSelectedEvent(e.target.value)}
            className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
          >
            <option value="all">{t('reports.allEvents')}</option>
            {events.map(event => (
              <option key={event.id} value={event.id}>{event.name}</option>
            ))}
          </select>
          <button
            onClick={exportCSV}
            className="px-4 py-2 bg-[hsl(217,91%,60%)] text-white rounded-lg hover:bg-[hsl(217,91%,55%)] transition-colors flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            {t('reports.exportCSV')}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[hsl(217,91%,60%)]/10 rounded-lg flex items-center justify-center">
              <FileText className="w-5 h-5 text-[hsl(217,91%,60%)]" />
            </div>
            <div>
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('reports.total')}</p>
              <p className="text-2xl font-bold text-[hsl(var(--foreground))]">{stats.total}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('reports.approvalRate')}</p>
              <p className="text-2xl font-bold text-green-600">
                {stats.total > 0 ? Math.round((stats.approved / stats.total) * 100) : 0}%
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('approval.pending')}</p>
              <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[hsl(265,89%,65%)]/10 rounded-lg flex items-center justify-center">
              <Store className="w-5 h-5 text-[hsl(265,89%,65%)]" />
            </div>
            <div>
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('reports.participatingMerchants')}</p>
              <p className="text-2xl font-bold text-[hsl(var(--foreground))]">{merchants.length}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Regional Stats */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-6">
        <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
          <MapPin className="w-5 h-5 text-[hsl(217,91%,60%)]" />
          {t('reports.regionalStats')}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[hsl(var(--background-secondary))]">
              <tr>
                <th className="text-left p-3 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('reports.region')}</th>
                <th className="text-center p-3 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('reports.total')}</th>
                <th className="text-center p-3 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('approval.approved')}</th>
                <th className="text-center p-3 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('approval.pending')}</th>
                <th className="text-center p-3 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('approval.rejected')}</th>
                <th className="text-center p-3 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('reports.passRate')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[hsl(var(--border))]">
              {Object.entries(stats.byRegion).map(([region, data]) => {
                const total = data.approved + data.pending + data.rejected;
                const rate = total > 0 ? Math.round((data.approved / total) * 100) : 0;
                return (
                  <tr key={region}>
                    <td className="p-3 font-medium">{REGION_NAMES[region as Region]}</td>
                    <td className="p-3 text-center">{total}</td>
                    <td className="p-3 text-center text-green-600">{data.approved}</td>
                    <td className="p-3 text-center text-amber-600">{data.pending}</td>
                    <td className="p-3 text-center text-red-600">{data.rejected}</td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-16 bg-[hsl(var(--background-secondary))] rounded-full h-2">
                          <div className="bg-green-500 h-2 rounded-full" style={{ width: `${rate}%` }} />
                        </div>
                        <span className="text-sm">{rate}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Event Stats */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-6">
        <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[hsl(217,91%,60%)]" />
          {t('reports.eventStats')}
        </h3>
        <div className="space-y-4">
          {events.map(event => {
            const eventStats = stats.byEvent[event.id] || { pending: 0, approved: 0, rejected: 0, totalSlots: event.totalSlots, filledSlots: event.filledSlots };
            const fillRate = Math.round((eventStats.filledSlots / eventStats.totalSlots) * 100);
            const approvalRate = eventStats.filledSlots > 0 ? Math.round((eventStats.approved / eventStats.filledSlots) * 100) : 0;
            
            return (
              <div key={event.id} className="p-4 bg-[hsl(var(--background-secondary))] rounded-lg">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h4 className="font-medium text-[hsl(var(--foreground))]">{event.name}</h4>
                    <p className="text-sm text-[hsl(var(--foreground-muted))]">
                      {new Date(event.startDate).toLocaleDateString('zh-CN')} - {new Date(event.endDate).toLocaleDateString('zh-CN')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('reports.slotsUsage')}</p>
                    <p className="text-lg font-bold">{fillRate}%</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-4 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold">{eventStats.filledSlots}</p>
                    <p className="text-xs text-[hsl(var(--foreground-muted))]">{t('reports.total')}</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-green-600">{eventStats.approved}</p>
                    <p className="text-xs text-[hsl(var(--foreground-muted))]">{t('approval.approved')}</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-amber-600">{eventStats.pending}</p>
                    <p className="text-xs text-[hsl(var(--foreground-muted))]">{t('approval.pending')}</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-red-600">{eventStats.rejected}</p>
                    <p className="text-xs text-[hsl(var(--foreground-muted))]">{t('approval.rejected')}</p>
                  </div>
                </div>
                
                <div className="mt-3">
                  <div className="w-full bg-white rounded-full h-2">
                    <div 
                      className="bg-[hsl(217,91%,60%)] h-2 rounded-full transition-all"
                      style={{ width: `${Math.min(fillRate, 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-[hsl(var(--foreground-muted))] mt-1">
                    {eventStats.filledSlots} / {eventStats.totalSlots} 名额
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}