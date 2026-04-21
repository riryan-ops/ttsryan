/**
 * 飞书连接状态组件
 * 显示与飞书多维表格的连接状态
 */
import { useState, useEffect, useCallback } from 'react';
import { CheckCircle, XCircle, Loader2, Database, AlertTriangle } from 'lucide-react';
import { feishuAPI } from '../services/feishu';

type ConnectionStatus = 'checking' | 'connected' | 'disconnected' | 'not_configured' | 'error';

export function FeishuConnectionStatus() {
  const [status, setStatus] = useState<ConnectionStatus>('checking');
  const [message, setMessage] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const checkConnection = useCallback(async () => {
    const config = feishuAPI.getConfig();
    if (!config) {
      setStatus('not_configured');
      setMessage('未配置飞书API，请前往设置页面配置');
      return;
    }

    setIsRefreshing(true);
    setStatus('checking');
    
    // 添加超时处理，防止无限加载
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('连接超时，请检查网络或稍后重试')), 10000);
    });

    try {
      const result = await Promise.race([
        feishuAPI.testConnection(),
        timeoutPromise
      ]);
      
      if (result.success) {
        setStatus('connected');
        setMessage('已连接到飞书多维表格');
      } else {
        setStatus('error');
        setMessage(result.message || '连接失败');
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : '连接错误';
      setStatus('disconnected');
      setMessage(errorMsg);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // 只在组件挂载时执行一次
    checkConnection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getStatusIcon = () => {
    switch (status) {
      case 'connected':
        return <CheckCircle className="w-5 h-5 text-[hsl(158,64%,52%)]" />;
      case 'disconnected':
      case 'error':
        return <XCircle className="w-5 h-5 text-[hsl(0,84%,60%)]" />;
      case 'checking':
        return <Loader2 className="w-5 h-5 text-[hsl(217,91%,60%)] animate-spin" />;
      case 'not_configured':
        return <Database className="w-5 h-5 text-[hsl(var(--foreground-muted))]" />;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'connected':
        return 'bg-[hsl(158,64%,52%)]/10 border-[hsl(158,64%,52%)]/30';
      case 'disconnected':
      case 'error':
        return 'bg-[hsl(0,84%,60%)]/10 border-[hsl(0,84%,60%)]/30';
      case 'checking':
        return 'bg-[hsl(217,91%,60%)]/10 border-[hsl(217,91%,60%)]/30';
      case 'not_configured':
        return 'bg-[hsl(38,92%,50%)]/10 border-[hsl(38,92%,50%)]/30';
    }
  };

  const getStatusTextColor = () => {
    switch (status) {
      case 'connected':
        return 'text-[hsl(158,64%,52%)]';
      case 'disconnected':
      case 'error':
        return 'text-[hsl(0,84%,60%)]';
      case 'checking':
        return 'text-[hsl(217,91%,60%)]';
      case 'not_configured':
        return 'text-[hsl(38,92%,50%)]';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'connected':
        return '连接正常';
      case 'disconnected':
        return '连接断开';
      case 'error':
        return '连接错误';
      case 'checking':
        return '检测中...';
      case 'not_configured':
        return '未配置';
    }
  };

  return (
    <div 
      className={`flex items-center gap-3 px-4 py-3 rounded-lg border ${getStatusColor()} cursor-pointer transition-all hover:opacity-80`}
      onClick={!isRefreshing ? checkConnection : undefined}
      title="点击重新检测连接状态"
    >
      {getStatusIcon()}
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${getStatusTextColor()}`}>
          {getStatusText()}
        </p>
        <p className="text-xs text-[hsl(var(--foreground-muted))] truncate">{message}</p>
      </div>
      {status === 'error' && (
        <AlertTriangle className="w-4 h-4 text-[hsl(0,84%,60%)] flex-shrink-0" />
      )}
    </div>
  );
}