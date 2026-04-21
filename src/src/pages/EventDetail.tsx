import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useEvents, useRegistrations, useMerchants } from '../hooks/useLocalData';
import { feishuAPI } from '../services/feishu';
import { Event, Registration, Merchant, Product, Region, Industry } from '../types';
import { useLanguage } from '../hooks/useLanguage';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Users,
  Clock,
  FileSpreadsheet,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock3,
  ExternalLink,
  Download,
  Trash2,
  AlertCircle,
  Loader2,
  Upload,
} from 'lucide-react';

const REGION_NAMES: Record<Region, string> = {
  UK: '英国',
  DE: '德国',
  FR: '法国',
  IT: '意大利',
  ES: '西班牙',
  NL: '荷兰',
  BE: '比利时',
  PL: '波兰',
  CZ: '捷克',
  AT: '奥地利',
  GR: '希腊',
  PT: '葡萄牙',
  HU: '匈牙利',
  Other: '其他',
};

const INDUSTRY_NAMES: Record<Industry, string> = {
  beauty: '美妆',
  fashion: '时尚',
  FMCG: '快消品',
  home_living: '家居生活',
  electronics: '电子数码',
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string; icon: React.ReactNode }> = {
  pending: { label: '待审批', color: 'text-yellow-600', bgColor: 'bg-yellow-50', icon: <Clock3 className="w-4 h-4" /> },
  approved: { label: '已通过', color: 'text-green-600', bgColor: 'bg-green-50', icon: <CheckCircle className="w-4 h-4" /> },
  rejected: { label: '已拒绝', color: 'text-red-600', bgColor: 'bg-red-50', icon: <XCircle className="w-4 h-4" /> },
};

// 解析飞书表单回复数据 - 适配多种飞书API返回格式
function parseFeishuResponse(answers: unknown): {
  shopId: string;
  shopName: string;
  companyName: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  region: Region;
  industry: Industry;
  address: string;
  products: Product[];
} {
  const result = {
    shopId: '',
    shopName: '',
    companyName: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    region: 'Other' as Region,
    industry: 'beauty' as Industry,
    address: '',
    products: [] as Product[],
  };

  console.log('[Parse] 开始解析答案，原始数据:', answers);

  // 统一处理不同格式的答案数据
  let normalizedAnswers: { question_title?: string; title?: string; question?: string; answer?: string | string[]; value?: string | string[] }[] = [];
  
  if (Array.isArray(answers)) {
    normalizedAnswers = answers.map((a: unknown) => {
      if (typeof a === 'object' && a !== null) {
        const ans = a as Record<string, unknown>;
        return {
          question_title: (ans.question_title as string) || (ans.title as string) || (ans.question as string) || '',
          answer: (ans.answer as string | string[]) || (ans.value as string | string[]) || '',
        };
      }
      return { question_title: '', answer: '' };
    });
  } else if (typeof answers === 'object' && answers !== null) {
    // 可能是对象格式，转换为数组
    const obj = answers as Record<string, unknown>;
    normalizedAnswers = Object.entries(obj).map(([key, value]) => ({
      question_title: key,
      answer: Array.isArray(value) ? value : String(value),
    }));
  }

  console.log('[Parse] 标准化后的答案:', normalizedAnswers);

  // 映射飞书表单题目到字段
  const fieldMapping: Record<string, keyof typeof result> = {
    '店铺ID': 'shopId',
    '店铺名称': 'shopName',
    '公司名称': 'companyName',
    '联系人姓名': 'contactName',
    '联系人': 'contactName',
    '姓名': 'contactName',
    '联系电话': 'contactPhone',
    '电话': 'contactPhone',
    '手机': 'contactPhone',
    '电子邮箱': 'contactEmail',
    '邮箱': 'contactEmail',
    '电子邮件': 'contactEmail',
    '国家/地区': 'region',
    '地区': 'region',
    '国家': 'region',
    '所属行业': 'industry',
    '行业': 'industry',
    '公司地址': 'address',
    '地址': 'address',
    '产品信息': 'products',
  };

  // 地区映射
  const regionMapping: Record<string, Region> = {
    '英国': 'UK',
    '德国': 'DE',
    '法国': 'FR',
    '意大利': 'IT',
    '西班牙': 'ES',
    '荷兰': 'NL',
    '比利时': 'BE',
    '波兰': 'PL',
    '捷克': 'CZ',
    '奥地利': 'AT',
    '希腊': 'GR',
    '葡萄牙': 'PT',
    '匈牙利': 'HU',
    '其他': 'Other',
  };

  // 行业映射
  const industryMapping: Record<string, Industry> = {
    '美妆': 'beauty',
    '美容': 'beauty',
    '时尚': 'fashion',
    '服装': 'fashion',
    '服饰': 'fashion',
    '快消品': 'FMCG',
    '快消': 'FMCG',
    '家居生活': 'home_living',
    '家居': 'home_living',
    '生活': 'home_living',
    '电子数码': 'electronics',
    '数码': 'electronics',
    '电子': 'electronics',
    '3C': 'electronics',
  };

  for (const answer of normalizedAnswers) {
    const title = (answer.question_title || '').trim();
    const rawValue = answer.answer || '';
    const value = Array.isArray(rawValue) ? rawValue.join(', ') : String(rawValue);
    
    if (!title) continue;

    // 查找匹配的字段
    for (const [key, field] of Object.entries(fieldMapping)) {
      if (title.includes(key)) {
        if (field === 'region') {
          // 映射地区
          for (const [cnName, code] of Object.entries(regionMapping)) {
            if (value.includes(cnName)) {
              result.region = code;
              break;
            }
          }
        } else if (field === 'industry') {
          // 映射行业
          for (const [cnName, code] of Object.entries(industryMapping)) {
            if (value.includes(cnName)) {
              result.industry = code;
              break;
            }
          }
        } else if (field === 'products') {
          // 解析产品信息
          result.products = parseProductInfo(value);
        } else if (field !== 'region' && field !== 'industry' && field !== 'products') {
          (result as Record<string, string>)[field] = value;
        }
        break;
      }
    }
  }

  return result;
}

// 解析产品信息文本
function parseProductInfo(text: string): Product[] {
  const products: Product[] = [];
  const lines = text.split('\n').filter(line => line.trim());

  for (const line of lines) {
    // 尝试匹配：产品名称，描述，数量 或 产品名称：数量
    const match = line.match(/产品\s*\d*[：:]\s*(.+?)[,，]\s*(.+?)[,，]\s*(\d+)/);
    if (match) {
      products.push({
        id: Math.random().toString(36).substring(2, 15),
        name: match[1].trim(),
        description: match[2].trim(),
        sampleCount: parseInt(match[3]) || 1,
      });
    } else {
      // 简单解析
      const simpleMatch = line.match(/(.+?)[：:]\s*(\d+)/);
      if (simpleMatch) {
        products.push({
          id: Math.random().toString(36).substring(2, 15),
          name: simpleMatch[1].trim(),
          description: '',
          sampleCount: parseInt(simpleMatch[2]) || 1,
        });
      }
    }
  }

  // 如果没有解析到产品，将整个文本作为一个产品
  if (products.length === 0 && text.trim()) {
    products.push({
      id: Math.random().toString(36).substring(2, 15),
      name: '报名产品',
      description: text.trim(),
      sampleCount: 1,
    });
  }

  return products;
}

export function EventDetail() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { data: events } = useEvents();
  const { data: registrations, createRegistration, getByEventId, reviewRegistration, deleteRegistration } = useRegistrations();
  const { createMerchant, data: merchants } = useMerchants();

  const [event, setEvent] = useState<Event | null>(null);
  const [eventRegistrations, setEventRegistrations] = useState<Registration[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'registrations' | 'settings'>('registrations');
  const [syncResult, setSyncResult] = useState<{ added: number; skipped: number; errors: string[] } | null>(null);
  const [showManualImport, setShowManualImport] = useState(false);
  const [manualJsonData, setManualJsonData] = useState('');

  useEffect(() => {
    if (eventId) {
      const found = events.find(e => e.id === eventId);
      if (found) {
        setEvent(found);
      }
    }
  }, [eventId, events]);

  useEffect(() => {
    if (eventId) {
      const regs = getByEventId(eventId);
      setEventRegistrations(regs);
    }
  }, [eventId, registrations, getByEventId]);

  // 从飞书表单同步报名数据
  const syncFromFeishuForm = async () => {
    if (!event || !event.feishuFormId) {
      setSyncMessage('该活动未关联飞书表单');
      return;
    }

    setIsSyncing(true);
    setSyncMessage(null);
    setSyncResult(null);

    try {
      // 检查飞书配置
      const config = feishuAPI.getConfig();
      if (!config) {
        setSyncMessage('请先配置飞书应用信息（设置 -> 飞书集成）');
        setIsSyncing(false);
        return;
      }

      console.log('[Sync] ====== 开始同步 ======');
      console.log('[Sync] 活动名称:', event.name);
      console.log('[Sync] 原始表单ID/URL:', event.feishuFormId);
      console.log('[Sync] 飞书配置状态:', { 
        appId: config.appId ? '已配置' : '未配置', 
        baseToken: config.baseToken ? '已配置' : '未配置',
        platform: feishuAPI.getCurrentPlatform().name
      });

      // 尝试从URL中提取表单ID（如果用户保存的是URL）
      let formId = event.feishuFormId.trim();
      
      // 如果是URL，尝试提取表单ID
      if (formId.startsWith('http')) {
        console.log('[Sync] 检测到URL格式，尝试提取表单ID');
        // 飞书表单URL格式: https://xxx.feishu.cn/surveys/xxx 或 https://xxx.larksuite.com/xxx
        const urlPatterns = [
          /\/surveys\/([a-zA-Z0-9_-]+)/,
          /\/form\/([a-zA-Z0-9_-]+)/,
          /[?&]form_id=([a-zA-Z0-9_-]+)/,
          /\/share\/([a-zA-Z0-9_-]+)/,
          /\/s\/([a-zA-Z0-9_-]+)/,
        ];
        
        for (const pattern of urlPatterns) {
          const match = formId.match(pattern);
          if (match) {
            formId = match[1];
            console.log('[Sync] 从URL提取的表单ID:', formId);
            break;
          }
        }
        
        if (formId.startsWith('http')) {
          console.warn('[Sync] 无法从URL提取表单ID，将直接使用URL作为ID尝试');
        }
      }

      console.log('[Sync] 最终使用的表单ID:', formId);

      // 获取飞书表单回复
      let responses;
      try {
        responses = await feishuAPI.getFormResponses(formId);
      } catch (apiError) {
        console.error('[Sync] API调用失败:', apiError);
        
        // 检查是否是CORS错误
        const errorMsg = apiError instanceof Error ? apiError.message : '未知错误';
        if (errorMsg.includes('CORS') || errorMsg.includes('Failed to fetch') || errorMsg.includes('NetworkError')) {
          setSyncMessage('检测到浏览器跨域限制，已自动切换至手动导入模式');
          setShowManualImport(true);
          setIsSyncing(false);
          return;
        }
        
        throw new Error(`飞书API调用失败: ${errorMsg}`);
      }
      
      console.log('[Sync] API响应成功');
      console.log('[Sync] 原始响应数据:', responses);
      console.log('[Sync] 获取到回复数量:', responses?.items?.length ?? 0);
      
      // 适配多种可能的响应格式
      const items = responses.items || responses.data?.items || (Array.isArray(responses) ? responses : []);
      console.log('[Sync] 处理的数据条目数:', items.length);
      console.log('[Sync] 第一条数据示例:', items[0] ? JSON.stringify(items[0], null, 2).substring(0, 500) : '无数据');
      
      if (items.length === 0) {
        setSyncMessage('飞书表单暂无提交记录');
        setIsSyncing(false);
        return;
      }

      await processFormResponses(items);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : '同步失败';
      setSyncMessage(`同步失败: ${errorMsg}`);
      console.error('同步飞书表单失败:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  // 处理表单回复数据
  const processFormResponses = async (items: unknown[]) => {
    if (!event) return;

    let added = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const response of items) {
      console.log('[Sync] 处理回复:', (response as Record<string, string>).response_id || (response as Record<string, string>).id || 'unknown');
      try {
        const resp = response as Record<string, unknown>;
        // 检查是否已经同步过（通过 response_id 判断）
        const responseId = (resp.response_id as string) || (resp.id as string) || (resp.record_id as string) || `manual_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        
        // 先解析数据，用于检查重复
        const answers = (resp.answers as unknown) || (resp.fields as unknown) || (resp.data as unknown) || resp;
        console.log('[Sync] 解析答案:', answers);
        const parsed = parseFeishuResponse(answers);
        
        // 如果没有店铺ID，使用其他信息生成唯一标识
        const uniqueKey = parsed.shopId || parsed.contactPhone || parsed.contactEmail || parsed.contactName;
        
        const existingReg = registrations.find(r => 
          r.eventId === event.id && 
          ((r as Record<string, unknown>).feishuResponseId === responseId ||
           (uniqueKey && (
             r.shopId === uniqueKey || 
             r.contactPhone === uniqueKey || 
             r.contactEmail === uniqueKey
           ))
          )
        );

        if (existingReg) {
          console.log('[Sync] 跳过重复记录:', responseId);
          skipped++;
          continue;
        }

        // 检查商家是否已存在（通过店铺ID）
        let merchantId = '';
        const existingMerchant = merchants.find(m => m.shopId === parsed.shopId);
        
        if (existingMerchant) {
          merchantId = existingMerchant.id;
        } else if (parsed.shopId || parsed.shopName) {
          // 创建新商家
          const newMerchant = createMerchant({
            shopId: parsed.shopId || `TEMP_${Date.now()}`,
            shopName: parsed.shopName || parsed.companyName || '未知店铺',
            companyName: parsed.companyName || parsed.shopName || '未知公司',
            contactName: parsed.contactName || '未知',
            contactPhone: parsed.contactPhone || '',
            contactEmail: parsed.contactEmail || '',
            region: parsed.region,
            address: parsed.address,
            industry: parsed.industry,
            status: 'active',
          });
          merchantId = newMerchant.id;
        }

        // 创建报名记录（包含飞书同步信息）
        const newRegistrationData = {
          eventId: event.id,
          eventName: event.name,
          merchantId: merchantId,
          shopId: parsed.shopId || '',
          shopName: parsed.shopName || parsed.companyName || '未知店铺',
          companyName: parsed.companyName || parsed.shopName || '未知公司',
          contactName: parsed.contactName || '未知',
          contactPhone: parsed.contactPhone || '',
          contactEmail: parsed.contactEmail || '',
          region: parsed.region,
          industry: parsed.industry,
          products: parsed.products.length > 0 ? parsed.products : [{
            id: Math.random().toString(36).substring(2, 15),
            name: '报名产品',
            description: '从飞书表单同步',
            sampleCount: 1,
          }],
          feishuResponseId: responseId,
          feishuUserName: (resp.user_name as string) || (resp.submitter as Record<string, string>)?.name || '',
          feishuSubmitTime: (resp.create_time as string) || (resp.submit_time as string) || new Date().toISOString(),
        };

        console.log('[Sync] 创建报名数据:', newRegistrationData);
        
        try {
          const created = createRegistration(newRegistrationData as Omit<Registration, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'notificationSent'>);
          
          if (created) {
            console.log('[Sync] 报名记录创建成功:', created.id);
            added++;
          } else {
            console.error('[Sync] 报名记录创建失败');
            errors.push(`回复 ${responseId}: 创建报名记录失败`);
          }
        } catch (createErr) {
          console.error('[Sync] 创建报名记录出错:', createErr);
          errors.push(`回复 ${responseId}: ${createErr instanceof Error ? createErr.message : '创建失败'}`);
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '未知错误';
        errors.push(`回复 ${(response as Record<string, string>).response_id}: ${errorMsg}`);
      }
    }

    setSyncResult({ added, skipped, errors });
    setSyncMessage(`同步完成！新增 ${added} 条报名，跳过 ${skipped} 条重复记录`);
    
    // 强制刷新报名列表
    const updatedRegs = getByEventId(event.id);
    setEventRegistrations(updatedRegs);
    
    if (errors.length > 0) {
      console.error('同步过程中的错误:', errors);
    }
  };

  // 审批报名
  const handleReview = (regId: string, status: 'approved' | 'rejected') => {
    reviewRegistration(regId, status, '', '管理员');
  };

  // 手动导入JSON数据
  const handleManualImport = () => {
    try {
      const data = JSON.parse(manualJsonData);
      const items = Array.isArray(data) ? data : [data];
      
      let added = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const response of items) {
        try {
          const responseId = response.response_id || response.id || `manual_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          const answers = response.answers || response.fields || response.data || response;
          const parsed = parseFeishuResponse(answers);
          
          const uniqueKey = parsed.shopId || parsed.contactPhone || parsed.contactEmail || parsed.contactName;
          const existingReg = registrations.find(r => 
            r.eventId === event?.id && 
            ((r as Record<string, unknown>).feishuResponseId === responseId ||
             (uniqueKey && (r.shopId === uniqueKey || r.contactPhone === uniqueKey || r.contactEmail === uniqueKey)))
          );

          if (existingReg) {
            skipped++;
            continue;
          }

          let merchantId = '';
          const existingMerchant = merchants.find(m => m.shopId === parsed.shopId);
          if (existingMerchant) {
            merchantId = existingMerchant.id;
          } else if (parsed.shopId || parsed.shopName) {
            const newMerchant = createMerchant({
              shopId: parsed.shopId || `TEMP_${Date.now()}`,
              shopName: parsed.shopName || parsed.companyName || '未知店铺',
              companyName: parsed.companyName || parsed.shopName || '未知公司',
              contactName: parsed.contactName || '未知',
              contactPhone: parsed.contactPhone || '',
              contactEmail: parsed.contactEmail || '',
              region: parsed.region,
              address: parsed.address,
              industry: parsed.industry,
              status: 'active',
            });
            merchantId = newMerchant.id;
          }

          const newRegistrationData = {
            eventId: event!.id,
            eventName: event!.name,
            merchantId: merchantId,
            shopId: parsed.shopId || '',
            shopName: parsed.shopName || parsed.companyName || '未知店铺',
            companyName: parsed.companyName || parsed.shopName || '未知公司',
            contactName: parsed.contactName || '未知',
            contactPhone: parsed.contactPhone || '',
            contactEmail: parsed.contactEmail || '',
            region: parsed.region,
            industry: parsed.industry,
            products: parsed.products.length > 0 ? parsed.products : [{
              id: Math.random().toString(36).substring(2, 15),
              name: '报名产品',
              description: '从飞书表单同步',
              sampleCount: 1,
            }],
            feishuResponseId: responseId,
            feishuUserName: response.user_name || response.submitter?.name || '',
            feishuSubmitTime: response.create_time || response.submit_time || new Date().toISOString(),
          };

          const created = createRegistration(newRegistrationData as Omit<Registration, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'notificationSent'>);
          if (created) {
            added++;
          } else {
            errors.push(`记录 ${responseId}: 创建失败`);
          }
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : '未知错误';
          errors.push(errorMsg);
        }
      }

      setSyncResult({ added, skipped, errors });
      setSyncMessage(`手动导入完成！新增 ${added} 条报名，跳过 ${skipped} 条重复记录`);
      
      if (event) {
        const updatedRegs = getByEventId(event.id);
        setEventRegistrations(updatedRegs);
      }
      
      setShowManualImport(false);
      setManualJsonData('');
    } catch (err) {
      alert('JSON格式错误: ' + (err instanceof Error ? err.message : '未知错误'));
    }
  };

  // 删除报名
  const handleDeleteRegistration = (regId: string) => {
    if (confirm('确定要删除这条报名记录吗？')) {
      deleteRegistration(regId);
    }
  };

  // 导出报名数据
  const exportRegistrations = () => {
    const data = eventRegistrations.map(reg => ({
      '店铺ID': reg.shopId,
      '店铺名称': reg.shopName,
      '公司名称': reg.companyName,
      '联系人': reg.contactName,
      '联系电话': reg.contactPhone,
      '电子邮箱': reg.contactEmail,
      '地区': REGION_NAMES[reg.region],
      '行业': INDUSTRY_NAMES[reg.industry],
      '产品信息': reg.products.map(p => `${p.name}(${p.sampleCount})`).join(', '),
      '状态': reg.status === 'pending' ? '待审批' : reg.status === 'approved' ? '已通过' : '已拒绝',
      '报名时间': new Date(reg.createdAt).toLocaleString(),
    }));

    const csvContent = [
      Object.keys(data[0] || {}).join(','),
      ...data.map(row => Object.values(row).map(v => `"${v}"`).join(',')),
    ].join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${event?.name || '活动'}_报名数据_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  if (!event) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">活动不存在或已被删除</p>
          <button
            onClick={() => navigate('/events')}
            className="mt-4 px-4 py-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
          >
            返回活动列表
          </button>
        </div>
      </div>
    );
  }

  const status = event.status === 'upcoming' ? { label: '即将开始', color: 'text-blue-600', bgColor: 'bg-blue-50' } :
                 event.status === 'active' ? { label: '进行中', color: 'text-green-600', bgColor: 'bg-green-50' } :
                 { label: '已结束', color: 'text-gray-600', bgColor: 'bg-gray-50' };

  return (
    <div className="space-y-6">
      {/* 返回按钮 */}
      <button
        onClick={() => navigate('/events')}
        className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        返回活动列表
      </button>

      {/* 活动标题区 */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold text-gray-900">{event.name}</h1>
              <span className={`px-2.5 py-0.5 text-sm font-medium rounded-full ${status.bgColor} ${status.color}`}>
                {status.label}
              </span>
            </div>
            <p className="text-gray-600 mb-4">{event.description}</p>
            
            <div className="flex flex-wrap gap-6 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-gray-400" />
                {REGION_NAMES[event.region]}
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-gray-400" />
                {new Date(event.startDate).toLocaleDateString()} - {new Date(event.endDate).toLocaleDateString()}
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-400" />
                报名截止: {new Date(event.deadline).toLocaleDateString()}
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-gray-400" />
                {eventRegistrations.length} / {event.totalSlots} 人
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {event.feishuFormUrl && (
              <a
                href={event.feishuFormUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                打开飞书表单
              </a>
            )}
          </div>
        </div>
      </div>

      {/* 标签页 */}
      <div className="border-b border-gray-200">
        <div className="flex gap-6">
          <button
            onClick={() => setActiveTab('registrations')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'registrations'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            报名信息 ({eventRegistrations.length})
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === 'settings'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            飞书同步设置
          </button>
        </div>
      </div>

      {/* 报名信息标签页 */}
      {activeTab === 'registrations' && (
        <div className="space-y-4">
          {/* 操作栏 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {event.feishuFormId && (
                <button
                  onClick={syncFromFeishuForm}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSyncing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  {isSyncing ? '同步中...' : '从飞书表单同步'}
                </button>
              )}
              <button
                onClick={() => setShowManualImport(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <Upload className="w-4 h-4" />
                手动导入
              </button>
              
              {syncMessage && (
                <span className={`text-sm ${syncMessage.includes('失败') ? 'text-red-600' : 'text-green-600'}`}>
                  {syncMessage}
                </span>
              )}
            </div>

            {eventRegistrations.length > 0 && (
              <button
                onClick={exportRegistrations}
                className="inline-flex items-center gap-2 px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <Download className="w-4 h-4" />
                导出数据
              </button>
            )}
          </div>

          {/* 同步结果 */}
          {syncResult && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-blue-900">同步完成</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    新增 {syncResult.added} 条报名记录，跳过 {syncResult.skipped} 条重复记录
                  </p>
                  {syncResult.errors.length > 0 && (
                    <details className="mt-2">
                      <summary className="text-sm text-blue-600 cursor-pointer">
                        查看 {syncResult.errors.length} 个错误
                      </summary>
                      <ul className="mt-2 text-xs text-red-600 space-y-1">
                        {syncResult.errors.map((err, idx) => (
                          <li key={idx}>{err}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 报名列表 */}
          {eventRegistrations.length > 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">店铺信息</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">联系人</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">地区/行业</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">产品</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">状态</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">报名时间</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {eventRegistrations.map((reg) => {
                      const statusConfig = STATUS_CONFIG[reg.status];
                      return (
                        <tr key={reg.id} className="hover:bg-gray-50">
                          <td className="px-4 py-4">
                            <div className="text-sm font-medium text-gray-900">{reg.shopName}</div>
                            <div className="text-xs text-gray-500">{reg.companyName}</div>
                            <div className="text-xs text-gray-400">ID: {reg.shopId}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-sm text-gray-900">{reg.contactName}</div>
                            <div className="text-xs text-gray-500">{reg.contactPhone}</div>
                            <div className="text-xs text-gray-500">{reg.contactEmail}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-sm text-gray-900">{REGION_NAMES[reg.region]}</div>
                            <div className="text-xs text-gray-500">{INDUSTRY_NAMES[reg.industry]}</div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-sm text-gray-900">
                              {reg.products.map(p => p.name).join(', ')}
                            </div>
                            <div className="text-xs text-gray-500">
                              共 {reg.products.reduce((sum, p) => sum + p.sampleCount, 0)} 件样品
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-full ${statusConfig.bgColor} ${statusConfig.color}`}>
                              {statusConfig.icon}
                              {statusConfig.label}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-sm text-gray-500">
                            {new Date(reg.createdAt).toLocaleDateString()}
                            <div className="text-xs text-gray-400">
                              {new Date(reg.createdAt).toLocaleTimeString()}
                            </div>
                          </td>
                          <td className="px-4 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {reg.status === 'pending' && (
                                <>
                                  <button
                                    onClick={() => handleReview(reg.id, 'approved')}
                                    className="p-1.5 text-green-600 hover:bg-green-50 rounded transition-colors"
                                    title="通过"
                                  >
                                    <CheckCircle className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleReview(reg.id, 'rejected')}
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                                    title="拒绝"
                                  >
                                    <XCircle className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => handleDeleteRegistration(reg.id)}
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                title="删除"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
              <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">暂无报名记录</p>
              {event.feishuFormId ? (
                <button
                  onClick={syncFromFeishuForm}
                  disabled={isSyncing}
                  className="inline-flex items-center gap-2 px-4 py-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                  从飞书表单同步数据
                </button>
              ) : (
                <p className="text-sm text-gray-400">
                  该活动尚未关联飞书表单，请先关联表单
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* 手动导入弹窗 */}
      {showManualImport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">手动导入飞书表单数据</h3>
              <p className="text-sm text-gray-500 mt-1">
                当API同步失败时，可将飞书表单导出的JSON数据粘贴到这里导入
              </p>
            </div>
            <div className="p-6 flex-1 overflow-auto">
              <textarea
                value={manualJsonData}
                onChange={(e) => setManualJsonData(e.target.value)}
                placeholder={`请将飞书表单数据粘贴为JSON格式，例如：
[
  {
    "answers": [
      { "question_title": "店铺ID", "answer": "SHOP123" },
      { "question_title": "联系人", "answer": "张三" }
    ]
  }
]`}
                className="w-full h-64 px-4 py-3 border border-gray-300 rounded-lg font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              <p className="text-xs text-gray-500 mt-2">
                提示：可以从飞书管理后台导出表单回复数据，或使用浏览器开发者工具复制API响应
              </p>
            </div>
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setShowManualImport(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleManualImport}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                导入数据
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 飞书同步设置标签页 */}
      {activeTab === 'settings' && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">飞书表单配置</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">飞书表单ID</label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={event.feishuFormId || ''}
                  readOnly
                  className="flex-1 px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-500"
                  placeholder="未关联表单"
                />
                {event.feishuFormUrl && (
                  <a
                    href={event.feishuFormUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <ExternalLink className="w-5 h-5" />
                  </a>
                )}
              </div>
              <p className="mt-1 text-xs text-gray-500">
                表单ID用于从飞书同步报名数据
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">飞书表单链接</label>
              <input
                type="text"
                value={event.feishuFormUrl || ''}
                readOnly
                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-500"
                placeholder="未关联表单"
              />
            </div>

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-yellow-900">飞书表单同步说明</h4>
                  <ul className="mt-2 text-sm text-yellow-700 space-y-1 list-disc list-inside">
                    <li>点击「从飞书表单同步」按钮可拉取最新的报名数据</li>
                    <li>系统会自动识别表单中的字段（店铺ID、联系人等）</li>
                    <li>已同步的数据不会重复导入</li>
                    <li>同步后可在报名列表中审批报名</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}