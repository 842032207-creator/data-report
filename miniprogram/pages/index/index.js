// 小程序首页 - WebView 加载数据汇报应用
const app = getApp()

Page({
  data: {
    // 后端地址（含数据同步和权限管理）
    webUrl: 'https://daily-data-report.onrender.com'
  },

  onLoad() {
    console.log('加载:', this.data.webUrl)
  },

  onShow() {},

  onMessage(e) {
    console.log('收到消息:', e.detail)
  },

  onPullDownRefresh() {
    wx.showLoading({ title: '刷新中...' })
    this.setData({ webUrl: this.data.webUrl + '?t=' + Date.now() })
    setTimeout(() => { wx.hideLoading(); wx.stopPullDownRefresh() }, 1000)
  },

  onShareAppMessage() {
    return {
      title: '每日数据汇报 - 多平台数据看板',
      path: '/pages/index/index',
      imageUrl: '/images/icon-192.png'
    }
  },

  onShareTimeline() {
    return { title: '每日数据汇报', query: '' }
  }
})
