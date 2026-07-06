/**
 * 主应用逻辑 - iOS 风格
 */

const App = {
  currentPage: 'dashboard',
  currentEntryPlatform: 0,
  _currentReportText: '',

  init() {
    this.initDateInputs();
    this.initNavigation();
    this.initEntryPage();
    this.initAnalysisPage();
    this.initReportPage();
    this.initHistoryPage();
    this.initDataMgmt();
    this.initMgmtPage();
    this.showPage('dashboard');
    // 云端同步（后台静默）
    this.syncFromCloud();
    this._checkAdmin();
    // 登录对话框事件
    document.getElementById('btnLoginConfirm').addEventListener('click', () => this.doLogin());
    document.getElementById('btnLoginCancel').addEventListener('click', () => {
      document.getElementById('loginOverlay').style.display = 'none';
    });
    document.getElementById('loginPwd').addEventListener('keyup', (e) => {
      if (e.key === 'Enter') this.doLogin();
    });
  },

  toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  },

  initDateInputs() {
    const today = DataStore.getTodayStr();
    document.getElementById('entryDate').value = today;
    document.getElementById('analysisDate').value = today;
    document.getElementById('reportDate').value = today;
    document.getElementById('todayDisplay').textContent = today;
  },

  // ========== 导航（底栏 Tab） ==========

  initNavigation() {
    document.querySelectorAll('.tab-item').forEach(item => {
      item.addEventListener('click', () => {
        this.showPage(item.dataset.page);
      });
    });
  },

  showPage(pageId) {
    this.currentPage = pageId;
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
    document.getElementById(`page-${pageId}`).classList.add('active');
    const tab = document.querySelector(`.tab-item[data-page="${pageId}"]`);
    if (tab) tab.classList.add('active');

    const titles = {
      dashboard: '数据看板',
      entry: '数据录入',
      analysis: '智能分析',
      report: '数据报告',
      history: '历史数据',
      mgmt: '指标管理',
    };
    document.getElementById('pageTitle').textContent = titles[pageId];

    switch (pageId) {
      case 'dashboard': this.renderDashboard(); break;
      case 'entry':
        if (!this._isAdmin) { this._showLoginPrompt(); return; }
        this.renderEntryPlatformTabs(); break;
      case 'history': this.renderHistory(); break;
      case 'mgmt':
        if (!this._isAdmin) { this._showLoginPrompt(); return; }
        this.renderMgmt(); break;
    }
  },

  // ========== 看板 ==========

  renderDashboard() {
    const today = DataStore.getTodayStr();
    const yesterday = DataStore.getYesterdayStr();
    const comparison = Analyzer.compareDayOverDay(today, yesterday);
    const grid = document.getElementById('dashboardGrid');
    const summaryEl = document.getElementById('dashboardSummary');

    let hasAnyData = false;
    let html = '';
    const platforms = DataStore.getPlatforms();

    for (const platform of platforms) {
      const result = comparison[platform.id];
      if (!result.hasData) {
        html += `
          <div class="stat-card">
            <div class="stat-header">
              <span class="stat-icon">${platform.icon}</span>
              <span class="stat-name">${platform.name}</span>
            </div>
            <div class="no-data">暂无数据</div>
          </div>
        `;
        continue;
      }
      hasAnyData = true;

      let bodyHtml = '';
      for (const metric of platform.metrics) {
        const m = result.metrics[metric.key];
        if (!m) {
          bodyHtml += `<div class="stat-row"><span class="stat-label">${metric.label}</span><span>—</span></div>`;
          continue;
        }
        let changeHtml = '';
        if (m.changePct !== null) {
          const cls = m.changePct > 0 ? 'up' : m.changePct < 0 ? 'down' : 'neutral';
          const sign = m.changePct >= 0 ? '+' : '';
          changeHtml = `<span class="stat-change ${cls}">${sign}${m.changePct.toFixed(1)}%</span>`;
        } else {
          changeHtml = `<span class="stat-change neutral">首日</span>`;
        }
        bodyHtml += `<div class="stat-row"><span class="stat-label">${metric.label}</span><span><span class="stat-value">${DataStore.formatNum(m.current)}</span>${changeHtml}</span></div>`;
      }

      html += `
        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-icon">${platform.icon}</span>
            <span class="stat-name">${platform.name}</span>
          </div>
          <div class="stat-body">${bodyHtml}</div>
        </div>`;
    }

    grid.innerHTML = html;

    if (!hasAnyData) {
      summaryEl.innerHTML = `<div class="empty-state"><div class="empty-icon">📊</div><p>暂无数据</p><p class="hint">前往「录入」页面开始录入</p></div>`;
    } else {
      const analysis = Analyzer.analyze(today);
      const cls = analysis.overall;
      summaryEl.innerHTML = `<div class="analysis-summary">${analysis.summary}</div><span class="analysis-overall ${cls}">${cls === 'positive' ? '📈 整体向好' : cls === 'negative' ? '📉 需加关注' : '➖ 整体平稳'}</span>`;
    }
  },

  // ========== 数据录入 ==========

  initEntryPage() {
    document.getElementById('btnSaveEntry').addEventListener('click', () => this.saveEntry());
    document.getElementById('btnClearEntry').addEventListener('click', () => this.clearEntry());
    document.getElementById('entryDate').addEventListener('change', () => {
      this.renderEntryPlatformTabs();
    });
  },

  renderEntryPlatformTabs() {
    const platforms = DataStore.getPlatforms();
    const tabsEl = document.getElementById('platformTabs');
    let html = '';
    platforms.forEach((p, i) => {
      const active = i === this.currentEntryPlatform ? 'active' : '';
      html += `<button class="ios-segment-btn ${active}" data-platform-index="${i}">${p.icon} ${p.name}</button>`;
    });
    tabsEl.innerHTML = html;
    tabsEl.querySelectorAll('.ios-segment-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.currentEntryPlatform = parseInt(btn.dataset.platformIndex);
        this.renderEntryPlatformTabs();
      });
    });
    this.renderEntryForm();
  },

  renderEntryForm() {
    const platforms = DataStore.getPlatforms();
    const platform = platforms[this.currentEntryPlatform];
    const dateStr = document.getElementById('entryDate').value;
    const existingData = DataStore.getDayData(platform.id, dateStr);
    const inputsEl = document.getElementById('metricInputs');

    let html = '';
    for (let i = 0; i < platform.metrics.length; i += 2) {
      html += '<div class="form-row">';
      for (let j = i; j < Math.min(i + 2, platform.metrics.length); j++) {
        const metric = platform.metrics[j];
        const val = existingData?.[metric.key] ?? '';
        html += `<div class="form-group"><label>${metric.label}</label><input type="number" step="${metric.type === 'float' ? '0.1' : '1'}" min="0" id="input-${metric.key}" value="${val}" placeholder="${metric.suffix}"></div>`;
      }
      html += '</div>';
    }
    inputsEl.innerHTML = html;
    this.updateEntryStatus(platform, dateStr);
    const fi = inputsEl.querySelector('input');
    if (fi) fi.focus();
  },

  updateEntryStatus(platform, dateStr) {
    const statusEl = document.getElementById('entryStatus');
    const existing = DataStore.getDayData(platform.id, dateStr);
    if (existing) {
      const count = Object.keys(existing).filter(k => existing[k] !== '' && existing[k] !== null).length;
      statusEl.className = 'entry-status';
      statusEl.innerHTML = `✅ ${platform.name} · ${dateStr} 已有${count}项数据`;
    } else {
      statusEl.className = 'entry-status empty';
      statusEl.innerHTML = `📌 ${platform.name} · ${dateStr} 尚未录入`;
    }
  },

  saveEntry() {
    const platforms = DataStore.getPlatforms();
    const platform = platforms[this.currentEntryPlatform];
    const dateStr = document.getElementById('entryDate').value;
    const data = {};
    for (const metric of platform.metrics) {
      const input = document.getElementById(`input-${metric.key}`);
      if (input) {
        const val = input.value.trim();
        data[metric.key] = val === '' ? null : metric.type === 'float' ? parseFloat(val) : parseInt(val, 10);
      }
    }
    DataStore.saveDayData(platform.id, dateStr, data);
    // 同步到云端
    DataStore.saveDayDataAsync(platform.id, dateStr, data);
    this.toast(`✅ ${platform.name} 已保存并同步`, 'success');
    this.renderEntryForm();
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  clearEntry() {
    document.querySelectorAll('#metricInputs input').forEach(i => i.value = '');
    this.toast('已清空', 'info');
  },

  // ========== 智能分析 ==========

  initAnalysisPage() {
    document.getElementById('btnRunAnalysis').addEventListener('click', () => this.runAnalysis());
    document.getElementById('analysisDate').addEventListener('change', () => this.runAnalysis());
  },

  runAnalysis() {
    const dateStr = document.getElementById('analysisDate').value;
    const analysis = Analyzer.analyze(dateStr);
    const contentEl = document.getElementById('analysisContent');
    if (analysis.platformSummaries.length === 0) {
      contentEl.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>${dateStr} 暂无数据</p></div>`;
      return;
    }
    const cls = analysis.overall;
    let html = `<div class="ios-card" style="padding:16px"><div class="analysis-summary">${analysis.summary}</div><span class="analysis-overall ${cls}">${cls === 'positive' ? '📈 整体向好' : cls === 'negative' ? '📉 需加关注' : '➖ 整体平稳'}</span></div>`;

    if (analysis.platformSummaries.length > 1) {
      html += `<div class="ios-card"><div class="ios-list-item" style="font-weight:600;font-size:15px">🏆 平台排行</div>`;
      const sorted = [...analysis.platformSummaries].sort((a, b) => b.score - a.score);
      for (let i = 0; i < sorted.length; i++) {
        const ps = sorted[i];
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i+1}.`;
        html += `<div class="analysis-detail-item"><div class="detail-title">${medal} ${ps.icon} ${ps.name}</div><div class="detail-content">📈 ${ps.upCount}项上升 · 📉 ${ps.downCount}项下降</div></div>`;
      }
      html += `</div>`;
    }

    html += `<div class="ios-card"><div class="ios-list-item" style="font-weight:600;font-size:15px">📋 详细分析</div>`;
    for (const detail of analysis.details) {
      html += `<div class="analysis-detail-item"><div class="detail-title">${detail.title}</div><div class="detail-content">${detail.content}</div></div>`;
    }
    html += `</div>`;
    contentEl.innerHTML = html;
  },

  // ========== 数据报告 ==========

  initReportPage() {
    document.getElementById('btnGenReport').addEventListener('click', () => this.generateReport());
    document.getElementById('btnCopyReport').addEventListener('click', () => this.copyReport());
    document.getElementById('btnDownloadReport').addEventListener('click', () => this.downloadReport());
  },

  generateReport() {
    const dateStr = document.getElementById('reportDate').value;
    const report = Analyzer.generateReport(dateStr);
    const contentEl = document.getElementById('reportContent');
    const actionsEl = document.getElementById('reportActions');
    if (report.analysis.platformSummaries.length === 0) {
      contentEl.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div><p>${dateStr} 暂无数据</p></div>`;
      actionsEl.style.display = 'none';
      return;
    }
    contentEl.innerHTML = `<div class="report-preview">${this.escapeHtml(report.text)}</div>`;
    actionsEl.style.display = 'flex';
    this._currentReportText = report.text;
  },

  copyReport() {
    if (!this._currentReportText) return;
    navigator.clipboard.writeText(this._currentReportText).then(() => {
      this.toast('✅ 已复制', 'success');
    }).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = this._currentReportText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      this.toast('✅ 已复制', 'success');
    });
  },

  downloadReport() {
    if (!this._currentReportText) return;
    const dateStr = document.getElementById('reportDate').value;
    const blob = new Blob([this._currentReportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `每日数据简报_${dateStr}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast('✅ 已下载', 'success');
  },

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },

  // ========== 历史数据 ==========

  initHistoryPage() {},

  renderHistory() {
    const dates = DataStore.getAvailableDates();
    const el = document.getElementById('historyContent');
    if (dates.length === 0) {
      el.innerHTML = `<div class="empty-state"><div class="empty-icon">📅</div><p>暂无历史数据</p></div>`;
      return;
    }
    let html = `<div class="ios-card">`;
    for (const dateStr of dates) {
      const dayData = DataStore.getDayAllPlatforms(dateStr);
      const platformCount = Object.keys(dayData).length;
      const platforms = DataStore.getPlatforms();
      const names = Object.keys(dayData).map(id => {
        const p = platforms.find(pl => pl.id === id);
        return p ? `${p.icon}${p.name}` : id;
      });
      html += `<div class="history-item"><div><div class="history-date">${dateStr}</div><div class="sub">${platformCount}个平台 · ${names.join(' ')}</div></div><div class="history-action"><button onclick="App.viewHistoryDay('${dateStr}')">查看</button><button onclick="App.deleteHistoryDay('${dateStr}')">删除</button></div></div>`;
    }
    html += `</div>`;
    el.innerHTML = html;
  },

  viewHistoryDay(dateStr) {
    document.getElementById('entryDate').value = dateStr;
    this.showPage('entry');
    this.toast(`已切换到 ${dateStr}`, 'info');
  },

  deleteHistoryDay(dateStr) {
    if (!confirm(`确定删除 ${dateStr} 的所有数据？`)) return;
    DataStore.removeDay(dateStr);
    DataStore.removeDayAsync(dateStr);
    this.renderHistory();
    this.toast(`已删除 ${dateStr}（含云端）`, 'info');
    if (this.currentPage === 'dashboard') this.renderDashboard();
  },

  // ========== 数据管理 ==========

  initDataMgmt() {
    document.getElementById('btnExport').addEventListener('click', () => this.exportData());
    document.getElementById('btnImport').addEventListener('click', () => {
      document.getElementById('importFile').click();
    });
    document.getElementById('importFile').addEventListener('change', (e) => this.importData(e));
  },

  exportData() {
    const json = DataStore.exportJSON();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `每日数据备份_${DataStore.getTodayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast('✅ 已导出', 'success');
  },

  importData(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        DataStore.importJSON(evt.target.result);
        this.toast('✅ 导入成功', 'success');
        this.renderHistory();
        if (this.currentPage === 'dashboard') this.renderDashboard();
      } catch {
        this.toast('❌ 导入失败', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  },

  // ========== 指标管理 ==========

  initMgmtPage() {
    document.getElementById('btnSaveConfig').addEventListener('click', () => this.saveMgmtConfig());
    document.getElementById('btnAddPlatform').addEventListener('click', () => this.addPlatform());
    document.getElementById('btnResetConfig').addEventListener('click', () => this.resetMgmtConfig());
  },

  renderMgmt() {
    const platforms = DataStore.getPlatforms();
    const el = document.getElementById('mgmtContent');
    const usingCustom = localStorage.getItem(DataStore.PLATFORM_CONFIG_KEY) !== null;
    let html = `<div style="font-size:13px;color:var(--ios-text3);padding:0 4px 12px">${usingCustom ? '✅ 使用自定义配置' : 'ℹ️ 使用默认配置，修改后将自动保存'}</div>`;

    for (let pi = 0; pi < platforms.length; pi++) {
      const p = platforms[pi];
      html += `<div class="mgmt-platform-card"><div class="plat-header"><div class="plat-header-left"><span style="font-size:20px">${p.icon}</span><input type="text" class="mgmt-pname" data-pi="${pi}" value="${App._escAttr(p.name)}" style="width:130px"><input type="text" class="mgmt-picon" data-pi="${pi}" value="${App._escAttr(p.icon)}" style="width:40px;text-align:center"><span style="font-size:11px;color:var(--ios-text3)">${p.id}</span></div><button class="btn-sm btn-sm-danger mgmt-del-platform" data-pi="${pi}">删除</button></div>`;

      html += `<table class="mgmt-table"><thead><tr><th>指标名称</th><th>字段</th><th>类型</th><th>单位</th><th style="text-align:center;width:50px">操作</th></tr></thead><tbody>`;

      for (let mi = 0; mi < p.metrics.length; mi++) {
        const m = p.metrics[mi];
        html += `<tr><td><input type="text" class="mgmt-mlabel" data-pi="${pi}" data-mi="${mi}" value="${App._escAttr(m.label)}"></td>`;
        html += `<td><code>${m.key}</code></td>`;
        html += `<td><select class="mgmt-mtype" data-pi="${pi}" data-mi="${mi}"><option value="number" ${m.type === 'number' ? 'selected' : ''}>数字</option><option value="float" ${m.type === 'float' ? 'selected' : ''}>小数</option></select></td>`;
        html += `<td><input type="text" class="mgmt-msuffix" data-pi="${pi}" data-mi="${mi}" value="${App._escAttr(m.suffix)}"></td>`;
        html += `<td style="text-align:center"><button class="btn-sm btn-sm-danger mgmt-del-metric" data-pi="${pi}" data-mi="${mi}">✕</button></td></tr>`;
      }

      html += `</tbody></table><div style="padding:8px 16px;border-top:0.5px solid var(--ios-separator)"><button class="btn-sm btn-sm-secondary mgmt-add-metric" data-pi="${pi}">➕ 添加指标</button></div></div>`;
    }

    el.innerHTML = html;

    el.querySelectorAll('.mgmt-del-metric').forEach(btn => {
      btn.addEventListener('click', () => {
        const pi = parseInt(btn.dataset.pi);
        const mi = parseInt(btn.dataset.mi);
        if (confirm('删除这个指标？')) {
          DataStore.getPlatforms()[pi].metrics.splice(mi, 1);
          this.renderMgmt();
        }
      });
    });
    el.querySelectorAll('.mgmt-add-metric').forEach(btn => {
      btn.addEventListener('click', () => {
        const pi = parseInt(btn.dataset.pi);
        const platforms = DataStore.getPlatforms();
        const usedKeys = platforms[pi].metrics.map(m => m.key);
        const newKey = DataStore._makeKey(usedKeys);
        platforms[pi].metrics.push({ key: newKey, label: '新指标', type: 'number', suffix: '' });
        this.renderMgmt();
      });
    });
    el.querySelectorAll('.mgmt-del-platform').forEach(btn => {
      btn.addEventListener('click', () => {
        const pi = parseInt(btn.dataset.pi);
        if (confirm('删除这个平台及其指标？')) {
          DataStore.getPlatforms().splice(pi, 1);
          this.renderMgmt();
        }
      });
    });
  },

  _escAttr(str) {
    return String(str).replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  },

  addPlatform() {
    const platforms = DataStore.getPlatforms();
    const usedKeys = platforms.map(p => p.id);
    const customNums = usedKeys.filter(k => k.startsWith('custom_')).map(k => parseInt(k.replace('custom_','')) || 0);
    const nextNum = customNums.length > 0 ? Math.max(...customNums) + 1 : 1;
    platforms.push({ id: 'custom_' + nextNum, name: '新平台', icon: '\uD83D\uDCF1', metrics: [{ key: 'metric1', label: '指标1', type: 'number', suffix: '' }, { key: 'metric2', label: '指标2', type: 'number', suffix: '' }] });
    this.renderMgmt();
  },

  resetMgmtConfig() {
    if (!confirm('恢复默认配置？自定义修改将丢失。')) return;
    DataStore.resetPlatformCustomConfig();
    this.renderMgmt();
    if (this.currentPage === 'dashboard' || this.currentPage === 'entry') this.showPage(this.currentPage);
    this.toast('已恢复默认', 'info');
  },

  saveMgmtConfig() {
    const platforms = DataStore.getPlatforms();
    document.querySelectorAll('.mgmt-pname').forEach((inp, i) => { platforms[i].name = inp.value.trim() || platforms[i].name; });
    document.querySelectorAll('.mgmt-picon').forEach((inp, i) => { platforms[i].icon = inp.value.trim() || platforms[i].icon; });
    document.querySelectorAll('.mgmt-mlabel').forEach(inp => {
      const pi = parseInt(inp.dataset.pi), mi = parseInt(inp.dataset.mi);
      platforms[pi].metrics[mi].label = inp.value.trim() || platforms[pi].metrics[mi].label;
    });
    document.querySelectorAll('.mgmt-mtype').forEach(sel => {
      const pi = parseInt(sel.dataset.pi), mi = parseInt(sel.dataset.mi);
      platforms[pi].metrics[mi].type = sel.value;
    });
    document.querySelectorAll('.mgmt-msuffix').forEach(inp => {
      const pi = parseInt(inp.dataset.pi), mi = parseInt(inp.dataset.mi);
      platforms[pi].metrics[mi].suffix = inp.value.trim();
    });
    DataStore.savePlatformCustomConfig(platforms);
    this.toast('✅ 配置已保存', 'success');
  },


  // ========== 权限管理 ==========

  _isAdmin: false,

  async _checkAdmin() {
    this._isAdmin = await DataStore.checkAdmin();
    this._updateAdminUI();
  },

  _updateAdminUI() {
    // 更新导航栏管理状态
    var navBadge = document.getElementById('navBadge');
    if (!navBadge) {
      navBadge = document.createElement('span');
      navBadge.id = 'navBadge';
      navBadge.className = 'admin-badge';
      navBadge.style.marginLeft = '8px';
      var navRight = document.querySelector('.nav-bar-inner') || document.querySelector('.nav-date');
      if (navRight && navRight.parentNode) {
        var container = document.createElement('div');
        container.style.display = 'flex';
        container.style.alignItems = 'center';
        container.appendChild(navRight);
        container.appendChild(navBadge);
        navRight.parentNode.insertBefore(container, navRight);
        container.querySelector('.nav-date').style.marginRight = '8px';
      }
    }
    if (navBadge) {
      navBadge.textContent = this._isAdmin ? '👑 管理员' : '👁️ 浏览';
      navBadge.style.background = this._isAdmin ? '#E8F5E9' : 'var(--ios-gray6)';
      navBadge.style.color = this._isAdmin ? '#2E7D32' : 'var(--ios-text3)';
    }
    // 更新管理页面的状态和退出按钮
    var mgmtBadge = document.getElementById('adminBadge');
    var adminPanel = document.getElementById('adminPanel');
    if (mgmtBadge) {
      mgmtBadge.textContent = this._isAdmin ? '👑 管理员模式' : '👁️ 浏览模式';
      mgmtBadge.style.background = this._isAdmin ? '#E8F5E9' : 'var(--ios-gray6)';
      mgmtBadge.style.color = this._isAdmin ? '#2E7D32' : 'var(--ios-text3)';
    }
    if (adminPanel) {
      adminPanel.style.display = this._isAdmin ? 'block' : 'none';
    }
  },

  /** 弹出登录对话框 */
  _showLoginPrompt() {
    document.getElementById('loginPwd').value = '';
    document.getElementById('loginErrorMsg').textContent = '';
    document.getElementById('loginOverlay').style.display = 'flex';
    setTimeout(() => document.getElementById('loginPwd').focus(), 300);
    this.toast('🔐 请先以管理员身份登录', 'info');
  },

  /** 管理员登录 */
  async doLogin() {
    var pwd = document.getElementById('loginPwd').value;
    if (!pwd) { document.getElementById('loginErrorMsg').textContent = '请输入密码'; return; }
    try {
      var resp = await fetch(DataStore._apiBase + '/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd })
      });
      var result = await resp.json();
      if (result.success) {
        DataStore.setAuthToken(result.token);
        this._isAdmin = true;
        document.getElementById('loginOverlay').style.display = 'none';
        this.toast('✅ 管理员登录成功', 'success');
        this._updateAdminUI();
        if (this.currentPage === 'entry' || this.currentPage === 'mgmt') {
          this.showPage(this.currentPage);
        }
      } else {
        document.getElementById('loginErrorMsg').textContent = '❌ 密码错误，请重试';
      }
    } catch (e) {
      document.getElementById('loginErrorMsg').textContent = '❌ 网络错误，请稍后重试';
    }
  },

  /** 退出管理 */
  doLogout() {
    DataStore.setAuthToken(null);
    this._isAdmin = false;
    document.getElementById('loginOverlay').style.display = 'none';
    this.toast('已退出管理', 'info');
    this._updateAdminUI();
    if (this.currentPage === 'entry' || this.currentPage === 'mgmt') {
      this.showPage('dashboard');
    }
  },

  // ========== 云端同步 ==========

  /** 从云端拉取数据 */
  async syncFromCloud() {
    try {
      const data = await DataStore.pullFromCloud();
      if (data && Object.keys(data).length > 0) {
        // 刷新当前页面
        if (this.currentPage === 'dashboard') this.renderDashboard();
      }
    } catch (e) {}
  },

  /** 手动触发全量同步 */
  async doFullSync() {
    this.toast('🔄 正在同步...', 'info');
    // 先上传本地数据
    await DataStore.syncAllToCloud();
    // 再拉取云端数据
    const data = await DataStore.pullFromCloud();
    if (data) {
      this.toast('✅ 同步完成', 'success');
      if (this.currentPage === 'dashboard') this.renderDashboard();
    } else {
      this.toast('⚠️ 同步失败，请稍后重试', 'error');
    }
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
