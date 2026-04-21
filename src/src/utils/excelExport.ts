/**
 * Excel导出工具模块
 * 提供商家和产品数据导出为CSV/Excel格式的功能
 */

import type { Registration, Merchant, Product } from '../types';

// 导出数据类型
export interface ExportData {
  merchants: Merchant[];
  registrations: Registration[];
}

// 中文表头映射
const MERCHANT_HEADERS_ZH = {
  id: '商家ID',
  shopId: '店铺ID',
  shopName: '店铺名称',
  companyName: '公司名称',
  contactName: '联系人姓名',
  contactPhone: '联系电话',
  contactEmail: '联系邮箱',
  region: '所属地区',
  industry: '所属行业',
  status: '商家状态',
  registrationCount: '报名次数',
  createdAt: '创建时间',
  updatedAt: '更新时间',
};

const PRODUCT_HEADERS_ZH = {
  productId: '产品ID',
  productName: '产品名称',
  productDescription: '产品描述',
  sampleCount: '样品数量',
  eventName: '活动名称',
  shopName: '店铺名称',
  companyName: '公司名称',
  contactName: '联系人',
  contactPhone: '联系电话',
  contactEmail: '联系邮箱',
  region: '所属地区',
  industry: '所属行业',
  registrationStatus: '报名状态',
  reviewNotes: '审批备注',
  createdAt: '报名时间',
};

const REGION_NAMES: Record<string, string> = {
  PL: '波兰 (Poland)',
  NL: '荷兰 (Netherlands)',
  BE: '比利时 (Belgium)',
  CZ: '捷克共和国 (Czech Republic)',
  AT: '奥地利 (Austria)',
  GR: '希腊 (Greece)',
  PT: '葡萄牙 (Portugal)',
  HU: '匈牙利 (Hungary)',
};

const INDUSTRY_NAMES: Record<string, string> = {
  beauty: '美妆 (Beauty)',
  fashion: '时尚 (Fashion)',
  FMCG: '快消品 (FMCG)',
  home_living: '家居生活 (Home Living)',
  electronics: '电子数码 (Electronics)',
};

const STATUS_NAMES: Record<string, string> = {
  active: '活跃',
  pending: '待审核',
  inactive: '已拒绝',
  approved: '已通过',
  rejected: '已拒绝',
};

/**
 * 将数据转换为CSV格式
 */
function convertToCSV(headers: string[], rows: (string | number)[][]): string {
  const escapeCell = (cell: string | number): string => {
    const str = String(cell);
    // 如果包含逗号、引号或换行符，需要用引号包裹并转义内部引号
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = headers.map(escapeCell).join(',');
  const dataLines = rows.map(row => row.map(escapeCell).join(','));
  
  return [headerLine, ...dataLines].join('\n');
}

/**
 * 添加BOM标记以支持中文显示
 */
function addBOM(content: string): string {
  return '\uFEFF' + content;
}

/**
 * 触发文件下载
 */
function downloadFile(content: string, filename: string, mimeType: string = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * 格式化时间戳
 */
function formatTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * 导出商家信息为CSV
 */
export function exportMerchantsToCSV(merchants: Merchant[]): void {
  if (merchants.length === 0) {
    alert('没有可导出的商家数据');
    return;
  }

  const headers = Object.values(MERCHANT_HEADERS_ZH);
  const rows = merchants.map(m => [
    m.id,
    m.shopId,
    m.shopName,
    m.companyName,
    m.contactName,
    m.contactPhone,
    m.contactEmail,
    REGION_NAMES[m.region] || m.region,
    INDUSTRY_NAMES[m.industry] || m.industry,
    STATUS_NAMES[m.status] || m.status,
    m.registrationCount,
    formatTimestamp(m.createdAt),
    formatTimestamp(m.updatedAt),
  ]);

  const csv = addBOM(convertToCSV(headers, rows));
  const filename = `商家信息_${new Date().toISOString().split('T')[0]}.csv`;
  downloadFile(csv, filename);
}

/**
 * 导出产品信息为CSV（包含关联的商家和报名信息）
 */
export function exportProductsToCSV(registrations: Registration[]): void {
  // 扁平化所有产品数据
  const productRows: (string | number)[][] = [];
  
  registrations.forEach(reg => {
    reg.products.forEach((product, index) => {
      productRows.push([
        `${reg.id}_${index}`,
        product.name,
        product.description,
        product.sampleCount,
        reg.eventName,
        reg.shopName,
        reg.companyName,
        reg.contactName,
        reg.contactPhone,
        reg.contactEmail,
        REGION_NAMES[reg.region] || reg.region,
        INDUSTRY_NAMES[reg.industry] || reg.industry,
        STATUS_NAMES[reg.status] || reg.status,
        reg.reviewNotes || '',
        formatTimestamp(reg.createdAt),
      ]);
    });
  });

  if (productRows.length === 0) {
    alert('没有可导出的产品数据');
    return;
  }

  const headers = Object.values(PRODUCT_HEADERS_ZH);
  const csv = addBOM(convertToCSV(headers, productRows));
  const filename = `产品信息_${new Date().toISOString().split('T')[0]}.csv`;
  downloadFile(csv, filename);
}

/**
 * 导出汇总数据（商家+产品）
 */
export function exportAllData(merchants: Merchant[], registrations: Registration[]): void {
  // 创建商家-产品关联数据
  const combinedRows: (string | number)[][] = [];
  
  registrations.forEach(reg => {
    const merchant = merchants.find(m => m.id === reg.merchantId);
    
    reg.products.forEach((product, index) => {
      combinedRows.push([
        merchant?.shopId || reg.shopId,
        merchant?.shopName || reg.shopName,
        merchant?.companyName || reg.companyName,
        merchant?.contactName || reg.contactName,
        merchant?.contactPhone || reg.contactPhone,
        merchant?.contactEmail || reg.contactEmail,
        REGION_NAMES[merchant?.region || reg.region] || (merchant?.region || reg.region),
        INDUSTRY_NAMES[merchant?.industry || reg.industry] || (merchant?.industry || reg.industry),
        STATUS_NAMES[merchant?.status || 'pending'] || '待审核',
        reg.eventName,
        product.name,
        product.description,
        product.sampleCount,
        STATUS_NAMES[reg.status] || reg.status,
        reg.reviewNotes || '',
        formatTimestamp(reg.createdAt),
      ]);
    });
  });

  if (combinedRows.length === 0) {
    alert('没有可导出的数据');
    return;
  }

  const headers = [
    '店铺ID', '店铺名称', '公司名称', '联系人', '联系电话', '联系邮箱',
    '所属地区', '所属行业', '商家状态', '活动名称', '产品名称', '产品描述',
    '样品数量', '报名状态', '审批备注', '报名时间'
  ];

  const csv = addBOM(convertToCSV(headers, combinedRows));
  const filename = `商家产品汇总_${new Date().toISOString().split('T')[0]}.csv`;
  downloadFile(csv, filename);
}
