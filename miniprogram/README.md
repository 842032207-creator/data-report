# 每日数据汇报 - 微信小程序

## 📱 部署到微信小程序的步骤

### 准备工作

1. **注册小程序账号**
   - 打开 https://mp.weixin.qq.com/
   - 注册 → 选择「个人」类型（免费）
   - 登录后进入「开发」→「开发设置」→ 复制 **AppID**

2. **下载开发者工具**
   - https://developers.weixin.qq.com/miniprogram/dev/devtools/download.html
   - 安装并打开

### 导入项目

1. 打开微信开发者工具 → 选择「小程序」
2. 点击「导入项目」
3. 项目目录选择：本文件夹 `miniprogram/`
4. 填入你的 **AppID**
5. 点击「导入」

### 配置域名白名单

在小程序后台（https://mp.weixin.qq.com/）：
1. 「开发」→「开发管理」→「服务器域名」
2. 添加以下域名到 **request 白名单**：
   - `https://842032207-creator.github.io`
   - `https://*.lhr.life`
3. 添加以下域名到 **web-view 白名单**：
   - `https://842032207-creator.github.io`
   - `https://*.lhr.life`

### 预览和调试

1. 在开发者工具中点击「预览」
2. 用微信扫码即可在手机上体验
3. 默认 WebView 加载的是带后端服务的公网地址

### 上传发布

1. 在开发者工具中点击「上传」
2. 填写版本号（如 1.0.0）
3. 登录小程序后台 →「版本管理」
4. 找到提交的版本 →「提交审核」
5. 审核通过后「发布」

## 🔧 更新 WebView 地址

如果后端服务地址变了，只需要运行：

```bash
bash miniprogram/update-url.sh https://新地址
```

然后在开发者工具中重新上传即可。

## 🔐 管理员密码

默认密码：`admin123`
修改方式：在服务器启动时设置环境变量
```bash
ADMIN_PW=你的新密码 node server.js
```

## 🏗️ 部署后端到云服务器（推荐）

当前后端运行在本地 Mac，通过临时隧道提供公网访问。
如需**永久运行**，推荐部署到云服务：

### 方案一：Render.com（推荐，免费）
1. 把项目 push 到 GitHub
2. 登录 https://render.com → New Web Service
3. 连接 GitHub 仓库
4. 设置：
   - 启动命令: `node server.js`
   - 环境变量: `ADMIN_PW=你的密码`
5. 部署完成，获得 https://xxx.onrender.com 永久地址

### 方案二：Railway / Fly.io
类似 Render，都支持 Node.js，有免费额度。

部署到云后，更新小程序的 WebView 地址即可。
