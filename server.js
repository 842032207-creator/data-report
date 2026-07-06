/**
 * 每日数据汇报 - 后端服务器（含管理员认证）
 */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 8899;
const DATA_FILE = path.join(__dirname, 'data.json');
const ADMIN_PASSWORD = process.env.ADMIN_PW || 'admin123';
const tokens = new Set(); // 有效的管理员 token

// 确保 data.json 存在
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '{}', 'utf-8');

app.use(express.json({ limit: '10mb' }));

// ================== 管理员认证 ==================

/** 生成随机 token */
function genToken() {
  return crypto.randomBytes(32).toString('hex');
}

/** 验证 token 中间件 */
function requireAdmin(req, res, next) {
  const token = req.headers['x-auth-token'];
  if (!token || !tokens.has(token)) {
    return res.status(403).json({ success: false, error: '需要管理员权限', needLogin: true });
  }
  next();
}

/** 管理员登录 */
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if (password === ADMIN_PASSWORD) {
    const token = genToken();
    tokens.add(token);
    res.json({ success: true, token, message: '登录成功' });
  } else {
    res.status(403).json({ success: false, error: '密码错误' });
  }
});

/** 验证 token 是否有效 */
app.post('/api/verify', (req, res) => {
  const token = req.body.token;
  res.json({ success: true, valid: tokens.has(token) });
});

// ================== 数据 API ==================

// 获取数据（所有人可读）
app.get('/api/data', (req, res) => {
  try {
    const all = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    const { date } = req.query;
    if (date) return res.json({ success: true, data: all[date] || {} });
    res.json({ success: true, data: all });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// 保存数据（仅管理员）
app.post('/api/data', requireAdmin, (req, res) => {
  try {
    const { date, platform, metrics } = req.body;
    if (!date || !platform) return res.status(400).json({ success: false, error: '缺少参数' });
    
    const all = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    if (!all[date]) all[date] = {};
    all[date][platform] = metrics || {};
    fs.writeFileSync(DATA_FILE, JSON.stringify(all, null, 2), 'utf-8');
    
    res.json({ success: true, message: '已保存' });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// 删除数据（仅管理员）
app.delete('/api/data', requireAdmin, (req, res) => {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ success: false, error: '缺少 date' });
    
    const all = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    delete all[date];
    fs.writeFileSync(DATA_FILE, JSON.stringify(all, null, 2), 'utf-8');
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ================== 静态文件 ==================
app.use(express.static(__dirname));

// ================== 启动 ==================
app.listen(PORT, '0.0.0.0', () => {
  console.log(`每日数据汇报 服务启动`);
  console.log(`端口: ${PORT}`);
  console.log(`管理员密码: ${ADMIN_PASSWORD}`);
  console.log(`本机: http://127.0.0.1:${PORT}`);
});
