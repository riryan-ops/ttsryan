/**
 * Products页面 - 产品汇总模块
 * 查看所有提报的产品信息，支持按行业/地区筛选
 */
import { useState } from 'react';
import { 
  Package, 
  Search, 
  Filter, 
  Store, 
  Calendar, 
  Eye, 
  BarChart3,
  PieChart,
  MapPin,
  Tag
} from 'lucide-react';
import { useRegistrations, useEvents, useMerchants } from '../hooks/useLocalData';
import { exportProductsToCSV } from '../utils/excelExport';
import { Download } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage.tsx';
import type { Region, Industry, Registration } from '../types';

export function Products() {
  const { t, lang } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [industryFilter, setIndustryFilter] = useState<Industry | 'all'>('all');
  const [regionFilter, setRegionFilter] = useState<Region | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedProduct, setSelectedProduct] = useState<ProductWithMeta | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);

  const { data: registrations } = useRegistrations();
  const { data: events } = useEvents();
  const { data: merchants } = useMerchants();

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

interface ProductWithMeta {
  id: string;
  name: string;
  description: string;
  sampleCount: number;
  registrationId: string;
  registration: Registration;
  merchantName: string;
  eventName: string;
}



  // 提取所有产品并添加元数据
  const allProducts: ProductWithMeta[] = registrations.flatMap(reg => 
    reg.products.map(product => ({
      ...product,
      registrationId: reg.id,
      registration: reg,
      merchantName: reg.shopName,
      eventName: reg.eventName,
    }))
  );

  // 过滤产品
  const filteredProducts = allProducts.filter(product => {
    const matchesSearch = !searchQuery ||
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.merchantName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesIndustry = industryFilter === 'all' || product.registration.industry === industryFilter;
    const matchesRegion = regionFilter === 'all' || product.registration.region === regionFilter;
    const matchesStatus = statusFilter === 'all' || product.registration.status === statusFilter;
    return matchesSearch && matchesIndustry && matchesRegion && matchesStatus;
  });

  // 统计数据
  const stats = {
    total: allProducts.length,
    approved: allProducts.filter(p => p.registration.status === 'approved').length,
    pending: allProducts.filter(p => p.registration.status === 'pending').length,
    rejected: allProducts.filter(p => p.registration.status === 'rejected').length,
    byIndustry: {} as Record<Industry, number>,
    byRegion: {} as Record<Region, number>,
  };

  // 按行业统计
  Object.keys(INDUSTRY_NAMES).forEach(industry => {
    stats.byIndustry[industry as Industry] = allProducts.filter(
      p => p.registration.industry === industry
    ).length;
  });

  // 按地区统计
  Object.keys(REGION_NAMES).forEach(region => {
    stats.byRegion[region as Region] = allProducts.filter(
      p => p.registration.region === region
    ).length;
  });

  const handleViewDetail = (product: ProductWithMeta) => {
    setSelectedProduct(product);
    setShowDetailModal(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="px-3 py-1 bg-amber-100 text-amber-600 rounded-full text-xs font-medium">{t('approval.pending')}</span>;
      case 'approved':
        return <span className="px-3 py-1 bg-green-100 text-green-600 rounded-full text-xs font-medium">{t('approval.approved')}</span>;
      case 'rejected':
        return <span className="px-3 py-1 bg-red-100 text-red-600 rounded-full text-xs font-medium">{t('approval.rejected')}</span>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">{t('product.title')}</h1>
          <p className="text-[hsl(var(--foreground-muted))] mt-1">{t('product.subtitle')}</p>
        </div>
        <button
          onClick={() => exportProductsToCSV(registrations)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[hsl(217,91%,60%)] text-white rounded-lg hover:bg-[hsl(217,91%,55%)] transition-colors"
        >
          <Download className="w-4 h-4" />
          {lang === 'zh' ? '导出产品' : 'Export Products'}
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('product.total')}</p>
            <Package className="w-5 h-5 text-[hsl(217,91%,60%)]" />
          </div>
          <p className="text-3xl font-bold text-[hsl(var(--foreground))] mt-2">{stats.total}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('product.approved')}</p>
            <BarChart3 className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-3xl font-bold text-green-500 mt-2">{stats.approved}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('product.pending')}</p>
            <PieChart className="w-5 h-5 text-amber-500" />
          </div>
          <p className="text-3xl font-bold text-amber-500 mt-2">{stats.pending}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('product.rejected')}</p>
            <BarChart3 className="w-5 h-5 text-red-500" />
          </div>
          <p className="text-3xl font-bold text-red-500 mt-2">{stats.rejected}</p>
        </div>
      </div>

      {/* Distribution Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* By Industry */}
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
            <Tag className="w-4 h-4 text-[hsl(217,91%,60%)]" />
            {t('product.byIndustry')}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(stats.byIndustry).map(([industry, count]) => (
              <div key={industry} className="flex items-center justify-between p-3 bg-[hsl(var(--background-secondary))] rounded-lg">
                <span className="text-sm">{INDUSTRY_NAMES[industry as Industry]}</span>
                <span className="font-semibold">{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* By Region */}
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <h3 className="font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[hsl(217,91%,60%)]" />
            {t('product.byRegion')}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(stats.byRegion).map(([region, count]) => (
              <div key={region} className="flex items-center justify-between p-3 bg-[hsl(var(--background-secondary))] rounded-lg">
                <span className="text-sm">{REGION_NAMES[region as Region]}</span>
                <span className="font-semibold">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 border border-[hsl(var(--border))]">
        <div className="flex flex-col md:flex-row gap-4 items-center">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[hsl(var(--foreground-muted))]" />
            <input
              type="text"
              placeholder={t('approval.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
            />
          </div>
          <div className="flex gap-2 w-full md:w-auto flex-wrap">
            <select
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value as any)}
              className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
            >
              <option value="all">{t('industry.beauty').replace(' (Beauty)', '')} - {t('approval.allStatus')}</option>
              <option value="beauty">{t('industry.beauty')}</option>
              <option value="fashion">{t('industry.fashion')}</option>
              <option value="FMCG">{t('industry.FMCG')}</option>
              <option value="home_living">{t('industry.home_living')}</option>
              <option value="electronics">{t('industry.electronics')}</option>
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
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
            >
              <option value="all">{t('approval.allStatus')}</option>
              <option value="pending">{t('approval.pending')}</option>
              <option value="approved">{t('approval.approved')}</option>
              <option value="rejected">{t('approval.rejected')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Products List */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="text-center py-12 text-[hsl(var(--foreground-muted))]">
            <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>{t('product.noProducts')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[hsl(var(--background-secondary))]">
                <tr>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">产品信息</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('product.merchant')}</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('form.industry')}</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('product.sampleCount')}</th>
                  <th className="text-left p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('merchant.status')}</th>
                  <th className="text-right p-4 text-sm font-medium text-[hsl(var(--foreground-muted))]">{t('app.view')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))]">
                {filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-[hsl(var(--background-secondary))]/50 transition-colors">
                    <td className="p-4">
                      <div className="space-y-1">
                        <p className="font-medium text-[hsl(var(--foreground))]">{product.name}</p>
                        <p className="text-sm text-[hsl(var(--foreground-muted))] line-clamp-2 max-w-[300px]">{product.description}</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="space-y-1">
                        <p className="text-sm text-[hsl(var(--foreground))]">{product.merchantName}</p>
                        <p className="text-xs text-[hsl(var(--foreground-muted))]">{product.eventName}</p>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-1 bg-[hsl(var(--background-secondary))] rounded text-sm">
                        {INDUSTRY_NAMES[product.registration.industry]}
                      </span>
                    </td>
                    <td className="p-4">
                      <p className="text-sm text-[hsl(var(--foreground))]">{product.sampleCount}</p>
                    </td>
                    <td className="p-4">
                      {getStatusBadge(product.registration.status)}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleViewDetail(product)}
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
      {showDetailModal && selectedProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto animate-slide-up">
            <div className="p-6 border-b border-[hsl(var(--border))]">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold text-[hsl(var(--foreground))]">{selectedProduct.name}</h2>
                  <p className="text-sm text-[hsl(var(--foreground-muted))] mt-1">
                    {selectedProduct.eventName}
                  </p>
                </div>
                {getStatusBadge(selectedProduct.registration.status)}
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* 产品描述 */}
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3 flex items-center gap-2">
                  <Package className="w-4 h-4 text-[hsl(217,91%,60%)]" />
                  {t('product.productDesc')}
                </h3>
                <div className="bg-[hsl(var(--background-secondary))] rounded-lg p-4">
                  <p className="text-sm text-[hsl(var(--foreground))] whitespace-pre-line">
                    {selectedProduct.description}
                  </p>
                </div>
              </div>

              {/* 产品信息 */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[hsl(var(--background-secondary))] rounded-lg p-4">
                  <p className="text-sm text-[hsl(var(--foreground-muted))] mb-1">{t('product.sampleCount')}</p>
                  <p className="text-2xl font-bold text-[hsl(var(--foreground))]">{selectedProduct.sampleCount}</p>
                </div>
                <div className="bg-[hsl(var(--background-secondary))] rounded-lg p-4">
                  <p className="text-sm text-[hsl(var(--foreground-muted))] mb-1">{t('form.industry')}</p>
                  <p className="text-lg font-medium text-[hsl(var(--foreground))]">
                    {INDUSTRY_NAMES[selectedProduct.registration.industry]}
                  </p>
                </div>
              </div>

              {/* 商家信息 */}
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3 flex items-center gap-2">
                  <Store className="w-4 h-4 text-[hsl(217,91%,60%)]" />
                  {t('product.merchantInfoTitle')}
                </h3>
                <div className="bg-[hsl(var(--background-secondary))] rounded-lg p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-[hsl(var(--foreground-muted))]">{t('form.shopName')}</span>
                    <span className="text-sm font-medium">{selectedProduct.merchantName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-[hsl(var(--foreground-muted))]">{t('form.companyName')}</span>
                    <span className="text-sm font-medium">{selectedProduct.registration.companyName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-[hsl(var(--foreground-muted))]">{t('form.region')}</span>
                    <span className="text-sm font-medium">{REGION_NAMES[selectedProduct.registration.region]}</span>
                  </div>
                </div>
              </div>

              {/* 联系人信息 */}
              <div>
                <h3 className="font-semibold text-[hsl(var(--foreground))] mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[hsl(217,91%,60%)]" />
                  {t('product.contactInfoTitle')}
                </h3>
                <div className="bg-[hsl(var(--background-secondary))] rounded-lg p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-[hsl(var(--foreground-muted))]">{t('form.contactName')}</span>
                    <span className="text-sm font-medium">{selectedProduct.registration.contactName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-[hsl(var(--foreground-muted))]">{t('form.contactPhone')}</span>
                    <span className="text-sm font-medium">{selectedProduct.registration.contactPhone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-[hsl(var(--foreground-muted))]">{t('form.contactEmail')}</span>
                    <span className="text-sm font-medium">{selectedProduct.registration.contactEmail}</span>
                  </div>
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