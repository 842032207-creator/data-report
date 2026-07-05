/**
 * 智能分析引擎 - 数据对比、趋势分析、异常检测、报告文本生成
 */

const Analyzer = {

  /** 获取平台特定指标的显示名称 */
  _getMetricLabel(platformId, metricKey) {
    const platform = DataStore.getPlatforms().find(p => p.id === platformId);
    if (!platform) return metricKey;
    const metric = platform.metrics.find(m => m.key === metricKey);
    return metric ? metric.label : metricKey;
  },

  /**
   * 对比两天数据
   * @param {string} dateStr - 当前日期
   * @param {string|null} compareDateStr - 对比日期，默认昨天
   * @returns {Object} 对比结果
   */
  compareDayOverDay(dateStr, compareDateStr = null) {
    const compareDate = compareDateStr || DataStore.getYesterdayStr();
    const todayData = DataStore.getDayAllPlatforms(dateStr);
    const yesterdayData = DataStore.getDayAllPlatforms(compareDate);

    const results = {};

    for (const platform of DataStore.getPlatforms()) {
      const today = todayData[platform.id] || {};
      const yesterday = yesterdayData[platform.id] || {};
      const platformResult = { metrics: {}, hasData: false };

      for (const metric of platform.metrics) {
        const current = today[metric.key];
        const previous = yesterday[metric.key];

        if (current === undefined || current === null || current === '') {
          platformResult.metrics[metric.key] = null;
          continue;
        }
        platformResult.hasData = true;

        const numCurrent = Number(current);
        const numPrevious = previous !== undefined && previous !== null && previous !== ''
          ? Number(previous) : null;

        platformResult.metrics[metric.key] = {
          current: numCurrent,
          previous: numPrevious,
          changeAbs: numPrevious !== null ? numCurrent - numPrevious : null,
          changePct: numPrevious !== null
            ? ((numCurrent - numPrevious) / numPrevious) * 100
            : null,
        };
      }

      results[platform.id] = platformResult;
    }

    return results;
  },

  /**
   * 对某天的数据生成智能分析文本
   * @param {string} dateStr
   * @returns {Object} 包含各维度分析结果
   */
  analyze(dateStr) {
    const comparison = this.compareDayOverDay(dateStr);
    const insights = [];
    const warnings = [];
    const highlights = [];

    // 1. 总体概览
    let platformsWithData = 0;
    let totalUp = 0;
    let totalDown = 0;
    const platformSummaries = [];

    for (const platform of DataStore.getPlatforms()) {
      const result = comparison[platform.id];
      if (!result.hasData) continue;
      platformsWithData++;

      // 分析每个指标的升降
      let upCount = 0, downCount = 0;
      const keyChanges = [];

      for (const metric of platform.metrics) {
        const m = result.metrics[metric.key];
        if (!m) continue;

        if (m.changePct !== null) {
          if (m.changePct > 0) {
            upCount++;
            if (Math.abs(m.changePct) > 10) {
              keyChanges.push({
                key: metric.key,
                label: metric.label,
                pct: m.changePct,
                direction: 'up',
                significant: Math.abs(m.changePct) > 20,
              });
            }
          } else if (m.changePct < 0) {
            downCount++;
            if (Math.abs(m.changePct) > 10) {
              keyChanges.push({
                key: metric.key,
                label: metric.label,
                pct: m.changePct,
                direction: 'down',
                significant: Math.abs(m.changePct) > 20,
              });
            }
          }
        }
      }

      if (upCount > downCount) totalUp++;
      else if (downCount > upCount) totalDown++;

      platformSummaries.push({
        id: platform.id,
        name: platform.name,
        icon: platform.icon,
        upCount,
        downCount,
        keyChanges,
        score: upCount - downCount,
      });
    }

    // 2. 生成各维度分析
    if (platformsWithData === 0) {
      return {
        dateStr,
        summary: '暂无数据，请先录入数据。',
        details: [],
        overall: 'neutral',
        platformSummaries: [],
        topPlatform: null,
        bottomPlatform: null,
      };
    }

    // 总体趋势
    let overall = 'neutral';
    let summaryParts = [];

    if (totalUp > totalDown) {
      overall = 'positive';
      summaryParts.push(`今日数据整体表现良好，${totalUp}个平台呈上升趋势。`);
    } else if (totalDown > totalUp) {
      overall = 'negative';
      summaryParts.push(`今日数据整体偏弱，${totalDown}个平台出现下滑。`);
    } else {
      summaryParts.push(`今日各平台数据整体平稳。`);
    }

    // 按综合评分排序
    platformSummaries.sort((a, b) => b.score - a.score);
    const topPlatform = platformSummaries[0] || null;
    const bottomPlatform = platformSummaries[platformSummaries.length - 1] || null;

    if (topPlatform && topPlatform.score > 0) {
      summaryParts.push(`表现最佳：${topPlatform.icon} ${topPlatform.name}（${topPlatform.upCount}项上升，${topPlatform.downCount}项下降）。`);
    }
    if (bottomPlatform && bottomPlatform.score < 0 && bottomPlatform !== topPlatform) {
      summaryParts.push(`需关注：${bottomPlatform.icon} ${bottomPlatform.name}（${bottomPlatform.upCount}项上升，${bottomPlatform.downCount}项下降）。`);
    }

    // 3. 异常检测 - 显著波动
    const anomalies = [];
    for (const ps of platformSummaries) {
      for (const change of ps.keyChanges) {
        if (change.significant) {
          anomalies.push({
            platformName: ps.name,
            platformIcon: ps.icon,
            metricLabel: change.label,
            pct: change.pct,
            direction: change.direction,
          });
        }
      }
    }

    // 4. 生成详细分析项
    const details = [];

    if (anomalies.length > 0) {
      const anomalyTexts = anomalies.map(a =>
        `${a.platformIcon} ${a.platformName} - ${a.metricLabel} ${a.direction === 'up' ? '上涨' : '下降'} ${Math.abs(a.pct).toFixed(1)}%`
      );
      details.push({
        type: 'anomaly',
        title: '⚠️ 显著波动',
        content: anomalyTexts.join('；'),
      });
    }

    // 各平台详细分析
    for (const ps of platformSummaries) {
      const lines = [];
      const result = comparison[ps.id];
      for (const metric of DataStore.getPlatforms().find(p => p.id === ps.id).metrics) {
        const m = result.metrics[metric.key];
        if (!m) continue;
        const changeText = m.changePct !== null
          ? `（${m.changePct >= 0 ? '↑' : '↓'} ${DataStore.formatChangePct(m.current, m.previous)}）`
          : '（首日录入）';
        lines.push(`${metric.label}：${DataStore.formatNum(m.current)} ${changeText}`);
      }
      details.push({
        type: 'platform',
        platformId: ps.id,
        platformName: ps.name,
        platformIcon: ps.icon,
        title: `${ps.icon} ${ps.name}`,
        content: lines.join('；'),
        raw: lines,
      });
    }

    return {
      dateStr,
      summary: summaryParts.join(' '),
      details,
      overall,
      platformSummaries,
      topPlatform,
      bottomPlatform,
      anomalies,
    };
  },

  /**
   * 生成完整的中文日报文本
   * @param {string} dateStr
   * @returns {Object} { html, text }
   */
  generateReport(dateStr) {
    const analysis = this.analyze(dateStr);
    const comparison = this.compareDayOverDay(dateStr);

    // 生成文本报告
    const lines = [];
    lines.push(`【每日数据简报】${dateStr}`);
    lines.push('');
    lines.push(`📊 总体概况`);
    lines.push(analysis.summary);
    lines.push('');
    lines.push('📈 各平台明细');

    for (const detail of analysis.details) {
      if (detail.type === 'platform') {
        lines.push('');
        lines.push(detail.title);
        lines.push(detail.content);
      }
    }

    if (analysis.anomalies && analysis.anomalies.length > 0) {
      lines.push('');
      lines.push('⚠️ 异常提醒');
      for (const a of analysis.anomalies) {
        lines.push(`${a.platformIcon} ${a.platformName} ${a.metricLabel} ${a.direction === 'up' ? '上涨' : '下降'} ${Math.abs(a.pct).toFixed(1)}%`);
      }
    }

    lines.push('');
    lines.push(`报告生成时间：${new Date().toLocaleString('zh-CN')}`);

    return {
      text: lines.join('\n'),
      analysis,
      comparison,
    };
  },
};
