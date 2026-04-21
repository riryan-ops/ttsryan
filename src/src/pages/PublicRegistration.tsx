/**
 * PublicRegistration页面 - 商家公开报名表单
 * 面向商家的信息收集表单，无需登录即可访问
 */
import { useState } from 'react';
import { useNavigate, useSearchParams, useParams } from 'react-router-dom';
import { 
  Store, 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  Package, 
  Calendar, 
  Send,
  CheckCircle,
  ArrowLeft,
  Info,
  Plus,
  Trash2,
  Tag,
  Globe
} from 'lucide-react';
import { useEvents, useRegistrations, useMerchants } from '../hooks/useLocalData';
import { STORAGE_KEYS } from '../types';
import { useLanguage } from '../hooks/useLanguage.tsx';
import { feishuAPI } from '../services/feishu';
import type { Region, Industry, Product } from '../types';

const REGION_OPTIONS: { value: Region; label: string }[] = [
  { value: 'UK', label: '英国 (United Kingdom)' },
  { value: 'DE', label: '德国 (Germany)' },
  { value: 'FR', label: '法国 (France)' },
  { value: 'IT', label: '意大利 (Italy)' },
  { value: 'ES', label: '西班牙 (Spain)' },
  { value: 'NL', label: '荷兰 (Netherlands)' },
  { value: 'BE', label: '比利时 (Belgium)' },
  { value: 'PL', label: '波兰 (Poland)' },
  { value: 'CZ', label: '捷克 (Czech Republic)' },
  { value: 'AT', label: '奥地利 (Austria)' },
  { value: 'GR', label: '希腊 (Greece)' },
  { value: 'PT', label: '葡萄牙 (Portugal)' },
  { value: 'HU', label: '匈牙利 (Hungary)' },
  { value: 'Other', label: '其他 (Other)' },
];

const INDUSTRY_OPTIONS: { value: Industry; label: string }[] = [
  { value: 'beauty', label: '美妆 (Beauty)' },
  { value: 'fashion', label: '时尚 (Fashion)' },
  { value: 'FMCG', label: '快消品 (FMCG)' },
  { value: 'home_living', label: '家居生活 (Home Living)' },
  { value: 'electronics', label: '电子数码 (Electronics)' },
];

export function PublicRegistration() {
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const params = useParams();
  // 支持两种格式: /register/:eventId 或 /register?event=xxx
  const eventId = params.eventId || searchParams.get('event');
  
  const { data: events, isLoading: eventsLoading } = useEvents();
  const { createRegistration } = useRegistrations();
  const { createMerchant, data: merchants } = useMerchants();
  
  const selectedEvent = events?.find(e => e.id === eventId);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState('');
  const [currentStep, setCurrentStep] = useState(1);
  
  // 商家信息
  const [merchantData, setMerchantData] = useState({
    shopId: '',
    shopName: '',
    companyName: '',
    region: '' as Region | '',
    industry: '' as Industry | '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    address: '',
  });

  // 产品信息
  const [products, setProducts] = useState<Product[]>([
    { id: '1', name: '', description: '', sampleCount: 1 }
  ]);

  const handleMerchantChange = (field: string, value: string) => {
    setMerchantData(prev => ({ ...prev, [field]: value }));
  };

  const handleProductChange = (index: number, field: keyof Product, value: string | number) => {
    setProducts(prev => prev.map((p, i) => 
      i === index ? { ...p, [field]: value } : p
    ));
  };

  const addProduct = () => {
    setProducts(prev => [...prev, { 
      id: String(prev.length + 1), 
      name: '', 
      description: '', 
      sampleCount: 1 
    }]);
  };

  const removeProduct = (index: number) => {
    if (products.length > 1) {
      setProducts(prev => prev.filter((_, i) => i !== index));
    }
  };

  const validateStep1 = () => {
    if (!merchantData.shopId || !merchantData.shopName || !merchantData.companyName) {
      setError(lang === 'zh' ? '请填写完整的商家信息' : 'Please complete merchant information');
      return false;
    }
    if (!merchantData.region || !merchantData.industry) {
      setError(lang === 'zh' ? '请选择地区和行业' : 'Please select region and industry');
      return false;
    }
    if (!merchantData.contactName || !merchantData.contactPhone || !merchantData.contactEmail) {
      setError(lang === 'zh' ? '请填写联系人信息' : 'Please complete contact information');
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    for (const product of products) {
      if (!product.name || !product.description) {
        setError(lang === 'zh' ? '请填写所有产品的名称和描述' : 'Please complete all product information');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    setError('');
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2);
    }
  };

  const handleBack = () => {
    setError('');
    setCurrentStep(1);
  };

  // 同步数据到飞书
  const syncToFeishu = async (registrationData: any, merchantData: any) => {
    try {
      const config = feishuAPI.getConfig();
      if (!config) {
        console.log('[Sync] 飞书未配置，跳过同步');
        return;
      }

      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      
      // 同步商家到飞书
      if (tableIds.merchantsTableId) {
        try {
          await feishuAPI.createRecord(tableIds.merchantsTableId, {
            '商家名称': merchantData.shopName,
            '公司名称': merchantData.companyName,
            '店铺ID': merchantData.shopId,
            '联系人': merchantData.contactName,
            '联系电话': merchantData.contactPhone,
            '邮箱': merchantData.contactEmail,
            '地区': merchantData.region,
            '行业': merchantData.industry,
            '地址': merchantData.address || '',
            '状态': 'pending',
            '报名次数': merchantData.registrationCount || 1,
            '最后联系时间': Date.now(),
          });
          console.log('[Sync] 商家同步到飞书成功');
        } catch (err) {
          console.error('[Sync] 商家同步失败:', err);
        }
      }

      // 同步报名到飞书
      if (tableIds.registrationsTableId) {
        try {
          await feishuAPI.createRecord(tableIds.registrationsTableId, {
            '活动ID': registrationData.eventId,
            '活动名称': registrationData.eventName,
            '商家ID': registrationData.merchantId,
            '店铺ID': registrationData.shopId,
            '商家名称': registrationData.shopName,
            '公司名称': registrationData.companyName,
            '联系人': registrationData.contactName,
            '联系电话': registrationData.contactPhone,
            '邮箱': registrationData.contactEmail,
            '地区': registrationData.region,
            '行业': registrationData.industry,
            '产品信息': JSON.stringify(registrationData.products),
            '状态': 'pending',
            '报名时间': Date.now(),
          });
          console.log('[Sync] 报名同步到飞书成功');
        } catch (err) {
          console.error('[Sync] 报名同步失败:', err);
        }
      }
    } catch (err) {
      console.error('[Sync] 飞书同步失败:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep2()) return;
    
    setIsSubmitting(true);
    setError('');
    
    try {
      if (!selectedEvent) {
        throw new Error(lang === 'zh' ? '请选择活动' : 'Please select an event');
      }
      
      // 检查是否已存在该商家
      let merchantId = '';
      const existingMerchant = merchants.find(m => m.shopId === merchantData.shopId);
      
      // 先生成报名ID
      const registrationId = Math.random().toString(36).substring(2, 15);
      
      // 构建商家数据
      const now = Date.now();
      let merchantRecord: any;
      
      if (existingMerchant) {
        merchantId = existingMerchant.id;
        // 更新现有商家的报名次数 - 直接操作localStorage
        const storedMerchants = localStorage.getItem(STORAGE_KEYS.MERCHANTS);
        if (storedMerchants) {
          const merchantsList = JSON.parse(storedMerchants);
          const updatedMerchants = merchantsList.map((m: any) => 
            m.id === merchantId 
              ? { ...m, registrationCount: (m.registrationCount || 0) + 1, updatedAt: now } 
              : m
          );
          localStorage.setItem(STORAGE_KEYS.MERCHANTS, JSON.stringify(updatedMerchants));
          merchantRecord = updatedMerchants.find((m: any) => m.id === merchantId);
          // 触发storage事件通知其他页面
          window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.MERCHANTS }));
        }
      } else {
        // 创建新商家 - 直接操作localStorage确保数据立即写入
        merchantId = Math.random().toString(36).substring(2, 15);
        merchantRecord = {
          id: merchantId,
          shopId: merchantData.shopId,
          shopName: merchantData.shopName,
          companyName: merchantData.companyName,
          region: merchantData.region as Region,
          industry: merchantData.industry as Industry,
          contactName: merchantData.contactName,
          contactPhone: merchantData.contactPhone,
          contactEmail: merchantData.contactEmail,
          address: merchantData.address,
          status: 'pending' as const,
          registrationCount: 1, // 新商家初始报名次数为1
          createdAt: now,
          updatedAt: now,
        };
        
        // 直接写入localStorage
        const storedMerchants = localStorage.getItem(STORAGE_KEYS.MERCHANTS);
        const merchantsList = storedMerchants ? JSON.parse(storedMerchants) : [];
        merchantsList.push(merchantRecord);
        localStorage.setItem(STORAGE_KEYS.MERCHANTS, JSON.stringify(merchantsList));
        // 触发storage事件通知其他页面
        window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.MERCHANTS }));
        // 触发自定义事件通知同页面组件
        window.dispatchEvent(new CustomEvent('merchant-updated'));
      }
      
      // 直接写入localStorage确保报名数据保存
      const newRegistration = {
        id: registrationId,
        eventId: selectedEvent.id,
        eventName: selectedEvent.name,
        merchantId: merchantId,
        shopId: merchantData.shopId,
        shopName: merchantData.shopName,
        companyName: merchantData.companyName,
        contactName: merchantData.contactName,
        contactPhone: merchantData.contactPhone,
        contactEmail: merchantData.contactEmail,
        region: merchantData.region as Region,
        industry: merchantData.industry as Industry,
        products: products.map((p, i) => ({ ...p, id: String(i) })),
        status: 'pending' as const,
        notificationSent: false,
        createdAt: now,
        updatedAt: now,
      };
      
      // 先读取现有的报名数据
      const existingRegs = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
      const regs = existingRegs ? JSON.parse(existingRegs) : [];
      regs.push(newRegistration);
      localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(regs));
      
      // 触发storage事件通知其他页面刷新
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEYS.REGISTRATIONS }));
      // 触发自定义事件通知同页面组件
      window.dispatchEvent(new CustomEvent('registration-updated'));
      
      // 同步到飞书（不阻塞提交）
      syncToFeishu(newRegistration, merchantRecord);
      
      setIsSuccess(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : (lang === 'zh' ? '提交失败，请重试' : 'Submission failed, please try again'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // 加载中
  if (eventsLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[hsl(217,91%,60%)]/5 to-[hsl(265,89%,65%)]/5 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[hsl(217,91%,60%)]/20 border-t-[hsl(217,91%,60%)] rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[hsl(var(--foreground-muted))]">{lang === 'zh' ? '加载中...' : 'Loading...'}</p>
        </div>
      </div>
    );
  }

  // 选择活动页面
  if (!eventId || !selectedEvent) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[hsl(217,91%,60%)]/5 to-[hsl(265,89%,65%)]/5 py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-[hsl(var(--foreground))] mb-2">{t('form.title') || '商家报名'}</h1>
            <p className="text-[hsl(var(--foreground-muted))]">{t('form.selectEvent') || '请选择要报名的活动'}</p>
          </div>
          
          {!events || events.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-[hsl(var(--border))]">
              <Calendar className="w-12 h-12 mx-auto mb-3 text-[hsl(var(--foreground-muted))]" />
              <p className="text-[hsl(var(--foreground-muted))]">{t('form.noEvents')}</p>
            </div>
          ) : (
            <div className="grid gap-4">
              {events?.filter(e => e.status === 'upcoming' || e.status === 'active').map(event => (
                <div 
                  key={event.id}
                  className="bg-white rounded-xl p-6 border border-[hsl(var(--border))] hover:shadow-lg transition-shadow cursor-pointer"
                  onClick={() => navigate(`/register?event=${event.id}`)}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h2 className="text-xl font-semibold text-[hsl(var(--foreground))] mb-2">{event.name}</h2>
                      <p className="text-sm text-[hsl(var(--foreground-muted))] mb-4">{event.description}</p>
                      <div className="flex flex-wrap gap-4 text-sm">
                        <span className="flex items-center gap-1 text-[hsl(var(--foreground-muted))]">
                          <Calendar className="w-4 h-4" />
                          {new Date(event.startDate).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')} - {new Date(event.endDate).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')}
                        </span>
                        <span className="px-2 py-1 bg-[hsl(217,91%,60%)]/10 text-[hsl(217,91%,60%)] rounded text-xs">
                          Slots: {event.filledSlots}/{event.totalSlots}
                        </span>
                      </div>
                    </div>
                    <ArrowLeft className="w-5 h-5 text-[hsl(217,91%,60%)] rotate-180" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 提交成功页面
  if (isSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[hsl(217,91%,60%)]/5 to-[hsl(265,89%,65%)]/5 py-12 px-4">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-2xl p-8 text-center border border-[hsl(var(--border))]">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
            <h1 className="text-2xl font-bold text-[hsl(var(--foreground))] mb-2">{t('form.success')}</h1>
            <p className="text-[hsl(var(--foreground-muted))] mb-6">
              {lang === 'zh' ? '感谢您报名 ' : 'Thank you for registering for '} <strong>{selectedEvent.name}</strong>
            </p>
            <p className="text-sm text-[hsl(var(--foreground-muted))] mb-8">
              {t('form.successDesc')}
            </p>
            <div className="space-y-3">
              <button
                onClick={() => navigate('/register')}
                className="w-full px-6 py-3 bg-[hsl(217,91%,60%)] text-white rounded-xl hover:bg-[hsl(217,91%,55%)] transition-colors font-medium"
              >
                {t('form.submitAnother')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 报名表单
  return (
    <div className="min-h-screen bg-gradient-to-br from-[hsl(217,91%,60%)]/5 to-[hsl(265,89%,65%)]/5 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <button 
            onClick={() => navigate('/register')}
            className="flex items-center gap-2 text-[hsl(var(--foreground-muted))] hover:text-[hsl(var(--foreground))] mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('app.back')}
          </button>
          <div className="bg-white rounded-xl p-6 border border-[hsl(var(--border))]">
            <h1 className="text-2xl font-bold text-[hsl(var(--foreground))] mb-2">{selectedEvent.name}</h1>
            <p className="text-[hsl(var(--foreground-muted))]">{selectedEvent.description}</p>
            <div className="flex flex-wrap gap-4 mt-4 text-sm">
              <span className="flex items-center gap-1 text-[hsl(var(--foreground-muted))]">
                <Calendar className="w-4 h-4" />
                {new Date(selectedEvent.startDate).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')} - {new Date(selectedEvent.endDate).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')}
              </span>
              <span className="px-2 py-1 bg-amber-100 text-amber-600 rounded text-xs">
                {lang === 'zh' ? '报名截止: ' : 'Deadline: '}{new Date(selectedEvent.deadline).toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US')}
              </span>
            </div>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="bg-white rounded-xl p-4 border border-[hsl(var(--border))] mb-6">
          <div className="flex items-center">
            <div className={`flex-1 flex items-center ${currentStep === 1 ? 'text-[hsl(217,91%,60%)]' : 'text-[hsl(var(--foreground-muted))]'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-medium ${currentStep === 1 ? 'bg-[hsl(217,91%,60%)] text-white' : 'bg-[hsl(var(--background-secondary))]'}`}>
                1
              </div>
              <span className="ml-2 font-medium hidden sm:block">{t('form.merchantInfo')}</span>
            </div>
            <div className="w-16 h-px bg-[hsl(var(--border))] mx-4" />
            <div className={`flex-1 flex items-center ${currentStep === 2 ? 'text-[hsl(217,91%,60%)]' : 'text-[hsl(var(--foreground-muted))]'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center font-medium ${currentStep === 2 ? 'bg-[hsl(217,91%,60%)] text-white' : 'bg-[hsl(var(--background-secondary))]'}`}>
                2
              </div>
              <span className="ml-2 font-medium hidden sm:block">{t('form.productInfo')}</span>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 text-sm rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
          {currentStep === 1 ? (
            <>
              {/* Step 1: 商家信息 */}
              <div className="p-6 border-b border-[hsl(var(--border))]">
                <h2 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
                  <Store className="w-5 h-5 text-[hsl(217,91%,60%)]" />
                  {t('form.merchantInfo')}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.shopId')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={merchantData.shopId}
                      onChange={(e) => handleMerchantChange('shopId', e.target.value)}
                      placeholder={lang === 'zh' ? '请输入店铺ID' : 'Enter shop ID'}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.shopName')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={merchantData.shopName}
                      onChange={(e) => handleMerchantChange('shopName', e.target.value)}
                      placeholder={lang === 'zh' ? '请输入店铺名称' : 'Enter shop name'}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.companyName')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={merchantData.companyName}
                      onChange={(e) => handleMerchantChange('companyName', e.target.value)}
                      placeholder={lang === 'zh' ? '请输入公司名称' : 'Enter company name'}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.industry')} <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={merchantData.industry}
                      onChange={(e) => handleMerchantChange('industry', e.target.value)}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
                      required
                    >
                      <option value="">{lang === 'zh' ? '请选择行业' : 'Select industry'}</option>
                      {INDUSTRY_OPTIONS.map(option => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.region')} <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={merchantData.region}
                      onChange={(e) => handleMerchantChange('region', e.target.value)}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
                      required
                    >
                      <option value="">{lang === 'zh' ? '请选择国家/地区' : 'Select country/region'}</option>
                      {REGION_OPTIONS.map(option => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 联系人信息 */}
              <div className="p-6 border-b border-[hsl(var(--border))]">
                <h2 className="text-lg font-semibold text-[hsl(var(--foreground))] mb-4 flex items-center gap-2">
                  <User className="w-5 h-5 text-[hsl(217,91%,60%)]" />
                  {t('form.contactInfo')}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.contactName')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={merchantData.contactName}
                      onChange={(e) => handleMerchantChange('contactName', e.target.value)}
                      placeholder={lang === 'zh' ? '请输入联系人姓名' : 'Enter contact name'}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.contactPhone')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={merchantData.contactPhone}
                      onChange={(e) => handleMerchantChange('contactPhone', e.target.value)}
                      placeholder={lang === 'zh' ? '请输入联系电话' : 'Enter phone number'}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.contactEmail')} <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={merchantData.contactEmail}
                      onChange={(e) => handleMerchantChange('contactEmail', e.target.value)}
                      placeholder={lang === 'zh' ? '请输入电子邮箱' : 'Enter email address'}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                      {t('form.address')}
                    </label>
                    <input
                      type="text"
                      value={merchantData.address}
                      onChange={(e) => handleMerchantChange('address', e.target.value)}
                      placeholder={lang === 'zh' ? '请输入公司地址（可选）' : 'Enter company address (optional)'}
                      className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)]"
                    />
                  </div>
                </div>
              </div>

              {/* Next Button */}
              <div className="p-6 bg-[hsl(var(--background-secondary))]">
                <button
                  type="button"
                  onClick={handleNext}
                  className="w-full px-6 py-3 bg-[hsl(217,91%,60%)] text-white rounded-xl hover:bg-[hsl(217,91%,55%)] transition-colors font-medium flex items-center justify-center gap-2"
                >
                  {t('app.next')}
                  <ArrowLeft className="w-4 h-4 rotate-180" />
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Step 2: 产品信息 */}
              <div className="p-6 border-b border-[hsl(var(--border))]">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold text-[hsl(var(--foreground))] flex items-center gap-2">
                    <Package className="w-5 h-5 text-[hsl(217,91%,60%)]" />
                    {t('form.productInfo')}
                  </h2>
                  <button
                    type="button"
                    onClick={addProduct}
                    className="flex items-center gap-1 px-3 py-1.5 text-sm text-[hsl(217,91%,60%)] bg-[hsl(217,91%,60%)]/10 rounded-lg hover:bg-[hsl(217,91%,60%)]/20 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {t('form.addProduct')}
                  </button>
                </div>

                <div className="space-y-6">
                  {products.map((product, index) => (
                    <div key={index} className="bg-[hsl(var(--background-secondary))] rounded-xl p-4">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-medium text-[hsl(var(--foreground))]">
                          {t('form.product')} #{index + 1}
                        </h3>
                        {products.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeProduct(index)}
                            className="text-red-500 hover:text-red-600 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                            {t('form.productName')} <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={product.name}
                            onChange={(e) => handleProductChange(index, 'name', e.target.value)}
                            placeholder={lang === 'zh' ? '请输入产品名称' : 'Enter product name'}
                            className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                            {t('form.productDescription')} <span className="text-red-500">*</span>
                          </label>
                          <textarea
                            value={product.description}
                            onChange={(e) => handleProductChange(index, 'description', e.target.value)}
                            placeholder={lang === 'zh' ? '请描述您的产品特点、优势等' : 'Describe your product features and advantages'}
                            rows={3}
                            className="w-full px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white resize-none"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                            {t('form.sampleCount')} <span className="text-red-500">*</span>
                          </label>
                          <div className="flex items-center gap-3">
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={product.sampleCount}
                              onChange={(e) => handleProductChange(index, 'sampleCount', parseInt(e.target.value) || 1)}
                              className="w-32 px-4 py-2.5 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]/20 focus:border-[hsl(217,91%,60%)] bg-white"
                              required
                            />
                            <span className="text-sm text-[hsl(var(--foreground-muted))]">
                              {lang === 'zh' ? '件 (建议 1-200 件)' : 'pcs (suggest 1-200)'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="p-6 bg-[hsl(var(--background-secondary))]">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleBack}
                    className="flex-1 px-6 py-3 border border-[hsl(var(--border))] rounded-xl hover:bg-white transition-colors font-medium"
                  >
                    {t('app.back')}
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-[2] px-6 py-3 bg-[hsl(217,91%,60%)] text-white rounded-xl hover:bg-[hsl(217,91%,55%)] transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        {t('form.submitting')}
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        {t('form.submit')}
                      </>
                    )}
                  </button>
                </div>
                <div className="flex items-start gap-3 mt-4">
                  <Info className="w-4 h-4 text-[hsl(var(--foreground-muted))] mt-0.5" />
                  <p className="text-xs text-[hsl(var(--foreground-muted))]">
                    {lang === 'zh' 
                      ? '提交报名即表示您同意我们的活动条款。我们将在审核完成后通过邮件或电话通知您结果。'
                      : 'By submitting, you agree to our event terms. We will notify you of the results via email or phone after review.'}
                  </p>
                </div>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}