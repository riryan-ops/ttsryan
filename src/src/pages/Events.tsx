import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEvents, useRegistrations } from '../hooks/useLocalData';
import { feishuAPI } from '../services/feishu';
import { Event, Region } from '../types';
import { useLanguage } from '../hooks/useLanguage';
import {
  Plus,
  Search,
  Filter,
  Calendar,
  Users,
  MapPin,
  Clock,
  ChevronRight,
  Trash2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  X,
  CheckCircle,
  AlertTriangle,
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

const STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string }> = {
  upcoming: { label: '即将开始', color: 'text-blue-600', bgColor: 'bg-blue-50' },
  active: { label: '进行中', color: 'text-green-600', bgColor: 'bg-green-50' },
  completed: { label: '已结束', color: 'text-gray-600', bgColor: 'bg-gray-50' },
};

// 生成报名链接
function generateRegistrationUrl(eventId: string, baseUrl?: string): string {
  const configuredDomain = localStorage.getItem('survey_public_domain');
  const currentOrigin = window.location.origin;
  const domain = configuredDomain || baseUrl || currentOrigin;
  return `${domain}/#/register/${eventId}`;
}

// 判断是否为内网环境
function isLocalNetwork(): boolean {
  const hostname = window.location.hostname;
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    hostname.startsWith('172.')
  );
}

export function Events() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { data: events, updateEvent, deleteEvent, createEvent } = useEvents();
  const { data: registrations } = useRegistrations();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<Region | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  // 创建活动表单
  const [newEvent, setNewEvent] = useState({
    name: '',
    description: '',
    region: 'UK' as Region,
    startDate: '',
    endDate: '',
    deadline: '',
    maxParticipants: 100,
  });

  // 飞书表单URL输入弹窗状态
  const [showManualFormInput, setShowManualFormInput] = useState(false);
  const [manualFormUrl, setManualFormUrl] = useState('');
  const [manualFormEventId, setManualFormEventId] = useState<string | null>(null);

  // 打开手动输入表单链接弹窗
  const openManualFormInput = (event: Event) => {
    setManualFormEventId(event.id);
    setManualFormUrl(event.feishuFormUrl || '');
    setShowManualFormInput(true);
  };

  // 保存手动输入的表单链接
  const saveManualFormUrl = () => {
    if (!manualFormEventId || !manualFormUrl.trim()) return;
    
    updateEvent(manualFormEventId, {
      feishuFormUrl: manualFormUrl.trim(),
      feishuFormShareUrl: manualFormUrl.trim(),
    });
    
    setShowManualFormInput(false);
    setManualFormUrl('');
    setManualFormEventId(null);
    alert('飞书表单链接已保存！');
  };

  // 为已有活动创建飞书表单
  const handleCreateFeishuForm = async (event: Event) => {
    // 检查飞书配置
    if (!feishuAPI.getConfig()) {
      alert('请先前往设置页面配置飞书应用信息');
      navigate('/settings');
      return;
    }

    setIsSubmitting(true);
    
    try {
      // 尝试自动创建飞书表单
      const formResponse = await feishuAPI.createRegistrationForm({
        name: event.name,
        description: event.description,
        region: REGION_NAMES[event.region],
        startDate: event.startDate,
        endDate: event.endDate,
        deadline: event.deadline,
      });

      // 更新活动关联的飞书表单
      updateEvent(event.id, {
        feishuFormId: formResponse.form_id,
        feishuFormUrl: formResponse.public_url || formResponse.share_url,
        feishuFormShareUrl: formResponse.share_url,
      });

      alert('飞书表单创建成功！');
    } catch (error) {
      console.error('创建飞书表单失败:', error);
      const errorMsg = (error as Error).message;
      
      // 如果是CORS错误或API调用失败，提示用户手动输入
      if (errorMsg.includes('CORS') || errorMsg.includes('Failed to fetch') || errorMsg.includes('跨域')) {
        if (confirm('自动创建飞书表单失败（浏览器跨域限制），是否手动关联已创建的表单？')) {
          openManualFormInput(event);
        }
      } else {
        alert(`创建飞书表单失败: ${errorMsg}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // 创建活动
  const handleCreateEvent = async () => {
    if (!newEvent.name.trim()) {
      alert('请输入活动名称');
      return;
    }

    setIsSubmitting(true);
    
    try {
      const eventData: Omit<Event, 'id' | 'createdAt' | 'updatedAt'> = {
        name: newEvent.name,
        description: newEvent.description,
        region: newEvent.region,
        startDate: new Date(newEvent.startDate).getTime(),
        endDate: new Date(newEvent.endDate).getTime(),
        deadline: new Date(newEvent.deadline).getTime(),
        totalSlots: newEvent.maxParticipants,
        filledSlots: 0,
        status: 'upcoming',
      };

      createEvent(eventData);
      
      setNewEvent({
        name: '',
        description: '',
        region: 'UK',
        startDate: '',
        endDate: '',
        deadline: '',
        maxParticipants: 100,
      });
      setShowCreateModal(false);
      
      alert('活动创建成功！');
    } catch (error) {
      console.error('创建活动失败:', error);
      alert('创建活动失败，请重试');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 复制链接到剪贴板
  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // 筛选活动
  const filteredEvents = events.filter(event => {
    const matchesSearch = event.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         event.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRegion = selectedRegion === 'all' || event.region === selectedRegion;
    const matchesStatus = selectedStatus === 'all' || event.status === selectedStatus;
    return matchesSearch && matchesRegion && matchesStatus;
  });

  // 获取活动报名人数
  const getEventRegistrationCount = (eventId: string) => {
    return registrations.filter(r => r.eventId === eventId).length;
  };

  // 打开活动详情
  const openEventDetail = (event: Event) => {
    navigate(`/events/${event.id}`);
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">活动管理</h1>
          <p className="mt-1 text-sm text-gray-500">创建和管理选品会活动</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          创建活动
        </button>
      </div>

      {/* 内网环境警告 */}
      {isLocalNetwork() && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="text-sm font-medium text-yellow-800">当前处于内网环境</h3>
              <p className="mt-1 text-sm text-yellow-700">
                您当前使用的是内网地址 ({window.location.host})，外部用户无法访问生成的报名链接。
                建议：
              </p>
              <ul className="mt-2 text-sm text-yellow-700 list-disc list-inside space-y-1">
                <li>部署到公共服务器后使用公网域名</li>
                <li>使用飞书表单进行报名收集（推荐）</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 筛选栏 */}
      <div className="flex flex-wrap gap-4 bg-white p-4 rounded-lg border border-gray-200">
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="搜索活动"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
        <select
          value={selectedRegion}
          onChange={(e) => setSelectedRegion(e.target.value as Region | 'all')}
          className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="all">全部地区</option>
          {Object.entries(REGION_NAMES).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="all">全部状态</option>
          <option value="upcoming">即将开始</option>
          <option value="active">进行中</option>
          <option value="completed">已结束</option>
        </select>
      </div>

      {/* 活动列表 */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="divide-y divide-gray-200">
          {filteredEvents.map((event) => {
            const registrationCount = getEventRegistrationCount(event.id);
            const status = STATUS_CONFIG[event.status] || STATUS_CONFIG.upcoming;
            const eventUrl = generateRegistrationUrl(event.id);
            
            return (
              <div key={event.id} className="p-6 hover:bg-gray-50 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-gray-900 truncate">{event.name}</h3>
                      <span className={`px-2.5 py-0.5 text-xs font-medium rounded-full ${status.bgColor} ${status.color}`}>
                        {status.label}
                      </span>
                      {event.feishuFormUrl && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-blue-100 text-blue-700">
                          <FileSpreadsheet className="w-3 h-3" />
                          飞书表单
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 line-clamp-2 mb-3">{event.description}</p>
                    
                    <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-gray-400" />
                        {REGION_NAMES[event.region]}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-gray-400" />
                        {new Date(event.startDate).toLocaleDateString()} - {new Date(event.endDate).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-gray-400" />
                        截止: {new Date(event.deadline).toLocaleDateString()}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-gray-400" />
                        {registrationCount} / {event.totalSlots} 人
                      </div>
                    </div>

                    {/* 报名链接区域 */}
                    <div className="mt-4 space-y-3">
                      {/* 原生报名链接 */}
                      <div className="flex items-center gap-3">
                        <div className="flex-1 bg-gray-50 px-3 py-2 rounded-lg text-sm text-gray-600 font-mono truncate">
                          {eventUrl}
                        </div>
                        <button
                          onClick={() => copyToClipboard(eventUrl, `url-${event.id}`)}
                          className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="复制链接"
                        >
                          {copiedId === `url-${event.id}` ? (
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                        <a
                          href={eventUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="打开链接"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>

                      {/* 飞书表单链接 */}
                      {event.feishuFormUrl ? (
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg flex-1">
                            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                            <span className="text-sm text-blue-700 font-medium">飞书报名表单</span>
                            <span className="flex-1 text-sm text-blue-600 font-mono truncate">
                              {event.feishuFormUrl}
                            </span>
                          </div>
                          <button
                            onClick={() => copyToClipboard(event.feishuFormUrl!, `feishu-${event.id}`)}
                            className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                            title="复制飞书表单链接"
                          >
                            {copiedId === `feishu-${event.id}` ? (
                              <CheckCircle className="w-4 h-4 text-green-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                          <a
                            href={event.feishuFormUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                            title="打开飞书表单"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleCreateFeishuForm(event)}
                          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
                        >
                          <FileSpreadsheet className="w-4 h-4" />
                          关联飞书报名表单
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEventDetail(event)}
                      className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm('确定要删除这个活动吗？')) {
                          deleteEvent(event.id);
                        }
                      }}
                      className="p-2 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="删除活动"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          
          {filteredEvents.length === 0 && (
            <div className="p-12 text-center">
              <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">暂无活动</p>
            </div>
          )}
        </div>
      </div>

      {/* 创建活动弹窗 */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-900">创建活动</h2>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  活动名称 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newEvent.name}
                  onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })}
                  placeholder="请输入活动名称"
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  活动描述
                </label>
                <textarea
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  placeholder="请输入活动描述"
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  目标市场
                </label>
                <select
                  value={newEvent.region}
                  onChange={(e) => setNewEvent({ ...newEvent, region: e.target.value as Region })}
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {Object.entries(REGION_NAMES).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    开始日期
                  </label>
                  <input
                    type="date"
                    value={newEvent.startDate}
                    onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    结束日期
                  </label>
                  <input
                    type="date"
                    value={newEvent.endDate}
                    onChange={(e) => setNewEvent({ ...newEvent, endDate: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    报名截止
                  </label>
                  <input
                    type="date"
                    value={newEvent.deadline}
                    onChange={(e) => setNewEvent({ ...newEvent, deadline: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    名额上限
                  </label>
                  <input
                    type="number"
                    value={newEvent.maxParticipants}
                    onChange={(e) => setNewEvent({ ...newEvent, maxParticipants: parseInt(e.target.value) || 0 })}
                    min={1}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>
            
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleCreateEvent}
                disabled={isSubmitting}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? '创建中...' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 手动输入飞书表单链接弹窗 */}
      {showManualFormInput && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-900">关联飞书表单</h2>
                <button
                  onClick={() => setShowManualFormInput(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800 font-medium mb-2">如何获取飞书表单链接？</p>
                <ol className="text-sm text-blue-700 list-decimal list-inside space-y-1">
                  <li>在飞书问卷中创建一个新表单</li>
                  <li>添加与报名相关的题目（姓名、电话等）</li>
                  <li>点击右上角「发布」按钮</li>
                  <li>复制「对外分享链接」并粘贴到下方</li>
                </ol>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  飞书表单公开链接 <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  value={manualFormUrl}
                  onChange={(e) => setManualFormUrl(e.target.value)}
                  placeholder="https://www.feishu.cn/share/..."
                  className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={() => setShowManualFormInput(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              >
                取消
              </button>
              <button
                onClick={saveManualFormUrl}
                disabled={!manualFormUrl.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
