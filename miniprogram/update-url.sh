#!/bin/bash
# 更新小程序 WebView URL
# 用法: bash update-url.sh https://你的新地址

URL=${1:-"https://1b218341d50d6a.lhr.life"}
sed -i '' "s|webUrl: '.*'|webUrl: '$URL'|" pages/index/index.js
echo "✅ WebView URL 已更新为: $URL"
