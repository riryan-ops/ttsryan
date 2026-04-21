/**
 * Settings页面 - 系统设置
 * 管理应用基本设置和数据
 */
import { useState, useEffect } from 'react';
import { 
  Database, 
  Download, 
  Upload, 
  Trash2, 
  AlertCircle,
  CheckCircle,
  Info,
  Cloud,
  Link,
  Key,
  FileSpreadsheet,
  RefreshCw
} from 'lucide-react';
import { STORAGE_KEYS } from '../types';
import { useLanguage } from '../hooks/useLanguage.tsx';
import { feishuAPI } from '../services/feishu.ts';

// 表单API可用性检查组件
function FormAPICheck() {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<{ available: boolean; message: string; isCORS?: boolean } | null>(null);

  const checkAPI = async () => {
    setChecking(true);
    try {
      const checkResult = await feishuAPI.checkFormAPIAvailability();
      setResult(checkResult);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-blue-600" />
          <span className="text-sm font-medium text-blue-700">飞书问卷 API 权限检查</span>
        </div>
        <button
          onClick={checkAPI}
          disabled={checking}
          className="text-xs px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
        >
          {checking ? '检查中...' : '检查权限'}
        </button>
      </div>
      {result && (
        <div className={`mt-3 text-sm ${result.available ? 'text-green-600' : 'text-red-600'}`}>
          <div className="flex items-center gap-2">
            {result.available ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {result.available ? '问卷API可用' : '问卷API不可用'}
          </div>
          <p className="mt-1 text-xs text-blue-600">{result.message}</p>
          {!result.available && result.isCORS && (
            <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
              <p className="font-medium flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                检测到浏览器跨域限制 (CORS)
              </p>
              <p className="mt-1 text-amber-700">
                由于浏览器安全策略，前端应用无法直接调用飞书问卷API。这是正常现象，不影响多维表格同步功能。
              </p>
              <div className="mt-2 p-2 bg-white rounded">
                <p className="font-medium text-amber-800">解决方案：</p>
                <ul className="list-disc list-inside mt-1 space-y-1 text-amber-700">
                  <li><strong>方案1（推荐）：</strong>使用手动导入功能。在「活动详情页」点击「手动导入」，粘贴飞书表单导出的JSON数据</li>
                  <li><strong>方案2：</strong>部署后端代理服务转发API请求（需要服务器资源）</li>
                  <li><strong>方案3：</strong>使用飞书Webhook自动推送数据到您的服务器</li>
                </ul>
              </div>
            </div>
          )}
          {!result.available && !result.isCORS && (
            <div className="mt-2 p-2 bg-white rounded text-xs text-amber-700">
              <p className="font-medium">可能的原因：</p>
              <ul className="list-disc list-inside mt-1 space-y-0.5">
                <li>应用没有 survey:form:create 权限</li>
                <li>需要在飞书开放平台-应用权限中添加问卷相关权限</li>
                <li>应用需要重新发布才能使权限生效</li>
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function Settings() {
  const { t } = useLanguage();
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  
  // 飞书配置
  const [feishuConfig, setFeishuConfig] = useState({
    appId: '',
    appSecret: '',
    baseToken: '',
    eventsTableId: '',
    merchantsTableId: '',
    registrationsTableId: ''
  });
  
  // 外部访问域名配置
  const [publicBaseUrl, setPublicBaseUrl] = useState('');
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'none' | 'success' | 'error'>('none');
  const [connectionMessage, setConnectionMessage] = useState('');

  // 加载保存的飞书配置
  useEffect(() => {
    const saved = localStorage.getItem('feishu_config');
    if (saved) {
      try {
        const config = JSON.parse(saved);
        setFeishuConfig(prev => ({
          ...prev,
          appId: config.appId || '',
          appSecret: config.appSecret || '',
          baseToken: config.baseToken || ''
        }));
        feishuAPI.init(config);
      } catch {
        console.error('加载飞书配置失败');
      }
    }
    
    // 加载表格ID配置
    const savedTables = localStorage.getItem('feishu_tables');
    if (savedTables) {
      try {
        const tables = JSON.parse(savedTables);
        setFeishuConfig(prev => ({
          ...prev,
          eventsTableId: tables.eventsTableId || '',
          merchantsTableId: tables.merchantsTableId || '',
          registrationsTableId: tables.registrationsTableId || ''
        }));
      } catch {
        console.error('加载表格配置失败');
      }
    }
    
    // 加载外部访问域名配置
    const savedPublicUrl = localStorage.getItem('public_base_url');
    if (savedPublicUrl) {
      setPublicBaseUrl(savedPublicUrl);
    }
  }, []);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // 导出所有数据
  const handleExport = () => {
    const data = {
      events: localStorage.getItem(STORAGE_KEYS.EVENTS),
      merchants: localStorage.getItem(STORAGE_KEYS.MERCHANTS),
      registrations: localStorage.getItem(STORAGE_KEYS.REGISTRATIONS),
      exportTime: new Date().toISOString(),
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `matchmaking-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('数据导出成功');
  };

  // 导入数据
  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        
        if (data.events) localStorage.setItem(STORAGE_KEYS.EVENTS, data.events);
        if (data.merchants) localStorage.setItem(STORAGE_KEYS.MERCHANTS, data.merchants);
        if (data.registrations) localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, data.registrations);
        
        showToast('数据导入成功，请刷新页面');
      } catch {
        showToast('数据导入失败，请检查文件格式', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // 清空所有数据
  const handleClearAll = () => {
    localStorage.removeItem(STORAGE_KEYS.EVENTS);
    localStorage.removeItem(STORAGE_KEYS.MERCHANTS);
    localStorage.removeItem(STORAGE_KEYS.REGISTRATIONS);
    localStorage.removeItem(STORAGE_KEYS.SETTINGS);
    
    setShowClearConfirm(false);
    showToast('所有数据已清空，请刷新页面');
  };

  // 获取数据统计
  const getDataStats = () => {
    const events = JSON.parse(localStorage.getItem(STORAGE_KEYS.EVENTS) || '[]');
    const merchants = JSON.parse(localStorage.getItem(STORAGE_KEYS.MERCHANTS) || '[]');
    const registrations = JSON.parse(localStorage.getItem(STORAGE_KEYS.REGISTRATIONS) || '[]');
    
    return {
      events: events.length,
      merchants: merchants.length,
      registrations: registrations.length,
    };
  };

  const stats = getDataStats();

  // 保存飞书配置
  const handleSaveFeishuConfig = () => {
    const config = {
      appId: feishuConfig.appId,
      appSecret: feishuConfig.appSecret,
      baseToken: feishuConfig.baseToken
    };
    feishuAPI.saveConfig(config);
    
    // 保存表格ID
    localStorage.setItem('feishu_tables', JSON.stringify({
      eventsTableId: feishuConfig.eventsTableId,
      merchantsTableId: feishuConfig.merchantsTableId,
      registrationsTableId: feishuConfig.registrationsTableId
    }));
    
    // 保存外部访问域名
    if (publicBaseUrl) {
      localStorage.setItem('public_base_url', publicBaseUrl);
    } else {
      localStorage.removeItem('public_base_url');
    }
    
    showToast('配置已保存');
  };

  // 从飞书多维表格链接中提取信息
  const parseFeishuUrl = (url: string) => {
    try {
      // 支持多种格式的链接
      // https://bytedance.larkoffice.com/wiki/U5Imw7j0ZiVb1pk3VdlcCVCjnzb?table=tbl55jqQ6HlEkyvB&view=vewH7AZY9a
      // https://open.feishu.cn/wiki/Bbtrw9bK1iJMYSkUX7zcPUZ5nlg?table=tblH1c7L1z8W9vX9&view=vewJ7kZ9pS
      // https://xxx.feishu.cn/wiki/xxx
      
      const urlObj = new URL(url);
      const pathname = urlObj.pathname;
      const searchParams = urlObj.searchParams;
      
      // 提取 baseToken (wiki/后面的部分)
      const baseMatch = pathname.match(/\/wiki\/([a-zA-Z0-9]+)/);
      const baseToken = baseMatch ? baseMatch[1] : '';
      
      // 提取 tableId
      const tableId = searchParams.get('table') || '';
      
      return { baseToken, tableId };
    } catch {
      return null;
    }
  };

  // 处理粘贴飞书链接
  const handlePasteLink = () => {
    const url = prompt('请粘贴飞书多维表格链接（可以从分享按钮复制）：');
    if (!url) return;
    
    const parsed = parseFeishuUrl(url);
    if (!parsed) {
      showToast('链接格式不正确，请检查链接', 'error');
      return;
    }
    
    const { baseToken, tableId } = parsed;
    if (!baseToken) {
      showToast('未能提取到 Base Token，请手动输入', 'error');
      return;
    }
    
    setFeishuConfig(prev => ({
      ...prev,
      baseToken: baseToken,
      // 如果只有一个表格ID，可以自动填入
      ...(tableId && !prev.merchantsTableId && !prev.eventsTableId && !prev.registrationsTableId ? {
        merchantsTableId: tableId,
        eventsTableId: tableId,
        registrationsTableId: tableId
      } : {})
    }));
    
    if (tableId) {
      showToast(`已自动提取 Base Token 和表格 ID`);
    } else {
      showToast(`已自动提取 Base Token，请手动填写表格 ID`);
    }
  };

  // 测试飞书连接
  const handleTestConnection = async () => {
    if (!feishuConfig.appId || !feishuConfig.appSecret) {
      setConnectionStatus('error');
      setConnectionMessage('请填写 App ID 和 App Secret');
      return;
    }

    setIsTestingConnection(true);
    setConnectionStatus('none');
    setConnectionMessage('');

    try {
      feishuAPI.init({
        appId: feishuConfig.appId,
        appSecret: feishuConfig.appSecret,
        baseToken: feishuConfig.baseToken || 'test'
      });

      const result = await feishuAPI.testConnection();
      
      if (result.success) {
        setConnectionStatus('success');
        setConnectionMessage(result.message + (result.platform ? `\n\n检测平台：${result.platform}` : ''));
        showToast('连接成功');
      } else {
        setConnectionStatus('error');
        setConnectionMessage(result.message);
        showToast('连接失败', 'error');
      }
    } catch (error) {
      setConnectionStatus('error');
      setConnectionMessage(error instanceof Error ? error.message : '连接失败');
      showToast('连接失败', 'error');
    } finally {
      setIsTestingConnection(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[hsl(var(--foreground))]">{t('settings.title')}</h1>
        <p className="text-[hsl(var(--foreground-muted))] mt-1">{t('settings.subtitle')}</p>
      </div>

      {/* Data Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[hsl(217,91%,60%)]/10 rounded-lg flex items-center justify-center">
              <Database className="w-5 h-5 text-[hsl(217,91%,60%)]" />
            </div>
            <div>
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('nav.events')}</p>
              <p className="text-2xl font-bold text-[hsl(var(--foreground))]">{stats.events}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[hsl(265,89%,65%)]/10 rounded-lg flex items-center justify-center">
              <Database className="w-5 h-5 text-[hsl(265,89%,65%)]" />
            </div>
            <div>
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('nav.merchants')}</p>
              <p className="text-2xl font-bold text-[hsl(var(--foreground))]">{stats.merchants}</p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl p-5 border border-[hsl(var(--border))]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[hsl(45,93%,47%)]/10 rounded-lg flex items-center justify-center">
              <Database className="w-5 h-5 text-[hsl(45,93%,47%)]" />
            </div>
            <div>
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('dashboard.totalRegistrations')}</p>
              <p className="text-2xl font-bold text-[hsl(var(--foreground))]">{stats.registrations}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Feishu API Configuration */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        <div className="p-6 border-b border-[hsl(var(--border))]">
          <h2 className="text-lg font-semibold text-[hsl(var(--foreground))] flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[hsl(217,91%,60%)]" />
            飞书 API 配置
          </h2>
          <p className="text-sm text-[hsl(var(--foreground-muted))] mt-1">
            配置飞书开放平台 API，实现多设备数据同步
          </p>
        </div>

        <div className="p-6 space-y-6">
          {/* App Credentials */}
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
              <Key className="w-4 h-4 text-[hsl(var(--foreground-muted))]" />
              应用凭证
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                  App ID
                </label>
                <input
                  type="text"
                  value={feishuConfig.appId}
                  onChange={(e) => setFeishuConfig(prev => ({ ...prev, appId: e.target.value }))}
                  placeholder="cli_xxxxxxxxxxxxxxxx"
                  className="w-full px-3 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                  App Secret
                </label>
                <input
                  type="password"
                  value={feishuConfig.appSecret}
                  onChange={(e) => setFeishuConfig(prev => ({ ...prev, appSecret: e.target.value }))}
                  placeholder="输入 App Secret"
                  className="w-full px-3 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]"
                />
              </div>
            </div>
          </div>

          {/* Base Token */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2">
                <Link className="w-4 h-4 text-[hsl(var(--foreground-muted))]" />
                多维表格 Base Token
              </h3>
              <button
                onClick={handlePasteLink}
                className="text-xs text-[hsl(217,91%,60%)] hover:text-[hsl(217,91%,55%)] flex items-center gap-1"
              >
                <Link className="w-3 h-3" />
                从链接粘贴
              </button>
            </div>
            <input
              type="text"
              value={feishuConfig.baseToken}
              onChange={(e) => setFeishuConfig(prev => ({ ...prev, baseToken: e.target.value }))}
              placeholder="U5Imw7j0ZiVb1pk3VdlcCVCjnzb（从分享链接 wiki/ 后获取）"
              className="w-full px-3 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]"
            />
            <p className="text-xs text-[hsl(var(--foreground-muted))] mt-1">
              从飞书多维表格分享链接中获取，格式如 wiki/U5Imw7j0ZiVb1pk3VdlcCVCjnzb，复制 U5Imw7j0ZiVb1pk3VdlcCVCjnzb 部分
            </p>
          </div>

          {/* Table IDs */}
          <div>
            <h3 className="text-sm font-medium text-[hsl(var(--foreground))] flex items-center gap-2 mb-3">
              <FileSpreadsheet className="w-4 h-4 text-[hsl(var(--foreground-muted))]" />
              表格 ID 配置（可选）
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                  活动表 ID
                </label>
                <input
                  type="text"
                  value={feishuConfig.eventsTableId}
                  onChange={(e) => setFeishuConfig(prev => ({ ...prev, eventsTableId: e.target.value }))}
                  placeholder="tblxxxxxxxxxxxxxxxx"
                  className="w-full px-3 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                  商家表 ID
                </label>
                <input
                  type="text"
                  value={feishuConfig.merchantsTableId}
                  onChange={(e) => setFeishuConfig(prev => ({ ...prev, merchantsTableId: e.target.value }))}
                  placeholder="tblxxxxxxxxxxxxxxxx"
                  className="w-full px-3 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[hsl(var(--foreground))] mb-1">
                  报名表 ID
                </label>
                <input
                  type="text"
                  value={feishuConfig.registrationsTableId}
                  onChange={(e) => setFeishuConfig(prev => ({ ...prev, registrationsTableId: e.target.value }))}
                  placeholder="tblxxxxxxxxxxxxxxxx"
                  className="w-full px-3 py-2 border border-[hsl(var(--border))] rounded-lg focus:outline-none focus:ring-2 focus:ring-[hsl(217,91%,60%)]"
                />
              </div>
            </div>
          </div>

          {/* Connection Status */}
          {connectionStatus !== 'none' && (
            <div className={`p-4 rounded-lg ${
              connectionStatus === 'success' ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
            }`}>
              <div className="flex items-start gap-3">
                {connectionStatus === 'success' ? (
                  <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
                )}
                <div>
                  <p className={`font-medium ${connectionStatus === 'success' ? 'text-green-700' : 'text-red-700'}`}>
                    {connectionStatus === 'success' ? '连接成功' : '连接失败'}
                  </p>
                  <p className={`text-sm mt-1 ${connectionStatus === 'success' ? 'text-green-600' : 'text-red-600'}`}>
                    {connectionMessage}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Form API Check */}
          {connectionStatus === 'success' && (
            <FormAPICheck />
          )}

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleTestConnection}
              disabled={isTestingConnection}
              className="px-4 py-2 bg-[hsl(var(--background-secondary))] text-[hsl(var(--foreground))] rounded-lg hover:bg-[hsl(var(--border))] transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isTestingConnection ? 'animate-spin' : ''}`} />
              {isTestingConnection ? '测试中...' : '测试连接'}
            </button>
            <button
              onClick={handleSaveFeishuConfig}
              className="px-4 py-2 bg-[hsl(217,91%,60%)] text-white rounded-lg hover:bg-[hsl(217,91%,55%)] transition-colors"
            >
              保存配置
            </button>
          </div>

          {/* Public Base URL Configuration */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <h3 className="text-sm font-medium text-amber-800 flex items-center gap-2 mb-2">
              <Link className="w-4 h-4 text-amber-600" />
              问卷公开访问配置
              <span className="px-2 py-0.5 bg-amber-200 text-amber-800 text-xs rounded-full">重要</span>
            </h3>
            
            {/* 当前环境提示 */}
            <div className="mb-4 p-3 bg-white rounded-lg border border-amber-100">
              <p className="text-xs text-amber-700 mb-1">当前部署地址：</p>
              <code className="text-xs text-amber-900 bg-amber-100 px-2 py-1 rounded break-all">
                {window.location.origin}
              </code>
              <p className="text-xs text-amber-600 mt-2">
                {window.location.hostname.includes('aipa.bytedance.net') 
                  ? '⚠️ 当前为内部测试环境，外部用户无法访问。请将应用部署到公网服务器。'
                  : '✓ 当前环境可被外部访问'}
              </p>
            </div>

            <label className="block text-xs font-medium text-amber-700 mb-1">
              外部访问域名（必填，确保所有人都能打开问卷）
            </label>
            <input
              type="text"
              value={publicBaseUrl}
              onChange={(e) => setPublicBaseUrl(e.target.value)}
              placeholder="https://your-domain.com"
              className="w-full px-3 py-2 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 bg-white"
            />
            <div className="mt-2 space-y-1">
              <p className="text-xs text-amber-700">
                设置外部用户可访问的域名，确保问卷链接可以被所有人打开。
              </p>
              <p className="text-xs text-amber-600">
                如何获取公网域名？
              </p>
              <ul className="text-xs text-amber-600 list-disc list-inside ml-2 space-y-0.5">
                <li><strong>方案1（推荐）：</strong>部署到 Vercel、Netlify、Cloudflare Pages 等免费托管平台</li>
                <li><strong>方案2：</strong>购买域名 + 云服务器（阿里云、腾讯云等）部署应用</li>
                <li><strong>方案3（测试）：</strong>使用 ngrok 等内网穿透工具获取临时公网链接</li>
              </ul>
            </div>
          </div>

          {/* Help Text */}
          <div className="bg-[hsl(var(--background-secondary))] rounded-lg p-4 text-sm text-[hsl(var(--foreground-muted))]">
            <p className="font-medium text-[hsl(var(--foreground))] mb-2">配置说明：</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>登录飞书开放平台 open.feishu.cn（国内版）或 open.larkoffice.com（新加坡版）</li>
              <li>创建企业自建应用，获取 App ID 和 App Secret</li>
              <li>在多维表格中创建三个表格：活动表、商家表、报名表</li>
              <li>复制多维表格的 Base Token（从分享链接中获取）</li>
              <li>配置完成后，问卷数据将自动同步到飞书云端</li>
            </ol>
          </div>
        </div>
      </div>

      {/* Data Management */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] overflow-hidden">
        <div className="p-6 border-b border-[hsl(var(--border))]">
          <h2 className="text-lg font-semibold text-[hsl(var(--foreground))] flex items-center gap-2">
            <Database className="w-5 h-5 text-[hsl(217,91%,60%)]" />
            {t('settings.dataManagement')}
          </h2>
          <p className="text-sm text-[hsl(var(--foreground-muted))] mt-1">
            {t('settings.dataManagementDesc')}
          </p>
        </div>

        <div className="p-6 space-y-4">
          {/* Export */}
          <div className="flex items-center justify-between p-4 bg-[hsl(var(--background-secondary))] rounded-lg">
            <div className="flex items-center gap-3">
              <Download className="w-5 h-5 text-[hsl(var(--foreground-muted))]" />
              <div>
                <p className="font-medium text-[hsl(var(--foreground))]">{t('settings.export')}</p>
                <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('settings.exportDesc')}</p>
              </div>
            </div>
            <button
              onClick={handleExport}
              className="px-4 py-2 bg-[hsl(217,91%,60%)] text-white rounded-lg hover:bg-[hsl(217,91%,55%)] transition-colors"
            >
              {t('settings.export')}
            </button>
          </div>

          {/* Import */}
          <div className="flex items-center justify-between p-4 bg-[hsl(var(--background-secondary))] rounded-lg">
            <div className="flex items-center gap-3">
              <Upload className="w-5 h-5 text-[hsl(var(--foreground-muted))]" />
              <div>
                <p className="font-medium text-[hsl(var(--foreground))]">{t('settings.import')}</p>
                <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('settings.importDesc')}</p>
              </div>
            </div>
            <label className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg hover:bg-[hsl(var(--background-secondary))] transition-colors cursor-pointer">
              <span>{t('settings.selectFile')}</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
              />
            </label>
          </div>

          {/* Clear Data */}
          <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg border border-red-100">
            <div className="flex items-center gap-3">
              <Trash2 className="w-5 h-5 text-red-500" />
              <div>
                <p className="font-medium text-red-600">{t('settings.clearData')}</p>
                <p className="text-sm text-red-400">{t('settings.clearDataDesc')}</p>
              </div>
            </div>
            <button
              onClick={() => setShowClearConfirm(true)}
              className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
            >
              {t('settings.clear')}
            </button>
          </div>
        </div>
      </div>

      {/* About */}
      <div className="bg-white rounded-xl border border-[hsl(var(--border))] p-6">
        <h2 className="text-lg font-semibold text-[hsl(var(--foreground))] flex items-center gap-2 mb-4">
          <Info className="w-5 h-5 text-[hsl(217,91%,60%)]" />
          {t('settings.about')}
        </h2>
        <div className="space-y-2 text-sm text-[hsl(var(--foreground-muted))]">
          <p>{t('settings.version')}</p>
          <p>{t('settings.features')}：</p>
          <ul className="list-disc list-inside space-y-1 ml-4">
            <li>{t('settings.features')}</li>
            <li>{t('settings.features')}</li>
            <li>{t('settings.features')}</li>
            <li>{t('settings.features')}</li>
          </ul>
        </div>
      </div>

      {/* Clear Confirm Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6 animate-slide-up">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">{t('settings.confirmClear')}</h3>
              <p className="text-sm text-[hsl(var(--foreground-muted))]">{t('settings.clearWarning')}</p>
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 border border-[hsl(var(--border))] rounded-lg hover:bg-[hsl(var(--background-secondary))] transition-colors"
              >
                {t('settings.cancel')}
              </button>
              <button
                onClick={handleClearAll}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors"
              >
                {t('settings.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 animate-slide-up ${
          toast.type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
        }`}>
          {toast.type === 'success' ? <CheckCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}