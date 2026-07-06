/**
 * 数据层 - 管理平台指标定义、数据录入、云端存储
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

  // ================== API 地址（自动适配） ==================
  get _apiBase() {
    // 如果通过 Node 服务访问，使用同源 API
    return window.location.origin + '/api';
  },

  // ================== API 请求 ==================

  /** 从服务器获取全部数据 */
  async _fetchAll() {
    try {
      const resp = await fetch(this._apiBase + '/data?t=' + Date.now());
      if (!resp.ok) throw new Error('API 请求失败');
      const result = await resp.json();
      if (result.success && result.data) return result.data;
    } catch (e) {
      console.warn('API 获取失败，使用本地数据:', e.message);
    }
    return null;
  },

  /** 同步本地数据到服务器 */
  async _syncToServer(data) {
    try {
      // 逐条同步（每日期）
      const dates = Object.keys(data);
      for (const dateStr of dates) {
        const dayData = data[dateStr];
        const platforms = Object.keys(dayData);
        for (const platformId of platforms) {
          const result = await this._authFetch(this._apiBase + '/data', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              date: dateStr,
              platform: platformId,
              metrics: dayData[platformId]
            })
          });
          if (!result.success) console.warn('同步失败:', dateStr, platformId);
        }
      }
      return true;
    } catch (e) {
      console.warn('同步到服务器失败:', e.message);
      return false;
    }
  },

  /** 从服务器删除某天数据 */
  async _deleteFromServer(dateStr) {
    try {
      await this._authFetch(this._apiBase + '/data?date=' + dateStr, { method: 'DELETE' });
    } catch (e) {}
  },

  // ================== 数据存储（API + localStorage 双写） ==================

  /** 获取所有数据（先 API 后 localStorage） */
  async getAllAsync() {
    // 先从 API 获取
    const serverData = await this._fetchAll();
    if (serverData) {
      // 更新本地缓存
      this._saveLocal(serverData);
      return serverData;
    }
    // 降级到本地
    return this._getLocal();
  },

  getDayData(platformId, dateStr) {
    const all = this._getLocal();
    return all[dateStr]?.[platformId] || null;
  },

  /** 保存数据（本地 + 云端） */
  async saveDayDataAsync(platformId, dateStr, data) {
    // 本地保存
    this.saveDayData(platformId, dateStr, data);

    // 云端同步
    try {
      const result = await this._authFetch(this._apiBase + '/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: dateStr, platform: platformId, metrics: data })
      });
      return result.success;
    } catch (e) {
      console.warn('云端保存失败，数据已存本地:', e.message);
      return false;
    }
  },

  saveDayData(platformId, dateStr, data) {
    const all = this._getLocal();
    if (!all[dateStr]) all[dateStr] = {};
    all[dateStr][platformId] = data;
    this._saveLocal(all);
  },

  getDayAllPlatforms(dateStr) {
    return this._getLocal()[dateStr] || {};
  },

  getAll() {
    return this._getLocal();
  },

  getAvailableDates() {
    const all = this._getLocal();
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

  _getLocal() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  },

  _saveLocal(all) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(all));
  },

  getPlatformHistory(platformId, limit = 30) {
    const all = this._getLocal();
    const dates = Object.keys(all).sort((a, b) => a.localeCompare(b));
    return dates
      .filter(d => all[d][platformId])
      .slice(-limit)
      .map(d => ({ date: d, ...all[d][platformId] }));
  },

  exportJSON() {
    return JSON.stringify(this._getLocal(), null, 2);
  },

  importJSON(jsonStr) {
    const data = JSON.parse(jsonStr);
    this._saveLocal(data);
    // 尝试同步到云端
    this._syncToServer(data);
  },

  async removeDayAsync(dateStr) {
    this.removeDay(dateStr);
    await this._deleteFromServer(dateStr);
  },

  removeDay(dateStr) {
    const all = this._getLocal();
    delete all[dateStr];
    this._saveLocal(all);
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

  // 平台配置管理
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

  savePlatformCustomConfig(config) {
    localStorage.setItem(this.PLATFORM_CONFIG_KEY, JSON.stringify(config));
  },

  resetPlatformCustomConfig() {
    localStorage.removeItem(this.PLATFORM_CONFIG_KEY);
  },

  getPlatformName(platformId) {
    const platforms = this.getPlatforms();
    const p = platforms.find(pl => pl.id === platformId);
    return p ? p.name : platformId;
  },

  getAuthToken() {
    if (!this._authToken) this._authToken = localStorage.getItem('admin_token');
    return this._authToken;
  },
  setAuthToken(token) {
    this._authToken = token;
    if (token) localStorage.setItem('admin_token', token);
    else localStorage.removeItem('admin_token');
  },

  /** 带 token 的 fetch */
  async _authFetch(url, options = {}) {
    const token = this.getAuthToken();
    if (token) {
      options.headers = options.headers || {};
      options.headers['x-auth-token'] = token;
    }
    const resp = await fetch(url, options);
    const result = await resp.json();
    if (result && result.needLogin) this.setAuthToken(null); // token 失效
    return result;
  },

  /** 检查是否为管理员（有有效 token） */
  async checkAdmin() {
    const token = this.getAuthToken();
    if (!token) return false;
    try {
      const result = await this._authFetch(this._apiBase + '/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
      return result.valid === true;
    } catch { return false; }
  },

  _makeKey(usedKeys) {
    let n = 1;
    while (usedKeys.includes('custom_' + n)) n++;
    return 'custom_' + n;
  },

  /** 同步所有本地数据到云端 */
  async syncAllToCloud() {
    const localData = this._getLocal();
    if (Object.keys(localData).length === 0) return false;
    return await this._syncToServer(localData);
  },

  /** 从云端拉取最新数据 */
  async pullFromCloud() {
    const serverData = await this._fetchAll();
    if (serverData) {
      this._saveLocal(serverData);
      return serverData;
    }
    return null;
  }
};
