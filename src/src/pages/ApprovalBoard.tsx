/**
 * ApprovalBoard页面 - AM审批看板
 * 可视化展示待审批报名，支持审批操作
 */
import { useState, useEffect } from 'react';
import { 
  CheckCircle, 
  XCircle, 
  Eye, 
  Filter, 
  Search, 
  Clock, 
  Calendar, 
  Store, 
  User, 
  Phone, 
  Mail, 
  Package, 
  Tag, 
  MapPin,
  BarChart3,
  ArrowRight
} from 'lucide-react';
import { useRegistrations, useEvents, useMerchants, STORAGE_KEYS } from '../hooks/useLocalData';
import { feishuAPI } from '../services/feishu';
import type { Registration, Merchant } from '../types';
import type { RegistrationStatus, Region, Industry } from '../types';
import { useLanguage } from '../hooks/useLanguage.tsx';

export function ApprovalBoard() {
  const { t, lang } = useLanguage();
  const [statusFilter, setStatusFilter] = useState<RegistrationStatus | 'all'>('pending');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [regionFilter, setRegionFilter] = useState<Region | 'all'>('all');
  const [industryFilter, setIndustryFilter] = useState<Industry | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegistration, setSelectedRegistration] = useState<any>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');

  const { data: registrations, refetch, forceReload: reloadRegistrations } = useRegistrations();
  const { data: events } = useEvents();
  const { data: merchants, refetch: refetchMerchants, forceReload: reloadMerchants } = useMerchants();

  // 从飞书同步数据
  const syncFromFeishu = async () => {
    try {
      const config = feishuAPI.getConfig();
      if (!config) return;

      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      
      // 从飞书获取报名数据
      if (tableIds.registrationsTableId) {
        const result = await feishuAPI.getRecords(tableIds.registrationsTableId);
        if (result.items?.length > 0) {
          const feishuRegs = result.items.map((item: any) => ({
            id: item.record_id,
            eventId: item.fields['活动ID'] || '',
            eventName: item.fields['活动名称'] || '',
            merchantId: item.fields['商家ID'] || '',
            shopId: item.fields['店铺ID'] || '',
            shopName: item.fields['商家名称'] || '',
            companyName: item.fields['公司名称'] || '',
            contactName: item.fields['联系人'] || '',
            contactPhone: item.fields['联系电话'] || '',
            contactEmail: item.fields['邮箱'] || '',
            region: item.fields['地区'] || 'PL',
            industry: item.fields['行业'] || 'beauty',
            products: JSON.parse(item.fields['产品信息'] || '[]'),
            status: item.fields['状态'] || 'pending',
            notificationSent: false,
            createdAt: item.fields['报名时间'] || Date.now(),
            updatedAt: item.fields['报名时间'] || Date.now(),
          }));
          
          const storedRegs = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
          const localRegs = storedRegs ? JSON.parse(storedRegs) : [];
          
          // 合并数据
          const mergedMap = new Map();
          localRegs.forEach((r: any) => mergedMap.set(r.id, r));
          feishuRegs.forEach((fr: any) => {
            const existing = mergedMap.get(fr.id);
            if (existing) {
              mergedMap.set(fr.id, { ...existing, ...fr });
            } else {
              mergedMap.set(fr.id, fr);
            }
          });
          
          const mergedRegs = Array.from(mergedMap.values());
          localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(mergedRegs));
          window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.REGISTRATIONS }));
        }
      }
      
      // 从飞书获取商家数据
      if (tableIds.merchantsTableId) {
        const result = await feishuAPI.getRecords(tableIds.merchantsTableId);
        if (result.items?.length > 0) {
          const feishuMerchants = result.items.map((item: any) => ({
            id: item.fields['商家ID'] || item.record_id,
            shopId: item.fields['店铺ID'] || '',
            shopName: item.fields['商家名称'] || '',
            companyName: item.fields['公司名称'] || '',
            contactName: item.fields['联系人'] || '',
            contactPhone: item.fields['联系电话'] || '',
            contactEmail: item.fields['邮箱'] || '',
            region: item.fields['地区'] || 'PL',
            industry: item.fields['行业'] || 'beauty',
            address: item.fields['地址'] || '',
            status: item.fields['状态'] || 'pending',
            registrationCount: item.fields['报名次数'] || 1,
            createdAt: item.fields['最后联系时间'] || Date.now(),
            updatedAt: item.fields['最后联系时间'] || Date.now(),
          }));
          
          const storedMerchants = localStorage.getItem(STORAGE_KEYS.MERCHANTS);
          const localMerchants = storedMerchants ? JSON.parse(storedMerchants) : [];
          
          const mergedMap = new Map();
          localMerchants.forEach((m: any) => mergedMap.set(m.shopId, m));
          feishuMerchants.forEach((fm: any) => {
            const existing = mergedMap.get(fm.shopId);
            if (existing) {
              mergedMap.set(fm.shopId, { ...existing, ...fm });
            } else {
              mergedMap.set(fm.shopId, fm);
            }
          });
          
          const mergedMerchants = Array.from(mergedMap.values());
          localStorage.setItem(STORAGE_KEYS.MERCHANTS, JSON.stringify(mergedMerchants));
          window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.MERCHANTS }));
        }
      }
      
      reloadRegistrations();
      reloadMerchants();
    } catch (err) {
      console.error('[Sync] 飞书同步失败:', err);
    }
  };

  // 定时刷新数据（每5秒）
  useEffect(() => {
    // 立即同步一次
    syncFromFeishu();
    
    const interval = setInterval(() => {
      reloadRegistrations();
      reloadMerchants();
      syncFromFeishu();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [reloadRegistrations, reloadMerchants]);

  const REGION_NAMES: Record<Region, string> = lang === 'zh' ? {
    PL: '波兰 (Poland)',
    NL: '荷兰 (Netherlands)',
    BE: '比利时 (Belgium)',
    CZ: '捷克共和国 (Czech Republic)',
    AT: '奥地利 (Austria)',
    GR: '希腊 (Greece)',
    PT: '葡萄牙 (Portugal)',
    HU: '匈牙利 (Hungary)',
  } : {
    PL: 'Poland',
    NL: 'Netherlands',
    BE: 'Belgium',
    CZ: 'Czech Republic',
    AT: 'Austria',
    GR: 'Greece',
    PT: 'Portugal',
    HU: 'Hungary',
  };

  const INDUSTRY_NAMES: Record<Industry, string> = lang === 'zh' ? {
    beauty: '美妆 (Beauty)',
    fashion: '时尚 (Fashion)',
    FMCG: '快消品 (FMCG)',
    home_living: '家居生活 (Home Living)',
    electronics: '电子数码 (Electronics)',
  } : {
    beauty: 'Beauty',
    fashion: 'Fashion',
    FMCG: 'FMCG',
    home_living: 'Home Living',
    electronics: 'Electronics',
  };



  // 过滤数据
  const filteredRegistrations = registrations.filter(reg => {
    const matchesStatus = statusFilter === 'all' || reg.status === statusFilter;
    const matchesEvent = eventFilter === 'all' || reg.eventId === eventFilter;
    const matchesRegion = regionFilter === 'all' || reg.region === regionFilter;
    const matchesIndustry = industryFilter === 'all' || reg.industry === industryFilter;
    const matchesSearch = !searchQuery || 
      reg.companyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reg.contactName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reg.shopName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reg.products.some(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesStatus && matchesEvent && matchesRegion && matchesIndustry && matchesSearch;
  });

  // 统计数据
  const stats = {
    pending: registrations.filter(r => r.status === 'pending').length,
    approved: registrations.filter(r => r.status === 'approved').length,
    rejected: registrations.filter(r => r.status === 'rejected').length,
    total: registrations.length,
  };

  const getStatusBadge = (status: RegistrationStatus) => {
    switch (status) {
      case 'pending':
        return <span className="px-3 py-1 bg-amber-100 text-amber-600 rounded-full text-xs font-medium">{t('approval.pending')}</span>;
      case 'approved':
        return <span className="px-3 py-1 bg-green-100 text-green-600 rounded-full text-xs font-medium">{t('approval.approved')}</span>;
      case 'rejected':
        return <span className="px-3 py-1 bg-red-100 text-red-600 rounded-full text-xs font-medium">{t('approval.rejected')}</span>;
    }
  };

  const getEventName = (eventId: string) => {
    const event = events.find(e => e.id === eventId);
    return event?.name || '未知活动';
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US');
  };

  const handleViewDetail = (registration: any) => {
    setSelectedRegistration(registration);
    setReviewNotes(registration.reviewNotes || '');
    setShowDetailModal(true);
  };

  const handleApprove = () => {
    if (!selectedRegistration) return;
    // 先直接更新localStorage中的审批状态
    const storedRegs = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
    if (storedRegs) {
      const allRegs: Registration[] = JSON.parse(storedRegs);
      const updatedRegs = allRegs.map(r => 
        r.id === selectedRegistration.id 
          ? { ...r, status: 'approved' as const, reviewNotes, reviewedBy: 'AM', reviewedAt: Date.now(), updatedAt: Date.now() }
          : r
      );
      localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(updatedRegs));
      // 触发storage事件
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.REGISTRATIONS }));
      // 触发自定义事件通知同页面组件
      window.dispatchEvent(new CustomEvent('registration-updated'));
    }
    // 再更新商家状态
    updateMerchantStatus(selectedRegistration.merchantId);
    setShowDetailModal(false);
  };

  const handleReject = () => {
    if (!selectedRegistration) return;
    // 先直接更新localStorage中的审批状态
    const storedRegs = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
    if (storedRegs) {
      const allRegs: Registration[] = JSON.parse(storedRegs);
      const updatedRegs = allRegs.map(r => 
        r.id === selectedRegistration.id 
          ? { ...r, status: 'rejected' as const, reviewNotes, reviewedBy: 'AM', reviewedAt: Date.now(), updatedAt: Date.now() }
          : r
      );
      localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(updatedRegs));
      // 触发storage事件
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.REGISTRATIONS }));
      // 触发自定义事件通知同页面组件
      window.dispatchEvent(new CustomEvent('registration-updated'));
    }
    // 再更新商家状态
    updateMerchantStatus(selectedRegistration.merchantId);
    setShowDetailModal(false);
  };

  // 更新商家状态（根据产品审批状态）- 直接从localStorage读取最新数据
  const updateMerchantStatus = (merchantId: string) => {
    // 从localStorage获取最新的报名数据
    const storedRegs = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
    const allRegs: Registration[] = storedRegs ? JSON.parse(storedRegs) : [];
    
    // 获取该商家的所有报名
    const merchantRegs = allRegs.filter(r => r.merchantId === merchantId);
    if (merchantRegs.length === 0) return;

    // 计算商家状态：所有产品都被拒绝->inactive，有任一通过->active，否则pending
    const allRejected = merchantRegs.every(r => r.status === 'rejected');
    const hasApproved = merchantRegs.some(r => r.status === 'approved');
    
    let newStatus: 'active' | 'pending' | 'inactive';
    if (allRejected) {
      newStatus = 'inactive';
    } else if (hasApproved) {
      newStatus = 'active';
    } else {
      newStatus = 'pending';
    }

    // 直接更新localStorage中的商家数据
    const storedMerchants = localStorage.getItem(STORAGE_KEYS.MERCHANTS);
    if (storedMerchants) {
      const merchantsList: Merchant[] = JSON.parse(storedMerchants);
      const updatedMerchants = merchantsList.map(m => 
        m.id === merchantId ? { ...m, status: newStatus, updatedAt: Date.now() } : m
      );
      localStorage.setItem(STORAGE_KEYS.MERCHANTS, JSON.stringify(updatedMerchants));
      // 触发storage事件通知其他组件刷新
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.MERCHANTS }));
      // 触发自定义事件通知同页面组件
      window.dispatchEvent(new CustomEvent('merchant-updated'));
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">{t('approval.title')}</h1>
          <p className="text-[hsl(var(--foreground-muted))] mt-1">{t('approval.subtitle')}</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('approval.pending')}</p>
            <Clock className="w-5 h-5 text-amber-500" />
          </div>
          <p className="text-3xl font-bold text-amber-500 mt-2">{stats.pending}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('approval.approved')}</p>
            <CheckCircle className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-3xl font-bold text-green-500 mt-2">{stats.approved}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('approval.rejected')}</p>
            <XCircle className="w-5 h-5 text-red-500" />
          </div>
          <p className="text-3xl font-bold text-red-500 mt-2">{stats.rejected}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('approval.total')}</p>
            <BarChart3 className="w-5 h-5 text-[hsl(217,91%,60%)]" />
          </div>
          <p className="text-3xl font-bold text-[hsl(217,91%,60%)] mt-2">{stats.total}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 border border-[hsl(var(--border))]">
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--foreground-muted))]" />
            <input
              type="text"
              placeholder="搜索商家名称、店铺名、联系人或产品..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
            />
          </div>
          <div className="flex gap-2 w-full md:w-auto flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
            >
              <option value="all">{t('approval.allStatus')}</option>
              <option value="pending">{t('approval.pending')}</option>
              <option value="approved">{t('approval.approved')}</option>
              <option value="rejected">{t('approval.rejected')}</option>
            </select>
            <select
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
            >
              <option value="all">{t('approval.allEvents')}</option>
              {events.map(event => (
                <option key={event.id} value={event.id}>{event.name}</option>
              ))}
            </select>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value as any)}
              className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
            >
              <option value="all">{t('approval.allRegions')}</option>
              {Object.entries(REGION_NAMES).map(([key, name]) => (
                <option key={key} value={key}>{name}</option>
              ))}
            </select>
            <select
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value as any)}
              className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
            >
              <option value="all">{lang === 'zh' ? '全部行业' : 'All Industries'}</option>
              {Object.entries(INDUSTRY_NAMES).map(([key, name]) => (
                <option key={key} value={key}>{name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Registrations List */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        {filteredRegistrations.length === 0 ? (
          <div className="text-center py-12 text-[hsl(var(--foreground-muted))]">
            <Store className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>暂无符合条件的报名</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[hsl(var(--background-secondary))]">
                <tr>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">商家信息</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">地区/行业</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">活动</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">产品数</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">状态</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">报名时间</th>
                  <th className="text-right p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('app.view')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))]">
                {filteredRegistrations.map((reg) => (
                  <tr key={reg.id} className="hover:bg-[hsl(var(--background-secondary))]/50 transition-colors">
                    <td className="p-4">
                      <div className="space-y-1">
                        <p className="font-medium text-[hsl(var(--foreground))]">{reg.shopName}</p>
                        <p className="text-sm text-[hsl(var(--foreground-muted))]">{reg.companyName}</p>
                        <p className="text-xs text-[hsl(var(--foreground-muted))]">{reg.contactName} · {reg.contactPhone}</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="space-y-1">
                        <span className="px-2 py-1 bg-[hsl(var(--background-secondary))] rounded text-sm block">
                          {REGION_NAMES[reg.region]}
                        </span>
                        <span className="px-2 py-1 bg-purple-100 text-purple-600 rounded text-xs block">
                          {INDUSTRY_NAMES[reg.industry]}
                        </span>
                      </div>
                    </td>
                    <td className="p-4">
                      <p className="text-sm text-[hsl(var(--foreground))]">{getEventName(reg.eventId)}</p>
                    </td>
                    <td className="p-4">
                      <p className="text-sm text-[hsl(var(--foreground))]">{reg.products.length} {lang === 'zh' ? '个产品' : 'products'}</p>
                      <p className="text-xs text-[hsl(var(--foreground-muted))]">{lang === 'zh' ? '总样品' : 'Total Samples'}: {reg.products.reduce((sum, p) => sum + p.sampleCount, 0)}</p>
                    </td>
                    <td className="p-4">
                      {getStatusBadge(reg.status)}
                    </td>
                    <td className="p-4">
                      <p className="text-sm text-[hsl(var(--foreground-muted))]">{formatDate(reg.createdAt)}</p>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleViewDetail(reg)}
                        className="inline-flex items-center gap-1 px-3 py-1 text-sm text-[hsl(217,91%,60%)] bg-[hsl(217,91%,60%)]/10 rounded hover:bg-[hsl(217,91%,60%)]/20 transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        {t('app.view')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {showDetailModal && selectedRegistration && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-3xl max-h-[85vh] overflow-y-auto animate-slide-up">
            <div className="p-6 border-b border-[hsl(var(--border))]">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-[hsl(var(--foreground))]">{t('approval.detailTitle')}</h2>
                  <p className="text-sm text-[hsl(var(--foreground-muted))] mt-1">
                    {getEventName(selectedRegistration.eventId)} · {formatDate(selectedRegistration.createdAt)}
                  </p>
                </div>
                {getStatusBadge(selectedRegistration.status)}
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* 商家信息 */}
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3 flex items-center gap-2">
                  <Store className="w-4 h-4 text-[hsl(217,91%,60%)]" />
                  {t('approval.merchantInfo')}
                </h3>
                <div className="grid grid-cols-2 gap-4 text-sm bg-[hsl(var(--background-secondary))] rounded-lg p-4">
                  <div>
                    <span className="text-[hsl(var(--foreground-muted))]">店铺ID：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{selectedRegistration.shopId}</span>
                  </div>
                  <div>
                    <span className="text-[hsl(var(--foreground-muted))]">店铺名称：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{selectedRegistration.shopName}</span>
                  </div>
                  <div>
                    <span className="text-[hsl(var(--foreground-muted))]">公司名称：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{selectedRegistration.companyName}</span>
                  </div>
                  <div>
                    <span className="text-[hsl(var(--foreground-muted))]">地区：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{REGION_NAMES[selectedRegistration.region]}</span>
                  </div>
                  <div>
                    <span className="text-[hsl(var(--foreground-muted))]">联系人：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{selectedRegistration.contactName}</span>
                  </div>
                  <div>
                    <span className="text-[hsl(var(--foreground-muted))]">联系电话：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{selectedRegistration.contactPhone}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[hsl(var(--foreground-muted))]">邮箱：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{selectedRegistration.contactEmail}</span>
                  </div>
                </div>
              </div>

              {/* 产品信息 */}
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3 flex items-center gap-2">
                  <Package className="w-4 h-4 text-[hsl(217,91%,60%)]" />
                  {t('approval.productInfo')} ({selectedRegistration.products.length})
                </h3>
                <div className="space-y-3">
                  {selectedRegistration.products.map((product: any, index: number) => (
                    <div key={product.id} className="text-sm bg-[hsl(var(--background-secondary))] rounded-lg p-4">
                      <p className="font-medium text-[hsl(var(--foreground))] mb-2">产品 #{index + 1}: {product.name}</p>
                      <p className="text-[hsl(var(--foreground-muted))] mb-2">{product.description}</p>
                      <p className="text-xs text-[hsl(var(--foreground-muted))]">样品数量: {product.sampleCount} 件</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 审批备注 */}
              {selectedRegistration.status !== 'pending' && selectedRegistration.reviewNotes && (
                <div>
                  <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3">{t('approval.reviewNotesLabel')}</h3>
                  <div className="bg-[hsl(var(--background-secondary))] rounded-lg p-4">
                    <p className="text-sm text-[hsl(var(--foreground))] whitespace-pre-line">
                      {selectedRegistration.reviewNotes}
                    </p>
                  </div>
                  <p className="text-xs text-[hsl(var(--foreground-muted))] mt-2">
                    审批人：{selectedRegistration.reviewedBy || 'AM'} · 审批时间：{selectedRegistration.reviewedAt ? formatDate(selectedRegistration.reviewedAt) : '-'}
                  </p>
                </div>
              )}

              {/* 可编辑审批备注（待审批时） */}
              {selectedRegistration.status === 'pending' && (
                <div>
                  <label className="block font-semibold text-[hsl(var(--foreground))] mb-3">
                    {t('approval.reviewNotesLabel')}
                  </label>
                  <textarea
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder={t('approval.reviewPlaceholder')}
                    rows={3}
                    className="w-full px-4 py-3 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] resize-none"
                  />
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-6 border-t border-[hsl(var(--border))] flex justify-end gap-3">
              <button
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg hover:bg-[hsl(var(--background-secondary))] transition-colors"
              >
                {t('app.close')}
              </button>
              {selectedRegistration.status === 'pending' && (
                <>                  
                  <button
                    onClick={handleReject}
                    className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center gap-2"
                  >
                    <XCircle className="w-4 h-4" />
                    {t('approval.reject')}
                  </button>
                  <button
                    onClick={handleApprove}
                    className="px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors flex items-center gap-2"
                  >
                    <CheckCircle className="w-4 h-4" />
                    {t('approval.approve')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}