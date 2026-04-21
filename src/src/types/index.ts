/**
 * 类型定义模块
 * 定义应用内所有数据类型和枚举
 */

// 活动状态
export type EventStatus = 'upcoming' | 'active' | 'completed';

// 审批状态
export type RegistrationStatus = 'pending' | 'approved' | 'rejected';

// 商家状态
export type MerchantStatus = 'active' | 'pending' | 'inactive';

// 地区/市场 - 欧洲八国 + 扩展国家
export type Region = 'UK' | 'DE' | 'FR' | 'IT' | 'ES' | 'NL' | 'BE' | 'PL' | 'CZ' | 'AT' | 'GR' | 'PT' | 'HU' | 'Other';

// 行业分类
export type Industry = 'beauty' | 'fashion' | 'FMCG' | 'home_living' | 'electronics';

// 活动数据
export interface Event {
  id: string;
  name: string;                    // 活动名称
  description?: string;            // 活动描述
  region: Region;                  // 目标市场
  startDate: number;               // 开始日期
  endDate: number;                 // 结束日期
  deadline: number;                // 报名截止
  totalSlots: number;              // 总名额
  filledSlots: number;             // 已报名名额
  status: EventStatus;
  docLink?: string;                // 活动文档链接
  shippingGuideLink?: string;      // 发货指南链接
  // 飞书表单相关
  feishuFormId?: string;           // 飞书表单ID
  feishuFormUrl?: string;          // 飞书表单公共访问链接
  feishuFormShareUrl?: string;     // 飞书表单分享链接
  createdAt: number;
  updatedAt: number;
}

// 产品信息
export interface Product {
  id: string;
  name: string;                    // 产品名称
  description: string;             // 产品描述
  sampleCount: number;             // 样品数量
}

// 商家数据
export interface Merchant {
  id: string;
  shopId: string;                  // 店铺ID
  shopName: string;                // 店铺名称
  companyName: string;             // 公司名称
  contactName: string;             // 联系人
  contactPhone: string;            // 联系电话
  contactEmail: string;            // 邮箱
  region: Region;                  // 所属地区
  address?: string;                // 地址
  industry: Industry;              // 行业
  status: MerchantStatus;
  registrationCount: number;       // 报名次数
  createdAt: number;
  updatedAt: number;
}

// 产品/报名信息
export interface Registration {
  id: string;
  eventId: string;                 // 活动ID
  eventName: string;               // 活动名称
  merchantId: string;              // 商家ID
  shopId: string;                  // 店铺ID
  shopName: string;                // 店铺名称
  companyName: string;             // 公司名称
  contactName: string;             // 联系人
  contactPhone: string;            // 联系电话
  contactEmail: string;            // 邮箱
  region: Region;                  // 地区
  industry: Industry;              // 行业
  
  // 产品信息（支持多个）
  products: Product[];             // 产品列表
  
  // 审批信息
  status: RegistrationStatus;
  reviewNotes?: string;            // 审批备注
  reviewedBy?: string;             // 审批人
  reviewedAt?: number;             // 审批时间
  
  // 通知状态
  notificationSent: boolean;       // 是否已发送结果通知
  
  // 飞书表单同步信息
  feishuResponseId?: string;       // 飞书回复ID（用于去重）
  feishuUserName?: string;         // 飞书用户名称
  feishuSubmitTime?: string;       // 飞书提交时间
  
  createdAt: number;
  updatedAt: number;
}

// 审批统计
export interface ApprovalStats {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
  byRegion: Record<Region, { pending: number; approved: number; rejected: number }>;
  byEvent: Record<string, { pending: number; approved: number; rejected: number; totalSlots: number; filledSlots: number }>;
}

// 本地存储键名
export const STORAGE_KEYS = {
  EVENTS: 'matchmaking_events',
  MERCHANTS: 'matchmaking_merchants',
  REGISTRATIONS: 'matchmaking_registrations',
  SETTINGS: 'matchmaking_settings',
  LANG: 'matchmaking_language',
} as const;

// 语言类型
export type Language = 'zh' | 'en';