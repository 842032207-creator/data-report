/**
 * 数据层 - 管理平台指标定义、数据录入、本地存储
 */

const DataStore = {
  VERSION: 1,

  DEFAULT_PLATFORMS: [
    {
      id: 'douyin',
      name: '抖音',
      icon: '🎵',
      metrics: [
        { key: 'fans', label: '粉丝数', type: 'number', suffix: '人' },
        { key: 'newFans', label: '新增粉丝', type: 'number', suffix: '人' },
        { key: 'likes', label: '视频点赞', type: 'number', suffix: '个' },
        { key: 'comments', label: '视频评论', type: 'number', suffix: '条' },
        { key: 'shares', label: '视频分享', type: 'number', suffix: '次' },
        { key: 'views', label: '播放量', type: 'number', suffix: '次' },
      ]
    },
    {
      id: 'xiaohongshu',
      name: '小红书',
      icon: '📕',
      metrics: [
        { key: 'fans', label: '粉丝数', type: 'number', suffix: '人' },
        { key: 'newFans', label: '新增粉丝', type: 'number', suffix: '人' },
        { key: 'likes', label: '点赞收藏', type: 'number', suffix: '个' },
        { key: 'comments', label: '评论数', type: 'number', suffix: '条' },
        { key: 'notes', label: '笔记数', type: 'number', suffix: '篇' },
      ]
    },
    {
      id: 'laike',
      name: '来客',
      icon: '🏪',
      metrics: [
        { key: 'fans', label: '粉丝数', type: 'number', suffix: '人' },
        { key: 'newFans', label: '新增粉丝', type: 'number', suffix: '人' },
        { key: 'likes', label: '点赞数', type: 'number', suffix: '个' },
        { key: 'comments', label: '评论数', type: 'number', suffix: '条' },
        { key: 'shares', label: '分享数', type: 'number', suffix: '次' },
        { key: 'views', label: '播放量', type: 'number', suffix: '次' },
      ]
    },
    {
      id: 'meituan',
      name: '美团&大众点评',
      icon: '🍜',
      metrics: [
        { key: 'pageviews', label: '浏览量', type: 'number', suffix: '次' },
        { key: 'bookmarks', label: '收藏数', type: 'number', suffix: '个' },
        { key: 'reviews', label: '评价数', type: 'number', suffix: '条' },
        { key: 'rating', label: '评分', type: 'float', suffix: '分' },
        { key: 'newBookmarks', label: '新增收藏', type: 'number', suffix: '个' },
      ]
    },
    {
      id: 'shipinhao',
      name: '视频号',
      icon: '📹',
      metrics: [
        { key: 'fans', label: '粉丝数', type: 'number', suffix: '人' },
        { key: 'newFans', label: '新增粉丝', type: 'number', suffix: '人' },
        { key: 'likes', label: '点赞数', type: 'number', suffix: '个' },
        { key: 'comments', label: '评论数', type: 'number', suffix: '条' },
        { key: 'shares', label: '分享数', type: 'number', suffix: '次' },
        { key: 'views', label: '播放量', type: 'number', suffix: '次' },
      ]
    },
  ],

  STORAGE_KEY: 'daily_data_report',
  PLATFORM_CONFIG_KEY: 'platform_custom_config',

  /** 获取平台配置（优先返回用户自定义配置） */
  getPlatforms() {
    try {
      const raw = localStorage.getItem(this.PLATFORM_CONFIG_KEY);
      if (raw) {
        const custom = JSON.parse(raw);
        if (Array.isArray(custom) && custom.length > 0) return custom;
      }
    } catch (e) {}
    return this.DEFAULT_PLATFORMS;
  },

  /** 保存自定义平台配置 */
  savePlatformCustomConfig(config) {
    localStorage.setItem(this.PLATFORM_CONFIG_KEY, JSON.stringify(config));
  },

  /** 重置为默认平台配置 */
  resetPlatformCustomConfig() {
    localStorage.removeItem(this.PLATFORM_CONFIG_KEY);
  },

  /** 获取平台名称 */
  getPlatformName(platformId) {
    const platforms = this.getPlatforms();
    const p = platforms.find(pl => pl.id === platformId);
    return p ? p.name : platformId;
  },

  /** 生成唯一key */
  _makeKey(usedKeys) {
    let n = 1;
    while (usedKeys.includes('custom_' + n)) n++;
    return 'custom_' + n;
  },

  getDayData(platformId, dateStr) {
    const all = this.getAll();
    return all[dateStr]?.[platformId] || null;
  },

  saveDayData(platformId, dateStr, data) {
    const all = this.getAll();
    if (!all[dateStr]) all[dateStr] = {};
    all[dateStr][platformId] = data;
    this._saveAll(all);
  },

  getDayAllPlatforms(dateStr) {
    return this.getAll()[dateStr] || {};
  },

  getAll() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  },

  getAvailableDates() {
    const all = this.getAll();
    return Object.keys(all).sort((a, b) => b.localeCompare(a));
  },

  getYesterdayStr() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return this._formatDate(d);
  },

  getTodayStr() {
    return this._formatDate(new Date());
  },

  _formatDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  _saveAll(all) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(all));
  },

  getPlatformHistory(platformId, limit = 30) {
    const all = this.getAll();
    const dates = Object.keys(all).sort((a, b) => a.localeCompare(b));
    return dates
      .filter(d => all[d][platformId])
      .slice(-limit)
      .map(d => ({ date: d, ...all[d][platformId] }));
  },

  exportJSON() {
    return JSON.stringify(this.getAll(), null, 2);
  },

  importJSON(jsonStr) {
    const data = JSON.parse(jsonStr);
    this._saveAll(data);
  },

  removeDay(dateStr) {
    const all = this.getAll();
    delete all[dateStr];
    this._saveAll(all);
  },

  formatNum(n) {
    if (n === null || n === undefined || n === '') return '—';
    const num = Number(n);
    if (isNaN(num)) return '—';
    if (num >= 10000) {
      return (num / 10000).toFixed(1) + '万';
    }
    return num.toLocaleString();
  },

  formatChangePct(current, previous) {
    if (!previous || previous === 0) return null;
    const pct = ((current - previous) / previous) * 100;
    const sign = pct >= 0 ? '+' : '';
    return `${sign}${pct.toFixed(1)}%`;
  },

  formatChangeAbs(current, previous) {
    if (previous === null || previous === undefined) return null;
    const diff = current - previous;
    const sign = diff >= 0 ? '+' : '';
    return `${sign}${diff.toLocaleString()}`;
  },
};
