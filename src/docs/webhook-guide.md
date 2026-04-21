# 飞书 Webhook 实现指南

## 什么是 Webhook？

Webhook 是一种**反向 API** 机制。传统 API 是你主动请求服务器获取数据，而 Webhook 是服务器在事件发生时主动推送数据给你。

```
传统 API:  你 → 问飞书 → 有数据吗？→ 飞书回答
Webhook:   飞书 → 有新提交了！→ 推给你
```

## 为什么需要 Webhook？

1. **解决 CORS 问题**：前端无法直接调用飞书 API，但服务器可以
2. **实时同步**：表单有新回复时立即收到通知，无需轮询
3. **数据持久化**：将飞书数据存储到你的数据库中

## 实现架构

```
┌─────────────┐     提交表单      ┌─────────────┐
│   商家用户   │ ───────────────→ │  飞书问卷    │
└─────────────┘                  └──────┬──────┘
                                        │ Webhook
                                        ↓
┌─────────────┐     推送数据      ┌─────────────┐     存储数据     ┌─────────────┐
│   你的后端   │ ←─────────────── │  飞书服务器  │ ─────────────→ │   数据库    │
└──────┬──────┘                  └─────────────┘                └─────────────┘
       │
       │ 通过 WebSocket/SSE 通知
       ↓
┌─────────────┐
│   前端页面   │ (实时显示新报名)
└─────────────┘
```

## 飞书 Webhook 配置步骤

### 1. 开发后端接收服务

创建一个简单的 Node.js 服务来接收飞书的推送：

```javascript
// server.js
const express = require('express');
const crypto = require('crypto');

const app = express();
app.use(express.json());

// 飞书应用的 Verification Token（在飞书后台获取）
const VERIFICATION_TOKEN = 'your-verification-token';
const ENCRYPT_KEY = 'your-encrypt-key'; // 可选，用于消息加密

// 存储报名数据（实际应该用数据库）
let registrations = [];

/**
 * 验证飞书请求签名（防止伪造）
 */
function verifySignature(timestamp, nonce, body, signature) {
  const stringToSign = `${timestamp}\n${nonce}\n${JSON.stringify(body)}\n`;
  const computed = crypto
    .createHmac('sha256', ENCRYPT_KEY)
    .update(stringToSign)
    .digest('base64');
  return computed === signature;
}

/**
 * Webhook 接收端点
 */
app.post('/webhook/feishu-form', (req, res) => {
  const { timestamp, nonce, signature } = req.headers;
  const body = req.body;

  console.log('收到飞书推送:', body);

  // 1. 处理飞书的 URL 验证（配置 webhook 时需要）
  if (body.type === 'url_verification') {
    return res.json({ challenge: body.challenge });
  }

  // 2. 验证签名（生产环境建议开启）
  // if (!verifySignature(timestamp, nonce, body, signature)) {
  //   return res.status(401).json({ error: 'Invalid signature' });
  // }

  // 3. 处理表单提交事件
  if (body.event && body.event.type === 'form.submit') {
    const formData = body.event.form_data;
    
    // 解析表单数据
    const registration = {
      id: Date.now().toString(),
      formId: body.event.form_id,
      submitTime: body.event.submit_time,
      // 根据你的表单字段映射
      shopId: getAnswer(formData, '店铺ID'),
      shopName: getAnswer(formData, '店铺名称'),
      companyName: getAnswer(formData, '公司名称'),
      contactName: getAnswer(formData, '联系人姓名'),
      contactPhone: getAnswer(formData, '联系电话'),
      contactEmail: getAnswer(formData, '电子邮箱'),
      region: getAnswer(formData, '国家/地区'),
      industry: getAnswer(formData, '所属行业'),
      address: getAnswer(formData, '公司地址'),
      productInfo: getAnswer(formData, '产品信息'),
    };

    // 保存到数据库
    registrations.push(registration);
    
    console.log('新报名记录:', registration);

    // TODO: 通知前端（通过 WebSocket 或 SSE）
    notifyFrontend(registration);
  }

  // 必须返回 200，否则飞书会认为推送失败
  res.json({ code: 0, msg: 'success' });
});

/**
 * 从表单答案中提取指定字段
 */
function getAnswer(formData, questionTitle) {
  const answer = formData.find(item => item.question === questionTitle);
  return answer ? answer.answer : '';
}

/**
 * 通知前端有新数据（使用 SSE 示例）
 */
function notifyFrontend(data) {
  // 遍历所有连接的客户端，发送更新
  clients.forEach(client => {
    client.res.write(`data: ${JSON.stringify(data)}\n\n`);
  });
}

// SSE 端点（供前端实时接收更新）
let clients = [];
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const clientId = Date.now();
  clients.push({ id: clientId, res });

  req.on('close', () => {
    clients = clients.filter(c => c.id !== clientId);
  });
});

// 获取所有报名数据
app.get('/api/registrations', (req, res) => {
  res.json(registrations);
});

app.listen(3001, () => {
  console.log('Webhook 服务运行在 http://localhost:3001');
});
```

### 2. 配置飞书 Webhook

**在飞书开发者后台配置：**

1. 进入你的飞书应用 → **事件订阅**
2. 填写 **请求地址**：`https://your-server.com/webhook/feishu-form`
3. 开启以下事件订阅：
   - `form.submit` - 表单提交事件
4. 点击 **验证**，飞书会发送一个挑战请求，你的服务器需要正确响应

### 3. 前端实时接收更新

```typescript
// src/hooks/useWebhook.ts
import { useEffect, useState } from 'react';

export function useRealtimeRegistrations() {
  const [registrations, setRegistrations] = useState([]);

  useEffect(() => {
    // 首先加载历史数据
    fetch('/api/registrations')
      .then(res => res.json())
      .then(data => setRegistrations(data));

    // 建立 SSE 连接接收实时更新
    const eventSource = new EventSource('/api/stream');
    
    eventSource.onmessage = (event) => {
      const newRegistration = JSON.parse(event.data);
      setRegistrations(prev => [newRegistration, ...prev]);
    };

    return () => {
      eventSource.close();
    };
  }, []);

  return registrations;
}
```

## 完整的 Docker 部署配置

```dockerfile
# Dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3001
CMD ["node", "server.js"]
```

```yaml
# docker-compose.yml
version: '3.8'
services:
  webhook-server:
    build: .
    ports:
      - "3001:3001"
    environment:
      - VERIFICATION_TOKEN=${VERIFICATION_TOKEN}
      - ENCRYPT_KEY=${ENCRYPT_KEY}
    volumes:
      - ./data:/app/data  # 持久化存储
```

## 替代方案：轮询（Polling）

如果不能部署后端，可以在前端使用定时轮询：

```typescript
// 轮询获取最新数据
useEffect(() => {
  const interval = setInterval(async () => {
    const response = await fetch('/api/registrations');
    const data = await response.json();
    setRegistrations(data);
  }, 30000); // 每30秒轮询一次

  return () => clearInterval(interval);
}, []);
```

**缺点**：
- 有延迟（最长30秒）
- 浪费资源（不断发请求）
- 飞书 API 有调用频率限制

## 推荐方案总结

| 方案 | 复杂度 | 实时性 | 成本 | 适用场景 |
|------|--------|--------|------|----------|
| **Webhook** | 中 | 实时 | 低 | 推荐方案 |
| 轮询 | 低 | 30秒延迟 | 低 | 简单场景 |
| 云函数 | 低 | 实时 | 中 | Serverless 架构 |

## 下一步建议

1. **快速验证**：先用 ngrok 暴露本地服务测试 webhook
   ```bash
   npx ngrok http 3001
   ```

2. **部署到云端**：使用 Vercel、阿里云函数计算等免费服务

3. **数据存储**：将内存存储替换为 MongoDB 或 PostgreSQL

4. **安全加固**：
   - 启用签名验证
   - 添加 IP 白名单
   - 使用 HTTPS

需要我帮你实现具体的后端代码吗？
