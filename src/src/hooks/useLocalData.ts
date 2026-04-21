/**
 * 本地数据管理Hook
 * 使用localStorage实现数据持久化，无需后端API
 */
import { useState, useEffect, useCallback } from 'react';
import type { Event, Merchant, Registration, RegistrationStatus } from '../types';
import { STORAGE_KEYS } from '../types';

export { STORAGE_KEYS };

// 生成唯一ID
const generateId = () => Math.random().toString(36).substring(2, 15);

// 初始化示例数据
const initSampleData = () => {
  const now = Date.now();
  const events: Event[] = [
    {
      id: generateId(),
      name: '2024 Q1 EU8选品会',
      description: '面向东南亚市场的春季选品活动',
      region: 'UK',
      startDate: now + 7 * 24 * 60 * 60 * 1000,
      endDate: now + 10 * 24 * 60 * 60 * 1000,
      deadline: now + 5 * 24 * 60 * 60 * 1000,
      totalSlots: 170,
      filledSlots: 0,
      status: 'upcoming',
      docLink: '',
      shippingGuideLink: '',
      createdAt: now,
      updatedAt: now,
    }
  ];
  localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(events));
};

// 通用数据操作Hook
function useLocalStorage<T>(key: string, initialValue: T) {
  const [data, setData] = useState<T>(initialValue);
  const [isLoading, setIsLoading] = useState(true);

  // 从localStorage读取数据的函数
  const loadData = useCallback(() => {
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        setData(JSON.parse(stored));
      } catch {
        setData(initialValue);
      }
    } else {
      // 首次使用，初始化示例数据
      if (key === STORAGE_KEYS.EVENTS) {
        initSampleData();
        const sampleEvents = localStorage.getItem(key);
        if (sampleEvents) setData(JSON.parse(sampleEvents));
      }
    }
  }, [key, initialValue]);

  useEffect(() => {
    loadData();
    setIsLoading(false);
  }, [loadData]);

  // 监听storage事件，当其他页面/标签页修改数据时自动刷新
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === key) {
        loadData();
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [key, loadData]);

  // 监听自定义事件，当同页面组件修改数据时自动刷新
  useEffect(() => {
    const handleCustomUpdate = (e: CustomEvent) => {
      loadData();
    };
    window.addEventListener('registration-updated', handleCustomUpdate as EventListener);
    window.addEventListener('merchant-updated', handleCustomUpdate as EventListener);
    // 监听页面获得焦点事件，切换回页面时刷新数据
    const handleFocus = () => {
      loadData();
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('registration-updated', handleCustomUpdate as EventListener);
      window.removeEventListener('merchant-updated', handleCustomUpdate as EventListener);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadData]);

  const saveData = useCallback((newData: T | ((prev: T) => T)) => {
    setData(prev => {
      const updated = typeof newData === 'function' ? (newData as (prev: T) => T)(prev) : newData;
      localStorage.setItem(key, JSON.stringify(updated));
      return updated;
    });
  }, [key]);

  const refetch = useCallback(() => {
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        setData(JSON.parse(stored));
      } catch {
        console.error('Failed to parse stored data');
      }
    }
  }, [key]);

  return { data, setData: saveData, isLoading, refetch };
}

// 活动数据Hook
export function useEvents() {
  const { data, setData, isLoading, refetch } = useLocalStorage<Event[]>(STORAGE_KEYS.EVENTS, []);

  const createEvent = useCallback((eventData: Omit<Event, 'id' | 'createdAt' | 'updatedAt' | 'filledSlots'>) => {
    const now = Date.now();
    const newEvent: Event = {
      ...eventData,
      id: generateId(),
      filledSlots: 0,
      createdAt: now,
      updatedAt: now,
    };
    setData(prev => [...prev, newEvent]);
    return newEvent;
  }, [setData]);

  const updateEvent = useCallback((id: string, updates: Partial<Event>) => {
    setData(prev => prev.map(e => 
      e.id === id ? { ...e, ...updates, updatedAt: Date.now() } : e
    ));
  }, [setData]);

  const deleteEvent = useCallback((id: string) => {
    setData(prev => prev.filter(e => e.id !== id));
  }, [setData]);

  return { data, isLoading, refetch, createEvent, updateEvent, deleteEvent };
}

// 商家数据Hook
export function useMerchants() {
  const { data, setData, isLoading, refetch } = useLocalStorage<Merchant[]>(STORAGE_KEYS.MERCHANTS, []);

  // 强制从localStorage重新加载数据
  const forceReload = useCallback(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.MERCHANTS);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setData(parsed);
        return parsed;
      } catch (e) {
        console.error('Failed to parse merchants:', e);
      }
    }
    return [];
  }, [setData]);

  const createMerchant = useCallback((merchantData: Omit<Merchant, 'id' | 'createdAt' | 'updatedAt' | 'registrationCount'>) => {
    const now = Date.now();
    const newMerchant: Merchant = {
      ...merchantData,
      id: generateId(),
      registrationCount: 1, // 新商家创建时初始报名次数为1
      createdAt: now,
      updatedAt: now,
    };
    setData(prev => {
      const updated = [...prev, newMerchant];
      localStorage.setItem(STORAGE_KEYS.MERCHANTS, JSON.stringify(updated));
      return updated;
    });
    return newMerchant;
  }, [setData]);

  const updateMerchant = useCallback((id: string, updates: Partial<Merchant>) => {
    setData(prev => prev.map(m => 
      m.id === id ? { ...m, ...updates, updatedAt: Date.now() } : m
    ));
  }, [setData]);

  const deleteMerchant = useCallback((id: string) => {
    setData(prev => prev.filter(m => m.id !== id));
  }, [setData]);

  const getMerchantById = useCallback((id: string) => {
    return data.find(m => m.id === id);
  }, [data]);

  return { data, isLoading, refetch, forceReload, createMerchant, updateMerchant, deleteMerchant, getMerchantById };
}

// 报名数据Hook
export function useRegistrations() {
  const { data, setData, isLoading, refetch } = useLocalStorage<Registration[]>(STORAGE_KEYS.REGISTRATIONS, []);

  // 强制从localStorage重新加载数据
  const forceReload = useCallback(() => {
    const stored = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setData(parsed);
        return parsed;
      } catch (e) {
        console.error('Failed to parse registrations:', e);
      }
    }
    return [];
  }, [setData]);

  const createRegistration = useCallback((registrationData: Omit<Registration, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'notificationSent'>) => {
    const now = Date.now();
    const newRegistration: Registration = {
      ...registrationData,
      id: generateId(),
      status: 'pending',
      notificationSent: false,
      createdAt: now,
      updatedAt: now,
    };
    // 直接写入localStorage确保数据保存
    const existingData = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
    const currentRegs = existingData ? JSON.parse(existingData) : [];
    const updated = [...currentRegs, newRegistration];
    localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(updated));
    // 同步更新state
    setData(updated);
    return newRegistration;
  }, [setData]);

  const updateRegistration = useCallback((id: string, updates: Partial<Registration>) => {
    const existingData = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
    if (!existingData) return;
    const regs = JSON.parse(existingData);
    const updated = regs.map((r: Registration) => 
      r.id === id ? { ...r, ...updates, updatedAt: Date.now() } : r
    );
    localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(updated));
    setData(updated);
  }, [setData]);

  const reviewRegistration = useCallback((id: string, status: RegistrationStatus, notes?: string, reviewedBy?: string) => {
    setData(prev => prev.map(r => 
      r.id === id ? { 
        ...r, 
        status, 
        reviewNotes: notes,
        reviewedBy,
        reviewedAt: Date.now(),
        updatedAt: Date.now() 
      } : r
    ));
  }, [setData]);

  const deleteRegistration = useCallback((id: string) => {
    const existingData = localStorage.getItem(STORAGE_KEYS.REGISTRATIONS);
    if (!existingData) return;
    const regs = JSON.parse(existingData);
    const updated = regs.filter((r: Registration) => r.id !== id);
    localStorage.setItem(STORAGE_KEYS.REGISTRATIONS, JSON.stringify(updated));
    setData(updated);
  }, [setData]);

  const getByEventId = useCallback((eventId: string) => {
    return data.filter(r => r.eventId === eventId);
  }, [data]);

  const getByMerchantId = useCallback((merchantId: string) => {
    return data.filter(r => r.merchantId === merchantId);
  }, [data]);

  return { 
    data, 
    isLoading, 
    refetch, 
    forceReload,
    createRegistration, 
    reviewRegistration, 
    deleteRegistration,
    getByEventId,
    getByMerchantId
  };
}

// 审批统计Hook
export function useApprovalStats() {
  const { data: registrations } = useRegistrations();
  const { data: events } = useEvents();

  const total = registrations.length;
  const pending = registrations.filter(r => r.status === 'pending').length;
  const approved = registrations.filter(r => r.status === 'approved').length;
  const rejected = registrations.filter(r => r.status === 'rejected').length;

  // 按地区统计
  const byRegion: Record<string, { approved: number; pending: number; rejected: number }> = {};
  registrations.forEach(reg => {
    const region = reg.region;
    if (!byRegion[region]) {
      byRegion[region] = { approved: 0, pending: 0, rejected: 0 };
    }
    byRegion[region][reg.status]++;
  });

  // 按活动统计
  const byEvent: Record<string, { pending: number; approved: number; rejected: number; totalSlots: number; filledSlots: number }> = {};
  events.forEach(event => {
    const eventRegs = registrations.filter(r => r.eventId === event.id);
    byEvent[event.id] = {
      pending: eventRegs.filter(r => r.status === 'pending').length,
      approved: eventRegs.filter(r => r.status === 'approved').length,
      rejected: eventRegs.filter(r => r.status === 'rejected').length,
      totalSlots: event.totalSlots,
      filledSlots: event.filledSlots,
    };
  });

  return { total, pending, approved, rejected, byRegion, byEvent };
}