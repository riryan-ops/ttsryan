# 部署指南

## 方式一：Docker部署（推荐）

### 1. 构建项目
```bash
cd 项目根目录
npm run build
```

### 2. Docker部署
```bash
cd deploy
docker-compose up -d
```

访问 http://localhost 即可

## 方式二：云服务器Nginx部署

### 1. 构建
```bash
npm run build
```

### 2. 上传到服务器
```bash
scp -r dist/* root@你的服务器IP:/var/www/html/
```

### 3. 安装Nginx
```bash
sudo apt update
sudo apt install nginx
```

### 4. 配置Nginx
将 `nginx.conf` 内容复制到 `/etc/nginx/sites-available/default`

```bash
sudo nginx -s reload
```

## 方式三：Vercel/Netlify（免费）

1. 推送代码到GitHub
2. 登录 Vercel 或 Netlify
3. 导入项目自动部署

## 方式四：国内OSS

阿里云OSS/腾讯云COS开启静态网站托管，上传dist文件夹内容。

---

**重要**：部署后请在系统设置页面配置你的公网域名，确保问卷链接可正常访问！