/**
 * 飞书数据Hook模块
 * 提供React组件中访问飞书多维表格数据的便捷方式
 */
import { useState, useEffect, useCallback } from 'react';
import { 
  feishuAPI, 
  TABLE_IDS, 
  BitableRecord, 
  EventRecord, 
  MerchantRecord, 
  RegistrationRecord,
  RecordsResponse
} from '../services/feishu';

// 通用数据加载状态
export interface DataState<T> {
  data: T[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

// 配置状态
export interface ConfigState {
  config: {
    appId: string;
    appSecret: string;
    baseToken: string;
    eventsTableId: string;
    merchantsTableId: string;
    registrationsTableId: string;
  } | null;
  isConfigured: boolean;
  isValid: boolean;
  saveConfig: (config: { appId: string; appSecret: string; baseToken: string }) => Promise<boolean>;
  testConnection: () => Promise<boolean>;
  getTables: () => Promise<{ table_id: string; name: string; revision: number }[]>;
  updateTableIds: (tableIds: { eventsTableId?: string; merchantsTableId?: string; registrationsTableId?: string }) => void;
}

// 初始化时加载配置
feishuAPI.getConfig();

/**
 * 使用飞书配置的Hook
 */
export function useFeishuConfig(): ConfigState {
  const [config, setConfig] = useState<ConfigState['config']>(null);
  const [isConfigured, setIsConfigured] = useState(false);
  const [isValid, setIsValid] = useState(false);

  // 加载本地配置
  useEffect(() => {
    const saved = localStorage.getItem('feishu_config');
    const tables = localStorage.getItem('feishu_tables');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const tableIds = tables ? JSON.parse(tables) : {};
        const fullConfig = {
          ...parsed,
          eventsTableId: tableIds.eventsTableId || TABLE_IDS.EVENTS,
          merchantsTableId: tableIds.merchantsTableId || TABLE_IDS.MERCHANTS,
          registrationsTableId: tableIds.registrationsTableId || TABLE_IDS.REGISTRATIONS,
        };
        setConfig(fullConfig);
        setIsConfigured(true);
        feishuAPI.init(parsed);
      } catch (error) {
        console.error('加载配置失败:', error);
        setIsConfigured(false);
      }
    }
  }, []);

  /**
   * 保存配置
   */
  const saveConfig = useCallback(async (newConfig: { appId: string; appSecret: string; baseToken: string }): Promise<boolean> => {
    try {
      feishuAPI.saveConfig(newConfig);
      
      // 测试连接
      const result = await feishuAPI.testConnection();
      if (result.success) {
        const fullConfig = {
          ...newConfig,
          eventsTableId: TABLE_IDS.EVENTS,
          merchantsTableId: TABLE_IDS.MERCHANTS,
          registrationsTableId: TABLE_IDS.REGISTRATIONS,
        };
        setConfig(fullConfig);
        setIsConfigured(true);
        setIsValid(true);
        return true;
      } else {
        setIsValid(false);
        throw new Error(result.message);
      }
    } catch (error) {
      console.error('保存配置失败:', error);
      setIsValid(false);
      throw error;
    }
  }, []);

  /**
   * 测试连接
   */
  const testConnection = useCallback(async (): Promise<boolean> => {
    const result = await feishuAPI.testConnection();
    setIsValid(result.success);
    return result.success;
  }, []);

  /**
   * 获取表格列表
   */
  const getTables = useCallback(async () => {
    return await feishuAPI.getTables();
  }, []);

  /**
   * 更新表格ID
   */
  const updateTableIds = useCallback((tableIds: { eventsTableId?: string; merchantsTableId?: string; registrationsTableId?: string }) => {
    const current = localStorage.getItem('feishu_tables');
    const parsed = current ? JSON.parse(current) : {};
    const updated = { ...parsed, ...tableIds };
    localStorage.setItem('feishu_tables', JSON.stringify(updated));
    
    setConfig(prev => prev ? { ...prev, ...tableIds } : null);
  }, []);

  return {
    config,
    isConfigured,
    isValid,
    saveConfig,
    testConnection,
    getTables,
    updateTableIds,
  };
}

/**
 * 使用活动数据的Hook
 */
export function useEventsData(): DataState<EventRecord> {
  const [data, setData] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      const tableId = tableIds.eventsTableId || TABLE_IDS.EVENTS;
      
      const result = await feishuAPI.getRecords<EventRecord>(tableId);
      // 保留record_id用于后续操作
      setData(result.items.map(item => ({
        ...item.fields,
        record_id: item.record_id,
      })));
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '获取数据失败';
      setError(errorMsg);
      console.error('获取活动数据失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

/**
 * 使用商家数据的Hook
 */
export function useMerchantsData(): DataState<MerchantRecord> {
  const [data, setData] = useState<MerchantRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      const tableId = tableIds.merchantsTableId || TABLE_IDS.MERCHANTS;
      
      const result = await feishuAPI.getRecords<MerchantRecord>(tableId);
      setData(result.items.map(item => ({
        ...item.fields,
        record_id: item.record_id,
      })));
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '获取数据失败';
      setError(errorMsg);
      console.error('获取商家数据失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

/**
 * 使用报名数据的Hook
 */
export function useRegistrationsData(eventId?: string): DataState<RegistrationRecord> {
  const [data, setData] = useState<RegistrationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      const tableId = tableIds.registrationsTableId || TABLE_IDS.REGISTRATIONS;
      
      const params: { filter?: string } = {};
      if (eventId) {
        params.filter = `CurrentValue.[活动ID] = "${eventId}"`;
      }
      
      const result = await feishuAPI.getRecords<RegistrationRecord>(tableId, params);
      setData(result.items.map(item => ({
        ...item.fields,
        record_id: item.record_id,
      })));
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '获取数据失败';
      setError(errorMsg);
      console.error('获取报名数据失败:', err);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading, error, refetch: fetchData };
}

/**
 * 创建活动的Hook
 */
export function useCreateEvent() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createEvent = useCallback(async (eventData: Omit<EventRecord, '已报名人数' | 'record_id'>): Promise<boolean> => {
    setLoading(true);
    setError(null);
    
    try {
      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      const tableId = tableIds.eventsTableId || TABLE_IDS.EVENTS;
      
      await feishuAPI.createRecord<EventRecord>(tableId, {
        ...eventData,
        已报名人数: 0,
      });
      return true;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '创建活动失败';
      setError(errorMsg);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { createEvent, loading, error };
}

/**
 * 创建商家的Hook
 */
export function useCreateMerchant() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createMerchant = useCallback(async (merchantData: Omit<MerchantRecord, '报名次数' | '最后联系时间' | 'record_id'>): Promise<boolean> => {
    setLoading(true);
    setError(null);
    
    try {
      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      const tableId = tableIds.merchantsTableId || TABLE_IDS.MERCHANTS;
      
      await feishuAPI.createRecord<MerchantRecord>(tableId, {
        ...merchantData,
        报名次数: 0,
        最后联系时间: Date.now(),
      });
      return true;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '创建商家失败';
      setError(errorMsg);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { createMerchant, loading, error };
}

/**
 * 提交报名的Hook
 */
export function useSubmitRegistration() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitRegistration = useCallback(async (registration: Omit<RegistrationRecord, '报名时间' | '状态' | 'record_id'>): Promise<boolean> => {
    setLoading(true);
    setError(null);
    
    try {
      const tables = localStorage.getItem('feishu_tables');
      const tableIds = tables ? JSON.parse(tables) : {};
      const tableId = tableIds.registrationsTableId || TABLE_IDS.REGISTRATIONS;
      
      await feishuAPI.createRecord<RegistrationRecord>(tableId, {
        ...registration,
        报名时间: Date.now(),
        状态: 'pending',
      });
      return true;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '提交报名失败';
      setError(errorMsg);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return { submitRegistration, loading, error };
}