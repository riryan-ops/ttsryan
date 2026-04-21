/**
 * 飞书API服务模块
 * 提供与飞书开放平台API的交互功能，包括多维表格数据的CRUD操作
 */

// 飞书API配置类型
export interface FeishuConfig {
  appId: string;
  appSecret: string;
  baseToken: string;
}

// 多维表格记录类型
export interface BitableRecord<T = unknown> {
  record_id: string;
  fields: T;
  created_time?: string;
  updated_time?: string;
}

// API响应类型
interface ApiResponse<T> {
  code: number;
  msg: string;
  data?: T;
}

// 租户访问令牌响应
interface TenantTokenResponse {
  tenant_access_token: string;
  expire: number;
}

// App访问令牌响应
interface AppTokenResponse {
  app_access_token: string;
  expire: number;
}

// 记录列表响应
export interface RecordsResponse<T> {
  items: BitableRecord<T>[];
  has_more: boolean;
  total: number;
}

// 错误信息映射
const ERROR_MESSAGES: Record<number, string> = {
  0: '成功',
  10014: 'App Secret 无效，请检查：1) App ID 和 App Secret 是否匹配 2) 应用是否已发布 3) 是否在该平台创建的应用(国内飞书 vs 新加坡Lark)',
  99991661: '访问令牌无效或已过期',
  99991663: '应用没有访问权限',
  99991664: 'IP白名单限制',
  1254030: '多维表格不存在或无权访问',
  1254029: '表格不存在或无权访问',
  1254031: '记录不存在',
  1254032: '字段不存在',
  1254033: '数据格式错误',
  1254034: '必填字段为空',
  1254035: '字段值格式错误',
  99991668: '应用未发布或权限未审核通过',
  99991665: '请求频率超限',
  99991669: 'App Secret 无效，请检查 App ID 和 App Secret 是否匹配',
  100016500: 'App Secret 无效或已过期，请检查配置',
  99991666: 'App ID 无效，请检查 App ID 是否正确',
  99991671: 'App 不存在，请检查 App ID 是否正确',
};

// API 域名配置
const API_ENDPOINTS = {
  feishu: 'https://open.feishu.cn',      // 国内版飞书
  lark: 'https://open.larksuite.com',    // 国际版 Lark
  larksg: 'https://open.larkoffice.com', // 新加坡版 Lark (bytedance.sg.larkoffice.com)
};

// CORS错误提示
const CORS_ERROR_MESSAGE = '浏览器跨域限制：请确保飞书应用已正确配置，建议使用代理服务器或后端转发请求。';

/**
 * 获取友好的错误信息
 */
function getErrorMessage(code: number, defaultMsg: string): string {
  return ERROR_MESSAGES[code] || defaultMsg || `错误码: ${code}`;
}

/**
 * 飞书API客户端类
 */
class FeishuAPIClient {
  private config: FeishuConfig | null = null;
  private tenantToken: string | null = null;
  private tokenExpireTime: number = 0;
  private lastError: string | null = null;

  /**
   * 初始化配置
   */
  init(config: FeishuConfig): void {
    this.config = config;
    this.lastError = null;
    // 从localStorage加载token缓存
    const cached = localStorage.getItem('feishu_token_cache');
    if (cached) {
      try {
        const { token, expireAt } = JSON.parse(cached);
        if (Date.now() < expireAt) {
          this.tenantToken = token;
          this.tokenExpireTime = expireAt;
        }
      } catch {
        localStorage.removeItem('feishu_token_cache');
      }
    }
  }

  /**
   * 获取最后错误信息
   */
  getLastError(): string | null {
    return this.lastError;
  }

  /**
   * 获取当前配置
   */
  getConfig(): FeishuConfig | null {
    if (!this.config) {
      const saved = localStorage.getItem('feishu_config');
      if (saved) {
        try {
          this.config = JSON.parse(saved);
        } catch {
          return null;
        }
      }
    }
    return this.config;
  }

  /**
   * 保存配置到本地存储
   */
  saveConfig(config: FeishuConfig): void {
    this.config = config;
    localStorage.setItem('feishu_config', JSON.stringify(config));
    // 清除旧的token缓存，确保使用新配置重新获取
    this.tenantToken = null;
    this.tokenExpireTime = 0;
    localStorage.removeItem('feishu_token_cache');
  }

  /**
   * 清除配置
   */
  clearConfig(): void {
    this.config = null;
    this.tenantToken = null;
    this.tokenExpireTime = 0;
    localStorage.removeItem('feishu_config');
    localStorage.removeItem('feishu_token_cache');
    localStorage.removeItem('feishu_tables');
  }

  /**
   * 根据 baseToken 判断使用哪个 API 端点
   */
  private getApiEndpoint(): string {
    if (!this.config) return API_ENDPOINTS.feishu;
    
    const baseToken = this.config.baseToken;
    
    // 新加坡版 Lark (bytedance.sg.larkoffice.com / larkoffice.com)
    // Base token 特征：
    // 1. 不以 basc 开头（国内版飞书以 basc 开头）
    // 2. 长度通常较短（< 30）
    // 3. 格式如: E655beok3aDm2YsG96tlhpoKgWf
    if (!baseToken.startsWith('basc') && baseToken.length < 30) {
      console.log('[FeishuAPI] 检测到新加坡版 Lark Base Token:', baseToken);
      return API_ENDPOINTS.larksg;
    }
    
    // 国际版 Lark (larksuite.com)
    if (baseToken.startsWith('basc') && baseToken.includes('lark')) {
      console.log('[FeishuAPI] 检测到国际版 Lark Base Token:', baseToken);
      return API_ENDPOINTS.lark;
    }
    
    // 默认使用国内版飞书
    console.log('[FeishuAPI] 使用国内版飞书 API, Base Token:', baseToken);
    return API_ENDPOINTS.feishu;
  }

  /**
   * 获取当前使用的平台名称
   */
  getCurrentPlatform(): { endpoint: string; name: string } {
    const endpoint = this.getApiEndpoint();
    if (endpoint === API_ENDPOINTS.larksg) {
      return { endpoint, name: '新加坡版 Lark (open.larkoffice.com)' };
    }
    if (endpoint === API_ENDPOINTS.lark) {
      return { endpoint, name: '国际版 Lark (open.larksuite.com)' };
    }
    return { endpoint, name: '国内版飞书 (open.feishu.cn)' };
  }

  /**
   * 尝试使用指定端点获取访问令牌
   */
  private async tryGetToken(
    apiEndpoint: string,
    authType: 'tenant' | 'app'
  ): Promise<{ token: string; expire: number }> {
    if (!this.config) {
      throw new Error('飞书配置未初始化');
    }

    const url =
      authType === 'tenant'
        ? `${apiEndpoint}/open-apis/auth/v3/tenant_access_token/internal`
        : `${apiEndpoint}/open-apis/auth/v3/app_access_token/internal`;

    console.log(`[FeishuAPI] 尝试${authType === 'tenant' ? '租户' : '应用'}令牌端点:`, url);

    // 清理App ID和Secret，去除所有可能的隐藏字符
    const cleanAppId = this.config.appId.trim().replace(/[\s\u200B-\u200D\uFEFF]/g, '');
    const cleanAppSecret = this.config.appSecret.trim().replace(/[\s\u200B-\u200D\uFEFF]/g, '');

    const requestBody = {
      app_id: cleanAppId,
      app_secret: cleanAppSecret,
    };

    console.log('[FeishuAPI] 清理后App ID长度:', cleanAppId.length);
    console.log('[FeishuAPI] 清理后Secret长度:', cleanAppSecret.length);

    // 使用最简单的请求头配置
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    const responseText = await response.text();
    console.log('[FeishuAPI] 响应状态:', response.status);
    console.log('[FeishuAPI] 原始响应:', responseText);

    // 飞书 API 返回格式：{"code":0,"msg":"ok","tenant_access_token":"...","expire":7200}
    // token 直接在根级别，不在 data 字段中
    const result = JSON.parse(responseText) as {
      code: number;
      msg: string;
      tenant_access_token?: string;
      app_access_token?: string;
      expire: number;
    };

    if (result.code !== 0) {
      throw new Error(
        `错误码: ${result.code}, 消息: ${result.msg}`
      );
    }

    const token = authType === 'tenant' ? result.tenant_access_token : result.app_access_token;

    if (!token) {
      throw new Error('未获取到有效的访问令牌');
    }

    return { token, expire: result.expire || 7200 };
  }

  /**
   * 获取租户访问令牌（支持多平台自动适配）
   */
  async getTenantAccessToken(): Promise<string> {
    // 检查token是否仍有效（提前5分钟过期）
    if (this.tenantToken && Date.now() < this.tokenExpireTime - 5 * 60 * 1000) {
      return this.tenantToken;
    }

    if (!this.config) {
      throw new Error('飞书配置未初始化，请先在设置页面配置API信息');
    }

    const apiEndpoint = this.getApiEndpoint();
    const isLarkSG = apiEndpoint === API_ENDPOINTS.larksg;

    console.log('[FeishuAPI] =======================================');
    console.log('[FeishuAPI] 开始获取访问令牌');
    console.log('[FeishuAPI] API端点:', apiEndpoint);
    console.log('[FeishuAPI] 是否新加坡版:', isLarkSG);
    console.log('[FeishuAPI] App ID:', this.config.appId);
    console.log('[FeishuAPI] Base Token:', this.config.baseToken);
    console.log('[FeishuAPI] =======================================');

    let lastError = '';

    // 策略1: 对于新加坡版，先尝试应用令牌；国内版先尝试租户令牌
    const strategies: { authType: 'tenant' | 'app'; endpoint: string }[] = [];

    if (isLarkSG) {
      // 新加坡版：优先尝试app_access_token
      strategies.push({ authType: 'app', endpoint: apiEndpoint });
      strategies.push({ authType: 'tenant', endpoint: apiEndpoint });
    } else {
      // 国内版：优先尝试tenant_access_token
      strategies.push({ authType: 'tenant', endpoint: apiEndpoint });
      strategies.push({ authType: 'app', endpoint: apiEndpoint });
    }

    // 如果新加坡版失败，尝试国内版端点（可能是配置错误）
    if (isLarkSG) {
      strategies.push({ authType: 'tenant', endpoint: API_ENDPOINTS.feishu });
      strategies.push({ authType: 'app', endpoint: API_ENDPOINTS.feishu });
    }

    for (const strategy of strategies) {
      try {
        console.log(`[FeishuAPI] 尝试策略: ${strategy.authType}令牌 @ ${strategy.endpoint}`);
        const { token, expire } = await this.tryGetToken(strategy.endpoint, strategy.authType);

        this.tenantToken = token;
        this.tokenExpireTime = Date.now() + expire * 1000;

        // 缓存token
        localStorage.setItem(
          'feishu_token_cache',
          JSON.stringify({
            token: this.tenantToken,
            expireAt: this.tokenExpireTime,
            authType: strategy.authType,
            endpoint: strategy.endpoint,
          })
        );

        console.log('[FeishuAPI] ✓ 访问令牌获取成功!');
        console.log('[FeishuAPI] 使用的端点:', strategy.endpoint);
        console.log('[FeishuAPI] 令牌类型:', strategy.authType);

        // 如果成功使用的端点与检测的不同，给出提示
        if (strategy.endpoint !== apiEndpoint) {
          console.warn('[FeishuAPI] ⚠️ 注意：实际成功的端点与检测到的不同！');
          console.warn('[FeishuAPI] 检测端点:', apiEndpoint);
          console.warn('[FeishuAPI] 成功端点:', strategy.endpoint);
        }

        return this.tenantToken;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : '未知错误';
        console.log('[FeishuAPI] ✗ 策略失败:', errorMsg);
        lastError = errorMsg;
      }
    }

    // 所有策略都失败了
    console.error('[FeishuAPI] =======================================');
    console.error('[FeishuAPI] 所有认证策略均失败');
    console.error('[FeishuAPI] 最后错误:', lastError);
    console.error('[FeishuAPI] =======================================');

    // 根据错误类型给出详细提示
    if (lastError.includes('10014')) {
      const platformTips = isLarkSG
        ? '你当前配置的是新加坡版Lark(open.larkoffice.com)。请确认：\n1. App ID和App Secret必须是在open.larkoffice.com创建的应用\n2. 复制Secret时不要包含多余空格或隐藏字符\n3. 应用必须已发布\n4. 尝试切换到国内版飞书配置（如果表格实际在国内版）'
        : '你当前配置的是国内版飞书(open.feishu.cn)。请确认：\n1. App ID和App Secret必须是在open.feishu.cn创建的应用\n2. 应用必须已发布并通过审核\n3. 确认Secret没有过期';

      this.lastError = `App Secret 无效 (错误码10014)\n\n${platformTips}`;
      throw new Error(this.lastError);
    }

    this.lastError = `获取访问令牌失败: ${lastError}`;
    throw new Error(this.lastError);
  }

  /**
   * 构建请求头
   */
  private async buildHeaders(): Promise<Record<string, string>> {
    const token = await this.getTenantAccessToken();
    return {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * 获取多维表格记录列表
   * @param tableId 表格ID
   * @param params 查询参数
   */
  async getRecords<T>(tableId: string, params?: {
    filter?: string;
    sort?: string;
    pageSize?: number;
    pageToken?: string;
  }): Promise<RecordsResponse<T>> {
    this.lastError = null;
    
    if (!this.config) {
      throw new Error('飞书配置未初始化');
    }

    if (!tableId || tableId.trim() === '') {
      throw new Error('表格ID不能为空，请在设置页面配置正确的表格ID');
    }

    const headers = await this.buildHeaders();

    const queryParams = new URLSearchParams();
    if (params?.filter) queryParams.append('filter', params.filter);
    if (params?.sort) queryParams.append('sort', params.sort);
    if (params?.pageSize) queryParams.append('page_size', params.pageSize.toString());
    if (params?.pageToken) queryParams.append('page_token', params.pageToken);

    const apiEndpoint = this.getApiEndpoint();
    const url = `${apiEndpoint}/open-apis/bitable/v1/apps/${this.config.baseToken}/tables/${tableId}/records?${queryParams}`;
    
    try {
      const response = await fetch(url, { headers });
      
      if (!response.ok) {
        throw new Error(`HTTP错误: ${response.status}`);
      }
      
      const result: ApiResponse<{ items: BitableRecord<T>[]; has_more: boolean; total: number; page_token?: string }> = await response.json();
      
      if (result.code !== 0) {
        const errorMsg = getErrorMessage(result.code, result.msg);
        this.lastError = errorMsg;
        throw new Error(errorMsg);
      }

      return {
        items: result.data!.items || [],
        has_more: result.data!.has_more || false,
        total: result.data!.total || 0,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('网络请求失败，请检查网络连接');
    }
  }

  /**
   * 创建记录
   */
  async createRecord<T>(tableId: string, fields: T): Promise<BitableRecord<T>> {
    this.lastError = null;
    
    if (!this.config) {
      throw new Error('飞书配置未初始化');
    }

    if (!tableId || tableId.trim() === '') {
      throw new Error('表格ID不能为空');
    }

    const headers = await this.buildHeaders();
    const apiEndpoint = this.getApiEndpoint();
    const url = `${apiEndpoint}/open-apis/bitable/v1/apps/${this.config.baseToken}/tables/${tableId}/records`;
    
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({ fields }),
      });

      if (!response.ok) {
        throw new Error(`HTTP错误: ${response.status}`);
      }

      const result: ApiResponse<BitableRecord<T>> = await response.json();
      
      if (result.code !== 0) {
        const errorMsg = getErrorMessage(result.code, result.msg);
        this.lastError = errorMsg;
        throw new Error(errorMsg);
      }

      return result.data!;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('创建记录失败');
    }
  }

  /**
   * 更新记录
   */
  async updateRecord<T>(tableId: string, recordId: string, fields: Partial<T>): Promise<BitableRecord<T>> {
    this.lastError = null;
    
    if (!this.config) {
      throw new Error('飞书配置未初始化');
    }

    const headers = await this.buildHeaders();
    const apiEndpoint = this.getApiEndpoint();
    const url = `${apiEndpoint}/open-apis/bitable/v1/apps/${this.config.baseToken}/tables/${tableId}/records/${recordId}`;
    
    const response = await fetch(url, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ fields }),
    });

    const result: ApiResponse<BitableRecord<T>> = await response.json();
    
    if (result.code !== 0) {
      const errorMsg = getErrorMessage(result.code, result.msg);
      this.lastError = errorMsg;
      throw new Error(errorMsg);
    }

    return result.data!;
  }

  /**
   * 删除记录
   */
  async deleteRecord(tableId: string, recordId: string): Promise<void> {
    this.lastError = null;
    
    if (!this.config) {
      throw new Error('飞书配置未初始化');
    }

    const headers = await this.buildHeaders();
    const apiEndpoint = this.getApiEndpoint();
    const url = `${apiEndpoint}/open-apis/bitable/v1/apps/${this.config.baseToken}/tables/${tableId}/records/${recordId}`;
    
    const response = await fetch(url, {
      method: 'DELETE',
      headers,
    });

    const result: ApiResponse<void> = await response.json();
    
    if (result.code !== 0) {
      const errorMsg = getErrorMessage(result.code, result.msg);
      this.lastError = errorMsg;
      throw new Error(errorMsg);
    }
  }

  /**
   * 搜索记录
   */
  async searchRecords<T>(tableId: string, fieldName: string, value: string): Promise<BitableRecord<T>[]> {
    const filter = `CurrentValue.[${fieldName}] = "${value}"`;
    const result = await this.getRecords<T>(tableId, { filter });
    return result.items;
  }

  /**
   * 获取多维表格元数据（表格列表）
   */
  async getTables(): Promise<{ table_id: string; name: string; revision: number }[]> {
    this.lastError = null;
    
    if (!this.config) {
      throw new Error('飞书配置未初始化');
    }

    const headers = await this.buildHeaders();
    const apiEndpoint = this.getApiEndpoint();
    const url = `${apiEndpoint}/open-apis/bitable/v1/apps/${this.config.baseToken}/tables`;
    
    try {
      const response = await fetch(url, { headers });
      
      if (!response.ok) {
        throw new Error(`HTTP错误: ${response.status}`);
      }
      
      const result: ApiResponse<{ items: { table_id: string; name: string; revision: number }[] }> = await response.json();
      
      if (result.code !== 0) {
        const errorMsg = getErrorMessage(result.code, result.msg);
        this.lastError = errorMsg;
        throw new Error(errorMsg);
      }

      return result.data!.items || [];
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('获取表格列表失败');
    }
  }

  /**
   * 创建飞书表单（问卷）
   * @param formData 表单数据
   */
  async createForm(formData: CreateFormRequest): Promise<CreateFormResponse> {
    this.lastError = null;
    
    if (!this.config) {
      throw new Error('飞书配置未初始化');
    }

    const headers = await this.buildHeaders();
    const apiEndpoint = this.getApiEndpoint();
    
    // 飞书问卷API端点 - survey/v1/surveys
    const url = `${apiEndpoint}/open-apis/survey/v1/surveys`;
    
    console.log('[FeishuAPI] 尝试创建问卷:', url);
    console.log('[FeishuAPI] 请求数据:', JSON.stringify(formData, null, 2));
    
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(formData),
      });

      console.log('[FeishuAPI] 响应状态:', response.status);
      
      const responseText = await response.text();
      console.log('[FeishuAPI] 响应内容:', responseText);

      let result: ApiResponse<CreateFormResponse>;
      try {
        result = JSON.parse(responseText) as ApiResponse<CreateFormResponse>;
      } catch (e) {
        throw new Error(`无法解析API响应: ${responseText}`);
      }
      
      // 检查HTTP状态码和业务错误码
      if (!response.ok || result.code !== 0) {
        const errorMsg = result.code !== undefined 
          ? getErrorMessage(result.code, result.msg)
          : `HTTP错误: ${response.status}`;
        
        this.lastError = errorMsg;
        
        // 特殊错误处理
        if (result.code === 99991663) {
          throw new Error('应用没有问卷创建权限 (survey:form:create)。请在飞书应用后台的「权限管理」中添加问卷相关权限。');
        }
        if (result.code === 1254033 || result.code === 1254009) {
          throw new Error(`请求参数错误: ${result.msg}。请检查问卷API的请求格式。`);
        }
        
        throw new Error(errorMsg);
      }

      if (!result.data) {
        throw new Error('API返回数据为空');
      }

      return result.data;
    } catch (error) {
      console.error(`[FeishuAPI] 创建问卷失败:`, error);
      
      // 捕获CORS错误
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        const corsError = `CORS跨域错误：浏览器无法直接访问飞书API。

解决方案：
1. 配置代理服务器转发请求（推荐）
2. 使用后端服务调用飞书API
3. 检查网络连接和飞书API端点是否可访问

技术详情：浏览器安全策略阻止了从前端直接调用 open.feishu.cn API。`;
        this.lastError = corsError;
        throw new Error(corsError);
      }
      
      throw error;
    }
  }

  /**
   * 检查飞书表单API是否可用（用于调试）
   */
  async checkFormAPIAvailability(): Promise<{ available: boolean; message: string; isCORS?: boolean }> {
    if (!this.config) {
      return { available: false, message: '飞书配置未初始化' };
    }

    try {
      const headers = await this.buildHeaders();
      const apiEndpoint = this.getApiEndpoint();
      
      // 尝试多个可能的问卷API端点
      const possibleEndpoints = [
        `${apiEndpoint}/open-apis/survey/v1/surveys`,
        `${apiEndpoint}/open-apis/base/v1/forms`,
        `${apiEndpoint}/open-apis/survey/v1/forms`,
      ];
      
      let lastError = '';
      
      for (const url of possibleEndpoints) {
        try {
          console.log('[FeishuAPI] 尝试检查API端点:', url);
          const response = await fetch(url, { headers });
          const responseText = await response.text();
          
          console.log('[FeishuAPI] API可用性检查:', response.status, responseText.substring(0, 200));
          
          try {
            const result = JSON.parse(responseText);
            if (result.code === 0) {
              return { available: true, message: `表单API可访问 (${url})` };
            } else if (result.code === 99991663 || result.code === 1254004) {
              // 权限错误，端点存在但没有权限
              lastError = `端点可访问但无权限: ${result.msg} (错误码: ${result.code})`;
            } else {
              // 其他API错误
              lastError = `API错误: ${result.msg} (错误码: ${result.code})`;
            }
          } catch {
            lastError = `响应解析失败: ${responseText.substring(0, 100)}`;
          }
        } catch (err) {
          lastError = err instanceof Error ? err.message : '网络错误';
        }
      }
      
      return { 
        available: false, 
        message: lastError || '所有API端点都不可用' 
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      const isCORS = errorMsg.includes('Failed to fetch') || errorMsg.includes('NetworkError') || errorMsg.includes('CORS');
      
      return { 
        available: false, 
        message: errorMsg,
        isCORS: isCORS
      };
    }
  }

  /**
   * 为活动创建报名表单
   * @param event 活动信息
   */
  async createRegistrationForm(event: {
    name: string;
    description?: string;
    region: string;
    startDate: number;
    endDate: number;
    deadline: number;
  }): Promise<CreateFormResponse> {
    // 飞书问卷API的问题格式 - 根据飞书开放平台文档
    const questions = [
      {
        title: '店铺ID',
        description: '请输入您的店铺ID',
        type: 'input',
        required: true,
        placeholder: '例如：SHOP123456',
      },
      {
        title: '店铺名称',
        description: '请输入您的店铺名称',
        type: 'input',
        required: true,
        placeholder: '请输入店铺名称',
      },
      {
        title: '公司名称',
        description: '请输入您的公司名称',
        type: 'input',
        required: true,
        placeholder: '请输入公司名称',
      },
      {
        title: '国家/地区',
        description: '请选择您所在的国家/地区',
        type: 'single_select',
        required: true,
        options: [
          { text: '英国' }, { text: '德国' }, { text: '法国' }, { text: '意大利' }, 
          { text: '西班牙' }, { text: '荷兰' }, { text: '比利时' }, { text: '波兰' }, 
          { text: '捷克' }, { text: '奥地利' }, { text: '希腊' }, { text: '葡萄牙' }, 
          { text: '匈牙利' }, { text: '其他' }
        ],
      },
      {
        title: '所属行业',
        description: '请选择您的行业类别',
        type: 'single_select',
        required: true,
        options: [
          { text: '美妆' }, { text: '时尚' }, { text: '快消品' }, 
          { text: '家居生活' }, { text: '电子数码' }
        ],
      },
      {
        title: '联系人姓名',
        type: 'input',
        required: true,
        placeholder: '请输入联系人姓名',
      },
      {
        title: '联系电话',
        type: 'input',
        required: true,
        placeholder: '请输入联系电话',
      },
      {
        title: '电子邮箱',
        type: 'input',
        required: true,
        placeholder: '请输入邮箱地址',
      },
      {
        title: '公司地址',
        type: 'input',
        required: false,
        placeholder: '请输入公司详细地址',
      },
      {
        title: '产品信息',
        description: '请描述您要提报的产品（产品名称、描述、样品数量等）',
        type: 'textarea',
        required: true,
        placeholder: '例如：\n产品1：美妆护肤品，样品数量10\n产品2：时尚配饰，样品数量5',
      },
    ];

    // 飞书问卷API请求格式
    const formData = {
      title: `${event.name} - 商家报名`,
      description: event.description || `报名时间：${new Date(event.startDate).toLocaleDateString()} - ${new Date(event.endDate).toLocaleDateString()}，报名截止：${new Date(event.deadline).toLocaleDateString()}`,
      questions,
    };

    console.log('[FeishuAPI] 开始创建报名表单:', formData.title);
    console.log('[FeishuAPI] 目标平台:', this.getCurrentPlatform().name);
    
    try {
      const result = await this.createForm(formData as CreateFormRequest);
      console.log('[FeishuAPI] 表单创建成功:', result);
      
      // 确保返回的数据包含必要的字段
      if (!result.form_id) {
        throw new Error('飞书API返回数据缺少form_id');
      }
      
      // 如果没有public_url，使用share_url作为公共访问链接
      if (!result.public_url && result.share_url) {
        result.public_url = result.share_url;
      }
      
      return result;
    } catch (error) {
      console.error('[FeishuAPI] 创建报名表单失败:', error);
      throw error;
    }
  }

  /**
   * 获取问卷回复列表
   * @param formId 问卷ID
   * @param params 查询参数
   */
  async getFormResponses(formId: string, params?: {
    pageSize?: number;
    pageToken?: string;
  }): Promise<FormResponsesResponse> {
    this.lastError = null;
    
    if (!this.config) {
      throw new Error('飞书配置未初始化');
    }

    const headers = await this.buildHeaders();
    const apiEndpoint = this.getApiEndpoint();
    
    // 飞书问卷API有两种可能的端点格式
    // 1. /open-apis/survey/v1/surveys/{form_id}/responses
    // 2. /open-apis/survey/v1/forms/{form_id}/responses
    const possibleEndpoints = [
      `${apiEndpoint}/open-apis/survey/v1/surveys/${formId}/responses`,
      `${apiEndpoint}/open-apis/survey/v1/forms/${formId}/responses`,
      `${apiEndpoint}/open-apis/base/v1/forms/${formId}/responses`,
    ];
    
    let lastError = '';
    
    for (const url of possibleEndpoints) {
      console.log('[FeishuAPI] 尝试获取问卷回复:', url);
      
      try {
        const response = await fetch(url, { headers });
        
        const responseText = await response.text();
        console.log('[FeishuAPI] 响应状态:', response.status);
        console.log('[FeishuAPI] 响应内容:', responseText.substring(0, 500));
        
        if (!response.ok && response.status !== 200) {
          // 尝试解析错误
          try {
            const errorResult = JSON.parse(responseText);
            if (errorResult.code === 99991663 || errorResult.code === 1254004) {
              // 权限错误或端点不存在，尝试下一个
              lastError = `端点 ${url} 失败: ${errorResult.msg}`;
              console.log('[FeishuAPI] 端点不可用，尝试下一个...');
              continue;
            }
          } catch {}
        }
        
        let result: ApiResponse<FormResponsesResponse>;
        try {
          result = JSON.parse(responseText);
        } catch (e) {
          throw new Error(`无法解析API响应: ${responseText.substring(0, 200)}`);
        }
        
        if (result.code !== 0) {
          const errorMsg = getErrorMessage(result.code, result.msg);
          // 某些错误码表示端点不存在，尝试下一个
          if (result.code === 99991663 || result.code === 1254004 || result.code === 10012) {
            lastError = `端点 ${url} 失败: ${errorMsg}`;
            console.log('[FeishuAPI] 端点不可用，尝试下一个...');
            continue;
          }
          this.lastError = errorMsg;
          throw new Error(errorMsg);
        }

        console.log('[FeishuAPI] 成功获取问卷回复，数量:', result.data?.items?.length || 0);
        return result.data || { items: [], has_more: false, total: 0 };
      } catch (error) {
        if (error instanceof Error && error.message.includes('CORS')) {
          throw error; // CORS错误直接抛出
        }
        lastError = error instanceof Error ? error.message : '未知错误';
        console.log('[FeishuAPI] 端点失败:', lastError);
      }
    }
    
    // 所有端点都失败了
    throw new Error(`所有API端点都不可用。最后错误: ${lastError}`);
  }

  /**
   * 测试连接（支持自动切换平台重试）
   */
  async testConnection(): Promise<{ success: boolean; message: string; platform?: string }> {
    const originalEndpoint = this.getApiEndpoint();
    const platforms = [
      { endpoint: API_ENDPOINTS.feishu, name: '国内版飞书 (open.feishu.cn)' },
      { endpoint: API_ENDPOINTS.larksg, name: '新加坡版 Lark (open.larkoffice.com)' },
      { endpoint: API_ENDPOINTS.lark, name: '国际版 Lark (open.larksuite.com)' },
    ];

    // 先尝试检测到的平台
    const orderedPlatforms = [
      platforms.find(p => p.endpoint === originalEndpoint) || platforms[0],
      ...platforms.filter(p => p.endpoint !== originalEndpoint)
    ];

    for (const platform of orderedPlatforms) {
      try {
        console.log(`[FeishuAPI] 尝试连接: ${platform.name}`);
        
        // 临时切换端点
        const originalConfig = this.config;
        if (originalConfig) {
          this.config = { ...originalConfig };
        }
        
        // 清除token缓存，强制重新获取
        this.tenantToken = null;
        this.tokenExpireTime = 0;
        
        // 使用指定端点获取token
        const strategies: { authType: 'tenant' | 'app' }[] = [
          { authType: 'tenant' },
          { authType: 'app' }
        ];
        
        let token: string | null = null;
        let lastError = '';
        
        for (const strategy of strategies) {
          try {
            const result = await this.tryGetToken(platform.endpoint, strategy.authType);
            token = result.token;
            console.log(`[FeishuAPI] ✓ ${platform.name} 连接成功！使用${strategy.authType === 'tenant' ? '租户' : '应用'}令牌`);
            break;
          } catch (err) {
            lastError = err instanceof Error ? err.message : '未知错误';
            console.log(`[FeishuAPI] ✗ ${platform.name} ${strategy.authType}令牌失败:`, lastError);
          }
        }
        
        if (token) {
          // 保存成功的平台配置
          if (this.config && platform.endpoint !== originalEndpoint) {
            this.saveConfig(this.config);
          }
          return { 
            success: true, 
            message: `连接成功！检测到您的应用属于${platform.name}，请确保多维表格也在同一平台创建。`,
            platform: platform.name
          };
        }
        
      } catch (error) {
        console.log(`[FeishuAPI] ✗ ${platform.name} 连接失败`);
      }
    }

    // 所有平台都失败
    return { 
      success: false, 
      message: '所有平台均连接失败。请确认：\n1. App ID 和 App Secret 是否正确且匹配\n2. 应用是否已发布\n3. 应用和表格是否在同一平台创建（国内飞书 vs 新加坡Lark）\n\n错误详情：请打开浏览器控制台(F12)查看详细日志。'
    };
  }
}

// 导出单例实例
export const feishuAPI = new FeishuAPIClient();

// 表格ID常量（默认值，需要在设置中配置真实ID）
export const TABLE_IDS = {
  EVENTS: '',      // 活动表 - 请在设置中配置真实table_id
  MERCHANTS: '',   // 商家表 - 请在设置中配置真实table_id
  REGISTRATIONS: '', // 报名表 - 请在设置中配置真实table_id
} as const;

// 活动记录字段类型
export interface EventRecord {
  record_id?: string;
  活动名称: string;
  活动类型: string;
  开始日期: number; // 时间戳
  结束日期: number;
  人数上限: number;
  已报名人数: number;
  状态: 'active' | 'upcoming' | 'completed';
  报名链接: string;
}

// 商家记录字段类型
export interface MerchantRecord {
  record_id?: string;
  商家名称: string;
  联系人: string;
  联系电话: string;
  邮箱: string;
  地址: string;
  行业: '餐饮' | '零售' | '服务' | '其他';
  标签: string[];
  状态: 'active' | 'pending' | 'inactive';
  最后联系时间: number;
  报名次数: number;
}

// 报名记录字段类型
export interface RegistrationRecord {
  record_id?: string;
  活动ID: string;
  商家ID: string;
  商家名称: string;
  联系人: string;
  联系电话: string;
  报名人数: number;
  报名时间: number;
  状态: 'pending' | 'approved' | 'rejected';
}

// 飞书表单创建请求类型
export interface CreateFormRequest {
  form_name: string;
  description?: string;
  questions: FormQuestion[];
}

// 表单问题类型
export interface FormQuestion {
  question_id?: string;
  question_type: 'input' | 'textarea' | 'radio' | 'checkbox' | 'date' | 'number';
  title: string;
  description?: string;
  required: boolean;
  options?: string[];  // 用于radio/checkbox
  placeholder?: string;
}

// 表单创建响应
export interface CreateFormResponse {
  form_id: string;
  form_url: string;        // 表单编辑链接
  share_url: string;       // 表单填写链接（可公共访问）
  public_url?: string;     // 公共访问链接（可选）
}

// 问卷回复项
export interface FormResponseItem {
  response_id: string;
  form_id: string;
  user_id?: string;
  user_name?: string;
  create_time: string;
  answers: {
    question_id: string;
    question_title: string;
    answer: string | string[];
  }[];
}

// 问卷回复列表响应
export interface FormResponsesResponse {
  items: FormResponseItem[];
  has_more: boolean;
  total: number;
}