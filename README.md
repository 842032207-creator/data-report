# 每日数据汇报

多平台每日数据录入、对比、智能分析与报告生成工具。

## 🎯 功能

- **数据看板** — 五大平台数据概览，与昨日对比
- **数据录入** — 按平台分类录入每日指标
- **智能分析** — 自动生成日环比、平台排行、异常检测
- **数据报告** — 生成完整日报，支持复制和下载
- **指标管理** — 自定义平台和指标名称

## 📊 数据组

抖音 | 小红书 | 来客 | 美团&大众点评 | 视频号

## 🎨 设计风格

iOS 原生设计语言：
- SF Pro 字体、底部 Tab Bar 导航
- 毛玻璃效果、系统组件化
- 支持深色模式自动适配
- 安全区域适配

## 📱 在 Android 上安装（免 APK）

当前版本已支持 PWA（渐进式 Web 应用），Android Chrome 可直接安装：

1. 用 Android 手机打开 `file:///Users/apple/Documents/数据app项目/index.html`
   或部署到服务器后访问
2. 点击 Chrome 菜单 → "添加到主屏幕"
3. 应用将以全屏原生体验运行

或者使用在线工具转换为 APK：
- [PWABuilder](https://www.pwabuilder.com/) — 上传 `manifest.json` 生成 APK
- [AppMaker](https://appmaker.xyz/pwa-to-apk) — PWA 转 APK

## 🔨 自行构建 APK

### 前置要求
- Java JDK 17+（[下载](https://adoptium.net/)）
- Android Studio（[下载](https://developer.android.com/studio)）
- Node.js 18+（[下载](https://nodejs.org/)）

### 一键构建

```bash
bash build-apk.sh
```

### 手动构建

```bash
# 1. 安装依赖
npm install

# 2. 初始化 Capacitor
npx cap init 每日数据汇报 com.dailyreport.app

# 3. 添加 Android 平台
npx cap add android

# 4. 同步 Web 资源
npx cap sync android

# 5. 构建 APK
cd android
./gradlew assembleDebug
```

APK 生成路径: `android/app/build/outputs/apk/debug/app-debug.apk`

### 使用 Android Studio

打开 `android/` 目录，点击 Build → Build Bundle(s) / APK(s) → Build APK(s)

## 📁 项目结构

```
├── index.html           # 主页面（iOS 风格）
├── manifest.json        # PWA 配置
├── sw.js                # Service Worker
├── capacitor.config.json # Capacitor 配置
├── build-apk.sh         # APK 构建脚本
├── css/style.css        # iOS 设计风格样式
├── js/
│   ├── data.js          # 数据层
│   ├── analysis.js      # 分析引擎
│   └── app.js           # 应用逻辑
└── icons/               # 应用图标（含 iOS 圆角版）
```
