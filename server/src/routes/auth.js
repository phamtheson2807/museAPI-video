import { Router } from 'express';
import { db, now, getSetting, addCredits } from '../db.js';
import {
  createUser, findUserByEmail, verifyPassword, signToken, publicUser,
  requireAuth, hashPassword, inviteCodeOf, findByInviteCode, invitedUsers,
} from '../auth.js';

const r = Router();

r.post('/register', (req, res) => {
  const { email, password, name, ref } = req.body || {};
  if (getSetting('allowRegister') === '0') return res.status(403).json({ error: '当前未开放注册' });
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: '邮箱格式不正确' });
  if (!password || String(password).length < 6) return res.status(400).json({ error: '密码至少 6 位' });
  if (findUserByEmail(email)) return res.status(409).json({ error: '该邮箱已注册' });

  // 邀请关系：邀请人 +50，被邀请人额外 +50
  const inviter = ref ? findByInviteCode(ref) : null;
  const user = createUser({ email, password, name, invitedBy: inviter?.id || null });

  if (inviter) {
    try {
      addCredits(inviter.id, 50, `邀请新用户 ${user.email.split('@')[0]}`);
      addCredits(user.id, 50, '受邀注册奖励');
    } catch (e) {
      console.error('[invite] 奖励发放失败', e.message);
    }
  }

  res.json({ token: signToken(user), user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)) });
});

r.get('/invite', requireAuth, (req, res) => {
  const code = inviteCodeOf(req.user.id);
  const list = invitedUsers(req.user.id);
  res.json({
    code,
    link: `${req.protocol}://${req.get('host')}/login?ref=${code}`,
    total: list.length,
    invited: list.map((u) => ({
      email: u.email.replace(/^(.{2}).*(@.*)$/, '$1***$2'),
      name: u.name || u.email.split('@')[0],
      createdAt: u.created_at,
    })),
    reward: { inviter: 50, invitee: 50 },
  });
});

/* ---------------- 本机免密登录：仅限真正的本机访问 ---------------- */
const LOOPBACK_IP = /^(127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function isTrulyLocal(req) {
  // 1) TCP 对端必须是回环地址
  if (!LOOPBACK_IP.test(req.socket?.remoteAddress || '')) return false;
  // 2) 带转发头说明经过反向代理（nginx / 隧道），真实客户端未知
  const h = req.headers;
  if (h['x-forwarded-for'] || h['x-real-ip'] || h['forwarded'] || h['cf-connecting-ip']) return false;
  // 3) Host 必须是本机名，防 DNS rebinding（evil.com 解析到 127.0.0.1）
  if (!LOCAL_HOST.test(String(h.host || ''))) return false;
  // 4) 浏览器跨站请求会带 Origin，必须也是本机
  if (h.origin && !LOCAL_ORIGIN.test(String(h.origin))) return false;
  return true;
}

r.post('/auto', (req, res) => {
  if ((process.env.AUTO_LOGIN ?? '1') === '0') {
    return res.status(403).json({ error: 'Đăng nhập tự động đã bị tắt' });
  }
  if (!isTrulyLocal(req)) {
    return res.status(403).json({ error: 'Đăng nhập tự động chỉ dùng được trên máy cục bộ' });
  }
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@muse.local').toLowerCase().trim();
  const user = findUserByEmail(adminEmail) || db.prepare("SELECT * FROM users WHERE status = 'active' ORDER BY created_at ASC LIMIT 1").get();
  if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản cục bộ' });
  res.json({ token: signToken(user), user: publicUser(user) });
});

r.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = findUserByEmail(email);
  if (!user || !verifyPassword(String(password || ''), user.password_hash)) {
    return res.status(401).json({ error: '邮箱或密码错误' });
  }
  if (user.status !== 'active') return res.status(403).json({ error: '账号已被封禁' });
  res.json({ token: signToken(user), user: publicUser(user) });
});

r.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

r.patch('/me', requireAuth, (req, res) => {
  const { name, password, oldPassword } = req.body || {};
  if (name) db.prepare('UPDATE users SET name = ? WHERE id = ?').run(String(name).slice(0, 40), req.user.id);
  if (password) {
    if (!verifyPassword(String(oldPassword || ''), req.user.password_hash)) {
      return res.status(400).json({ error: '原密码不正确' });
    }
    if (String(password).length < 6) return res.status(400).json({ error: '新密码至少 6 位' });
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(password)), req.user.id);
  }
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)) });
});

r.get('/ledger', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM ledger WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
    .all(req.user.id);
  res.json({ ledger: rows });
});

export default r;
