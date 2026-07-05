#!/bin/bash
# 每日数据汇报 - Android APK 构建脚本
# 使用方法: bash build-apk.sh
# 前置要求: Java JDK 17+, Android Studio, Node.js 18+

set -e

echo "============================================"
echo "  每日数据汇报 - APK 构建工具"
echo "============================================"
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "❌ 未找到 Node.js"
    exit 1
fi
echo "✅ Node.js: $(node -v)"

# 检查 Java
if ! command -v java &> /dev/null; then
    echo "❌ 未找到 Java JDK"
    exit 1
fi
echo "✅ Java: $(java -version 2>&1 | head -1)"

# 检查 ANDROID_HOME
if [ -z "$ANDROID_HOME" ]; then
    if [ -d "$HOME/Library/Android/sdk" ]; then
        export ANDROID_HOME="$HOME/Library/Android/sdk"
    elif [ -d "$HOME/Android/Sdk" ]; then
        export ANDROID_HOME="$HOME/Android/Sdk"
    else
        echo "❌ 未找到 Android SDK，请设置 ANDROID_HOME"
        exit 1
    fi
fi
echo "✅ Android SDK: $ANDROID_HOME"
echo ""

cd "$(dirname "$0")"

echo "📦 安装 npm 依赖..."
npm install @capacitor/core @capacitor/cli @capacitor/android

echo "📱 配置 Android 平台..."
npx cap init 每日数据汇报 com.dailyreport.app
npx cap add android

echo "🔄 同步 Web 资源..."
npx cap sync android

echo "🔨 构建 APK..."
cd android
./gradlew assembleDebug
cd ..

echo ""
echo "============================================"
echo "  ✅ APK 构建完成！"
echo "============================================"
APK_PATH="android/app/build/outputs/apk/debug/app-debug.apk"
if [ -f "$APK_PATH" ]; then
    echo "APK 位置: $APK_PATH"
    echo "大小: $(ls -lh "$APK_PATH" | awk '{print $5}')"
fi
