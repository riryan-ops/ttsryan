/**
 * Merchants页面 - 商家管理
 * 查看和管理已报名的商家信息
 */
import { useState, useEffect } from 'react';
import { 
  Store, 
  Search, 
  Filter, 
  Phone, 
  Mail, 
  MapPin,
  Package,
  Eye,
  User,
  Tag,
  Globe
} from 'lucide-react';
import { useMerchants, useRegistrations, STORAGE_KEYS } from '../hooks/useLocalData';
import { feishuAPI } from '../services/feishu';
import { exportMerchantsToCSV, exportAllData } from '../utils/excelExport';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage.tsx';
import type { Region, Industry, MerchantStatus } from '../types';

export function Merchants() {
  const { t, lang } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<Region | 'all'>('all');
  const [industryFilter, setIndustryFilter] = useState<Industry | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<MerchantStatus | 'all'>('all');
  const [selectedMerchant, setSelectedMerchant] = useState<any>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const { data: merchants, forceReload: reloadMerchants } = useMerchants();
  const { data: registrations, forceReload: reloadRegistrations } = useRegistrations();

  // 从飞书同步数据
  const syncFromFeishu = async () => {
    try {
      const config = feishuAPI.getConfig();
      if (!config) return;

      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      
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
          
          // 合并数据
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
      
      reloadMerchants();
      reloadRegistrations();
    } catch (err) {
      console.error('[Sync] 飞书同步失败:', err);
    }
  };

  // 组件挂载时强制重新加载数据
  useEffect(() => {
    reloadMerchants();
    reloadRegistrations();
    
    // 立即尝试从飞书同步
    syncFromFeishu();
    
    // 定时刷新数据（每5秒）
    const interval = setInterval(() => {
      reloadMerchants();
      reloadRegistrations();
      syncFromFeishu();
    }, 5000);
    
    return () => clearInterval(interval);
  }, [reloadMerchants, reloadRegistrations]);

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

  const STATUS_CONFIG: Record<MerchantStatus, { label: string; color: string }> = {
    active: { label: t('status.active'), color: 'text-green-600 bg-green-100' },
    pending: { label: t('status.pending'), color: 'text-amber-600 bg-amber-100' },
    inactive: { label: t('status.inactive'), color: 'text-gray-600 bg-gray-100' },
  };



  // 过滤商家
  const filteredMerchants = merchants.filter(merchant => {
    const matchesSearch = !searchQuery ||
      merchant.shopName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      merchant.companyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      merchant.contactName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      merchant.shopId.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRegion = regionFilter === 'all' || merchant.region === regionFilter;
    const matchesIndustry = industryFilter === 'all' || merchant.industry === industryFilter;
    const matchesStatus = statusFilter === 'all' || merchant.status === statusFilter;
    return matchesSearch && matchesRegion && matchesIndustry && matchesStatus;
  });

  const handleViewDetail = (merchant: any) => {
    setSelectedMerchant(merchant);
    setShowDetailModal(true);
  };

  const getMerchantRegistrations = (merchantId: string) => {
    return registrations.filter(r => r.merchantId === merchantId);
  };

  const getTotalProducts = (merchantId: string) => {
    return getMerchantRegistrations(merchantId).reduce((sum, r) => sum + r.products.length, 0);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">{t('merchant.title')}</h1>
          <p className="text-[hsl(var(--foreground-muted))] mt-1">{t('merchant.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => exportMerchantsToCSV(filteredMerchants)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[hsl(217,91%,60%)] text-white rounded-lg hover:bg-[hsl(217,91%,55%)] transition-colors"
          >
            <Download className="w-4 h-4" />
            {lang === 'zh' ? '导出商家' : 'Export Merchants'}
          </button>
          <button
            onClick={() => exportAllData(merchants, registrations)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {lang === 'zh' ? '导出汇总' : 'Export All'}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('merchant.total')}</p>
          <p className="text-3xl font-bold text-[hsl(var(--foreground))] mt-2">{merchants.length}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('merchant.active')}</p>
          <p className="text-3xl font-bold text-green-600 mt-2">
            {merchants.filter(m => m.status === 'active').length}
          </p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('merchant.pending')}</p>
          <p className="text-3xl font-bold text-amber-600 mt-2">
            {merchants.filter(m => m.status === 'pending').length}
          </p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('merchant.registrations')}</p>
          <p className="text-3xl font-bold text-[hsl(217,91%,60%)] mt-2">
            {merchants.reduce((sum, m) => sum + m.registrationCount, 0)}
          </p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('merchant.productsCount')}</p>
          <p className="text-3xl font-bold text-purple-600 mt-2">
            {registrations.reduce((sum, r) => sum + r.products.length, 0)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 border border-[hsl(var(--border))]">
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--foreground-muted))]" />
            <input
              type="text"
              placeholder="搜索店铺名称、公司名或联系人..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
            />
          </div>
          <div className="flex gap-2 w-full md:w-auto">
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
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
            >
              <option value="all">{t('approval.allStatus')}</option>
              <option value="active">{t('status.active')}</option>
              <option value="pending">{t('status.pending')}</option>
              <option value="inactive">{t('status.inactive')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Merchants List */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        {filteredMerchants.length === 0 ? (
          <div className="text-center py-12 text-[hsl(var(--foreground-muted))]">
            <Store className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>暂无符合条件的商家</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[hsl(var(--background-secondary))]">
                <tr>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('merchant.shopInfo')}</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('form.region')}</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('form.industry')}</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('merchant.contact')}</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('merchant.status')}</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">产品数</th>
                  <th className="text-right p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('app.view')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))]">
                {filteredMerchants.map((merchant) => (
                  <tr key={merchant.id} className="hover:bg-[hsl(var(--background-secondary))]/50 transition-colors">
                    <td className="p-4">
                      <div className="space-y-1">
                        <p className="font-medium text-[hsl(var(--foreground))]">{merchant.shopName}</p>
                        <p className="text-sm text-[hsl(var(--foreground-muted))]">{merchant.companyName}</p>
                        <p className="text-xs text-[hsl(var(--foreground-muted))]">ID: {merchant.shopId}</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-1 bg-[hsl(var(--background-secondary))] rounded text-sm">
                        {REGION_NAMES[merchant.region]}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-1 bg-purple-100 text-purple-600 rounded text-xs">
                        {INDUSTRY_NAMES[merchant.industry]}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="space-y-1 text-sm">
                        <p className="text-[hsl(var(--foreground))]">{merchant.contactName}</p>
                        <p className="text-[hsl(var(--foreground-muted))]">{merchant.contactPhone}</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_CONFIG[merchant.status].color}`}>
                        {STATUS_CONFIG[merchant.status].label}
                      </span>
                    </td>
                    <td className="p-4">
                      <p className="text-sm text-[hsl(var(--foreground))]">{getTotalProducts(merchant.id)}</p>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleViewDetail(merchant)}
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
      {showDetailModal && selectedMerchant && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto animate-slide-up">
            <div className="p-6 border-b border-[hsl(var(--border))]">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-[hsl(var(--foreground))]">{selectedMerchant.shopName}</h2>
                  <p className="text-sm text-[hsl(var(--foreground-muted))] mt-1">{selectedMerchant.companyName}</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_CONFIG[selectedMerchant.status].color}`}>
                  {STATUS_CONFIG[selectedMerchant.status].label}
                </span>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* 基本信息 */}
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3 flex items-center gap-2">
                  <Store className="w-4 h-4 text-[hsl(217,91%,60%)]" />
                  {t('merchant.basicInfoTitle')}
                </h3>
                <div className="grid grid-cols-2 gap-4 text-sm bg-[hsl(var(--background-secondary))] rounded-lg p-4">
                  <div>
                    <span className="text-[hsl(var(--foreground-muted))]">店铺ID：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{selectedMerchant.shopId}</span>
                  </div>
                  <div>
                    <span className="text-[hsl(var(--foreground-muted))]">地区：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">{REGION_NAMES[selectedMerchant.region]}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[hsl(var(--foreground-muted))]">注册时间：</span>
                    <span className="text-[hsl(var(--foreground))] font-medium">
                      {new Date(selectedMerchant.createdAt).toLocaleString('zh-CN')}
                    </span>
                  </div>
                </div>
              </div>

              {/* 联系信息 */}
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3 flex items-center gap-2">
                  <User className="w-4 h-4 text-[hsl(217,91%,60%)]" />
                  {t('merchant.contactInfoTitle')}
                </h3>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-[hsl(var(--foreground-muted))]" />
                    <span className="text-[hsl(var(--foreground-muted))]">联系人：</span>
                    <span className="text-[hsl(var(--foreground))]">{selectedMerchant.contactName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[hsl(var(--foreground-muted))]" />
                    <span className="text-[hsl(var(--foreground-muted))]">电话：</span>
                    <span className="text-[hsl(var(--foreground))]">{selectedMerchant.contactPhone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[hsl(var(--foreground-muted))]" />
                    <span className="text-[hsl(var(--foreground-muted))]">邮箱：</span>
                    <span className="text-[hsl(var(--foreground))]">{selectedMerchant.contactEmail}</span>
                  </div>
                  {selectedMerchant.address && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[hsl(var(--foreground-muted))]" />
                      <span className="text-[hsl(var(--foreground-muted))]">地址：</span>
                      <span className="text-[hsl(var(--foreground))]">{selectedMerchant.address}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 报名记录 */}
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3 flex items-center gap-2">
                  <Package className="w-4 h-4 text-[hsl(217,91%,60%)]" />
                  {t('merchant.registrationHistoryTitle')} ({getMerchantRegistrations(selectedMerchant.id).length})
                </h3>
                <div className="space-y-2">
                  {getMerchantRegistrations(selectedMerchant.id).length === 0 ? (
                    <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('merchant.noHistoryDesc')}</p>
                  ) : (
                    getMerchantRegistrations(selectedMerchant.id).map(reg => (
                      <div key={reg.id} className="bg-[hsl(var(--background-secondary))] rounded-lg p-3">
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm text-[hsl(var(--foreground))]">{reg.eventName}</p>
                          <span className={`px-2 py-0.5 rounded text-xs ${
                            reg.status === 'approved' ? 'bg-green-100 text-green-600' :
                            reg.status === 'rejected' ? 'bg-red-100 text-red-600' :
                            'bg-amber-100 text-amber-600'
                          }`}>
                            {reg.status === 'approved' ? t('approval.approved') : reg.status === 'rejected' ? t('approval.rejected') : t('approval.pending')}
                          </span>
                        </div>
                        <p className="text-xs text-[hsl(var(--foreground-muted))] mt-1">{reg.productName}</p>
                        <p className="text-xs text-[hsl(var(--foreground-muted))]">
                          {t('approval.registrationTime', { date: new Date(reg.createdAt).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US') })}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-[hsl(var(--border))] flex justify-end">
              <button
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg hover:bg-[hsl(var(--background-secondary))] transition-colors"
              >
                {t('app.close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}