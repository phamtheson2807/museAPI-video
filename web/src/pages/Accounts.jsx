import { useCallback, useEffect, useState } from 'react';
import {
  Plus, Trash2, RefreshCw, ShieldCheck, KeyRound, ClipboardPaste, ExternalLink, ChevronDown, Info,
  Link2, Copy, CheckCircle2, Loader2, HelpCircle, Search, Activity, Download, Clipboard, Lock, Chrome,
  Globe, RotateCcw, MonitorPlay, UserPlus, X,
} from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '../lib/api.js';
import { useAuth } from '../store/auth.jsx';
import { Badge, Button, Drawer, Empty, Field, Input, Modal, Textarea, useToast } from '../components/ui.jsx';
import ChromeImportModal from '../components/ChromeImportModal.jsx';

const STATUS = {
  ok: { tone: 'ok', label: 'Khả dụng' },
  error: { tone: 'error', label: 'Bị lỗi' },
  unknown: { tone: 'warn', label: 'Chờ kiểm tra' },
  missing: { tone: 'error', label: 'Đã xóa ở nguồn' },
};

export default function Accounts() {
  const toast = useToast();
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [summary, setSummary] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [bindOpen, setBindOpen] = useState(false);
  const [chromeOpen, setChromeOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [proxyAcc, setProxyAcc] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [sessionBusyId, setSessionBusyId] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [guide, setGuide] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [q, setQ] = useState('');

  const loadSessions = useCallback(async () => {
    try {
      const out = await api.browserSessions();
      setSessions(out.sessions || []);
    } catch { /* ignore */ }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [out, sess] = await Promise.all([
        api.accounts(),
        api.browserSessions().catch(() => ({ sessions: [] })),
      ]);
      setList(out.accounts);
      setSummary(out.summary || null);
      setSessions(sess.sessions || []);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (sessions.length === 0) return undefined;
    const t = setInterval(loadSessions, 5000);
    return () => clearInterval(t);
  }, [sessions.length, loadSessions]);

  const refreshQuota = async (acc) => {
    setBusyId(acc.id);
    try {
      await api.refreshQuota(acc.upstreamId);
      await load();
      toast('Đã làm mới hạn mức', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const act = async (id, fn, okMsg) => {
    setBusyId(id);
    try {
      await fn(id);
      toast(okMsg, 'ok');
      await load();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const openMuseForAccount = async (acc) => {
    setBusyId(acc.id);
    try {
      const out = await api.openAccountBrowser(acc.id, true);
      const s = out.session;
      toast(
        out.already_open
          ? `Cửa sổ Muse của "${acc.label}" đang mở (${s?.country_code || ''} ${s?.exit_ip || ''})`
          : `Đã mở cửa sổ Muse riêng cho "${acc.label}" qua IP ${s?.exit_ip || ''} (${s?.country_code || 'Proxy'})`,
        'ok'
      );
      await loadSessions();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const captureSession = async (sess) => {
    setSessionBusyId(sess.id);
    try {
      const out = await api.captureBrowserSession(sess.id);
      toast(
        out.created
          ? `Đã lưu tài khoản mới "${out.account?.label}" kèm sẵn Proxy!`
          : `Đã cập nhật Cookie mới cho "${out.account?.label}"`,
        'ok'
      );
      await load();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSessionBusyId(null);
    }
  };

  const closeSession = async (sess) => {
    setSessionBusyId(sess.id);
    try {
      await api.closeBrowserSession(sess.id);
      toast('Đã đóng cửa sổ Muse', 'ok');
      await loadSessions();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSessionBusyId(null);
    }
  };

  const pullVideosFromSession = async (sess) => {
    setSessionBusyId(sess.id);
    try {
      const out = await api.pullBrowserSessionVideos(sess.id);
      if (out?.count > 0) {
        toast(`Đã kéo ${out.count} video từ cửa sổ này về mục Tác phẩm!`, 'ok');
      } else {
        toast('Không tìm thấy video nào trong tab Muse đang mở (hãy mở luồng chat có video)', 'error');
      }
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSessionBusyId(null);
    }
  };

  const resetMuse = async () => {
    setResetting(true);
    try {
      await api.resetMuse();
      await load();
      toast('Đã reset trình duyệt Muse (xóa phiên cũ, nhận proxy & vùng mới)', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  const remove = async (acc) => {
    if (!confirm(`Xóa tài khoản "${acc.label}"?`)) return;
    setBusyId(acc.id);
    try {
      await api.deleteAccount(acc.id);
      setList((l) => l.filter((a) => a.id !== acc.id));
      toast('Đã xóa', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const shown = list.filter((a) => {
    if (statusFilter !== 'all' && (a.status || 'unknown') !== statusFilter) return false;
    if (q && !`${a.label || ''} ${a.note || ''} ${a.upstreamId || ''}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const proxiedCount = list.filter((a) => a.proxy?.server).length;

  return (
    <div className="mx-auto max-w-[1260px] px-5 py-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-[24px] font-bold tracking-tight text-white">
            Kho Tài Khoản & Proxy Muse
            <HelpCircle size={17} className="cursor-pointer text-mist-400 hover:text-brand-300" onClick={() => setGuide((v) => !v)} />
          </h1>
          <p className="mt-1 text-[13px] text-mist-400">
            Mỗi tài khoản chạy qua một Proxy riêng và mở được trong cửa sổ trình duyệt cô lập (tuyệt đối không lộ IP máy).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setLoginOpen(true)} className="h-10 px-4">
            <UserPlus size={15} /> Mở Muse (Đăng nhập TK mới qua Proxy)
          </Button>
          {user?.role === 'admin' && (
            <Button variant="outline" onClick={() => setChromeOpen(true)} className="h-10 px-3.5">
              <Chrome size={15} /> Nhập tự động
            </Button>
          )}
          <Button variant="outline" onClick={() => setBindOpen(true)} className="h-10 px-3.5">
            <Link2 size={14} /> Liên kết nhanh
          </Button>
          <Button variant="outline" onClick={() => setOpen(true)} className="h-10 px-3.5">
            <Clipboard size={14} /> Dán Cookie
          </Button>
          <Button
            variant="soft"
            loading={resetting}
            onClick={resetMuse}
            className="h-10 px-3.5"
            title="Đóng trình duyệt ngầm của Muse và khởi tạo lại để nhận vùng Proxy mới"
          >
            {!resetting && <RotateCcw size={14} />} Reset Muse
          </Button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard label="Tổng tài khoản" value={list.length} sub={`${proxiedCount} TK đã gắn Proxy`} />
        <KpiCard
          label="Đang khả dụng"
          value={`${summary?.usable || 0}/${summary?.total || list.length}`}
          accent="text-brand-300"
          sub="Tự xoay vòng khi tạo"
        />
        <KpiCard
          label="Hạn mức tuần TB"
          value={summary?.weeklyLeftPct != null ? `${summary.weeklyLeftPct}%` : '—'}
          accent="text-sky-400"
          sub={summary?.weeklyReset ? `Đặt lại ${summary.weeklyReset}` : 'Bấm tra cứu trên thẻ'}
        />
        <KpiCard
          label="Cửa sổ Muse đang mở"
          value={sessions.length}
          accent={sessions.length > 0 ? 'text-brand-300' : 'text-mist-200'}
          sub="Cô lập · ép Proxy"
        />
      </div>

      {/* Active Isolated Browser Windows */}
      {sessions.length > 0 && (
        <div className="studio-card mb-6 border-brand-400/30 p-4 fade-in">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
              <MonitorPlay size={15} className="text-brand-400" />
              Cửa sổ Muse đang mở qua Proxy ({sessions.length})
            </h3>
            <button onClick={loadSessions} className="text-[11.5px] text-mist-400 hover:text-white">
              Làm mới
            </button>
          </div>
          <div className="grid gap-2.5 md:grid-cols-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#0a0f1c] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-brand-400 pulse-dot" />
                    <span className="truncate text-[13px] font-medium text-white">{s.label || s.id}</span>
                    <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-mist-300">
                      {s.account_id ? 'TK đã lưu' : 'TK mới'}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-mono text-[11px] text-brand-300">
                    {s.proxy_server} → IP {s.exit_ip} ({s.country_code || s.country || 'Proxy'})
                    {s.timezone ? ` · ${s.timezone}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="soft"
                    loading={sessionBusyId === s.id}
                    onClick={() => pullVideosFromSession(s)}
                  >
                    <Download size={12} /> Lấy video về Studio
                  </Button>
                  <Button
                    size="sm"
                    loading={sessionBusyId === s.id}
                    onClick={() => captureSession(s)}
                  >
                    {s.account_id ? 'Đồng bộ Cookie' : 'Lưu TK vào tool'}
                  </Button>
                  <button
                    onClick={() => closeSession(s)}
                    disabled={sessionBusyId === s.id}
                    title="Đóng cửa sổ"
                    className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 text-mist-400 hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Guide */}
      {guide && (
        <div className="studio-card mb-6 space-y-2.5 px-5 py-4 text-[12.5px] leading-relaxed text-mist-300 fade-in">
          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
            <Info size={14} className="text-brand-400" /> Cách dùng nhiều tài khoản an toàn (không dính IP máy)
          </p>
          <p>
            <b className="text-brand-300">1. Thêm tài khoản mới qua Proxy</b>: Bấm <b className="text-white">«Mở Muse (Đăng nhập TK mới qua Proxy)»</b> → nhập Proxy (vd <code className="rounded bg-white/5 px-1">http://127.0.0.1:7891</code>). Tool tự kiểm tra IP không phải Việt Nam rồi mở cửa sổ Chrome cô lập → đăng nhập tài khoản phụ → bấm <b className="text-brand-300">«Lưu TK vào tool»</b>.
          </p>
          <p>
            <b className="text-brand-300">2. Mở lại tài khoản cũ trong tool</b>: Trên thẻ tài khoản đã gắn Proxy, bấm nút <b className="text-white">«Mở Muse»</b> để mở cửa sổ riêng cho tài khoản đó (ép toàn bộ lưu lượng & múi giờ đi qua Proxy của tài khoản, chặn WebRTC rò rỉ IP máy).
          </p>
          <p className="text-mist-400">
            Mỗi tài khoản có thư mục profile riêng nên mở song song nhiều tài khoản cùng lúc không bị đá phiên của nhau.
          </p>
        </div>
      )}

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-[16px] font-semibold text-white">
            Danh sách tài khoản <span className="font-normal text-mist-400">({list.length})</span>
          </h2>
          <button
            onClick={load}
            className="flex items-center gap-1.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-1.5 text-[12px] text-mist-300 transition hover:border-brand-400/40 hover:text-brand-300"
          >
            <RefreshCw size={12} className={clsx(loading && 'animate-spin')} /> Làm mới
          </button>
        </div>
        <div className="flex items-center gap-2">
          <label className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 cursor-pointer appearance-none rounded-xl border border-white/[0.07] bg-[#0e1320] pl-3 pr-8 text-[12px] text-mist-200 outline-none focus:border-brand-400/50"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="ok">Khả dụng</option>
              <option value="unknown">Chờ kiểm tra</option>
              <option value="error">Bị lỗi</option>
              <option value="missing">Đã xóa ở nguồn</option>
            </select>
            <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-mist-400" />
          </label>
          <label className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-mist-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm tên hoặc ID..."
              className="h-9 w-[190px] rounded-xl border border-white/[0.07] bg-[#0e1320] pl-8 pr-3 text-[12px] text-mist-100 outline-none placeholder:text-mist-400/70 focus:border-brand-400/50"
            />
          </label>
        </div>
      </div>

      {/* Account Cards */}
      {loading && !list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="shimmer h-[210px] rounded-2xl" />)}
        </div>
      ) : list.length === 0 ? (
        <div className="studio-card">
          <Empty
            icon={KeyRound}
            title="Chưa có tài khoản Muse nào"
            desc="Mở Muse qua Proxy để đăng nhập tài khoản mới hoặc dán Cookie có sẵn"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setLoginOpen(true)}><UserPlus size={14} /> Mở Muse qua Proxy</Button>
                <Button variant="outline" onClick={() => setOpen(true)}><Plus size={14} /> Dán Cookie</Button>
              </div>
            }
          />
        </div>
      ) : shown.length === 0 ? (
        <p className="py-16 text-center text-[13px] text-mist-400">Không có tài khoản nào khớp bộ lọc</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((a) => (
            <AccountCard
              key={a.id}
              a={a}
              busy={busyId === a.id}
              isOpen={sessions.some((s) => s.account_id === a.upstreamId)}
              onOpenBrowser={() => openMuseForAccount(a)}
              onTest={() => act(a.id, api.testAccount, 'Kiểm tra hoàn tất')}
              onKeepalive={() => act(a.id, api.keepaliveAccount, 'Đã thử gia hạn phiên')}
              onProxy={() => setProxyAcc(a)}
              onRemove={() => remove(a)}
              onQuota={() => refreshQuota(a)}
            />
          ))}
        </div>
      )}

      <ImportModal open={open} onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />
      <BindDrawer open={bindOpen} onClose={() => setBindOpen(false)} onDone={load} />
      <ChromeImportModal open={chromeOpen} onClose={() => setChromeOpen(false)} onDone={load} />
      <ProxyModal account={proxyAcc} onClose={() => setProxyAcc(null)} onDone={() => { setProxyAcc(null); load(); }} />
      <OpenLoginModal open={loginOpen} onClose={() => setLoginOpen(false)} onLaunched={loadSessions} />
    </div>
  );
}

function KpiCard({ label, value, sub, accent = 'text-white' }) {
  return (
    <div className="studio-card px-4 py-3.5">
      <p className="text-[11.5px] text-mist-400">{label}</p>
      <p className={clsx('mt-1 font-mono text-[22px] font-bold tracking-tight', accent)}>{value}</p>
      <p className="mt-0.5 truncate text-[11px] text-mist-400/80">{sub}</p>
    </div>
  );
}

const AVATAR_GRADS = [
  'from-emerald-400 to-teal-700',
  'from-indigo-400 to-violet-700',
  'from-rose-400 to-red-800',
  'from-sky-400 to-blue-700',
  'from-teal-400 to-cyan-800',
  'from-amber-400 to-orange-700',
];
const gradFor = (id = '') => AVATAR_GRADS[[...String(id)].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_GRADS.length];

function AccountCard({ a, busy, isOpen, onOpenBrowser, onTest, onKeepalive, onProxy, onRemove, onQuota }) {
  const st = STATUS[a.status] || STATUS.unknown;
  const expiring = a.expiresAt && a.expiresAt * 1000 - Date.now() < 6 * 3600 * 1000;
  const left = a.quota?.weeklyLeftPct;
  const isVn = a.proxyStatus?.country_code === 'VN';

  return (
    <div className="studio-card card-hover flex flex-col p-5">
      <div className="flex items-start gap-3">
        <span className={clsx('h-11 w-11 shrink-0 rounded-2xl bg-gradient-to-br shadow-inner', gradFor(a.id || a.upstreamId))} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-white" title={a.label}>{a.label}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <Badge tone={st.tone} dot>{st.label}</Badge>
            {a.shared && <Badge tone="brand">Dùng chung</Badge>}
            {isOpen && <Badge tone="ok" dot>Đang mở</Badge>}
          </div>
        </div>
        <span className="font-mono text-[10px] text-mist-400" title={a.upstreamId}>
          {a.upstreamId ? `#${a.upstreamId.slice(0, 6)}` : ''}
        </span>
      </div>

      {/* Quota */}
      <div className="mt-4">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] text-mist-300">
            Hạn mức tuần <b className="ml-1 font-mono text-[17px] font-semibold text-brand-300">{left != null ? `${left}%` : '—'}</b>
            {left != null && <span className="text-mist-400"> / 100%</span>}
          </span>
          <button onClick={onQuota} disabled={busy} title="Làm mới hạn mức" className="text-[11.5px] text-mist-400 hover:text-brand-300 disabled:opacity-40">
            {left == null ? (busy ? 'Đang tra…' : 'Tra hạn mức') : <RefreshCw size={12} />}
          </button>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className={clsx(
              'h-full rounded-full transition-all',
              left == null ? 'w-0' : left > 40 ? 'bg-gradient-to-r from-brand-500 to-sky-400' : left > 15 ? 'bg-gold-400' : 'bg-rose-400'
            )}
            style={{ width: left != null ? `${Math.max(3, left)}%` : '0%' }}
          />
        </div>
        <p className="mt-2 flex flex-wrap gap-x-3 text-[11px] text-mist-400">
          <span>
            Hạn{' '}
            <span className={clsx('font-mono', expiring ? 'text-amber-300' : 'text-mist-300')}>
              {a.expiresAt ? new Date(a.expiresAt * 1000).toLocaleString('vi-VN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
            </span>
          </span>
          {a.quota?.weeklyReset && <span>Đặt lại {a.quota.weeklyReset}</span>}
        </p>
      </div>

      {/* Proxy Box */}
      <div
        className={clsx(
          'mt-3 rounded-xl border px-3 py-2 text-[11.5px]',
          !a.proxy?.server
            ? 'border-amber-500/25 bg-amber-500/[0.06] text-amber-200'
            : isVn
              ? 'border-rose-500/30 bg-rose-500/[0.08] text-rose-200'
              : 'border-brand-400/20 bg-[#0b1220] text-mist-200'
        )}
      >
        <div className="flex items-center gap-1.5">
          <Globe size={12} className={clsx('shrink-0', !a.proxy?.server ? 'text-amber-400' : isVn ? 'text-rose-400' : 'text-brand-400')} />
          {a.proxy?.server ? (
            <span className="truncate font-mono">{a.proxy.server}</span>
          ) : (
            <span>Chưa gắn Proxy (đang dùng mạng máy)</span>
          )}
        </div>
        {a.proxyStatus?.exit_ip && (
          <p className="mt-0.5 truncate font-mono text-[10.5px] opacity-85">
            IP {a.proxyStatus.exit_ip}
            {a.proxyStatus.country_code ? ` · ${a.proxyStatus.country_code}` : ''}
            {a.proxyStatus.city ? ` (${a.proxyStatus.city})` : ''}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <Button variant="primary" size="sm" loading={busy} onClick={onOpenBrowser}>
          {!busy && <MonitorPlay size={13} />} Mở Muse
        </Button>
        <Button variant="soft" size="sm" disabled={busy} onClick={onProxy}>
          <Globe size={12} /> Proxy
        </Button>
        <Button variant="soft" size="sm" disabled={busy} onClick={onTest}>
          <ShieldCheck size={12} /> Kiểm tra
        </Button>
        <Button variant="soft" size="sm" disabled={busy} onClick={onKeepalive} title="Giữ phiên đăng nhập">
          <Activity size={12} />
        </Button>
        <button
          onClick={onRemove}
          disabled={busy}
          title="Xóa tài khoản"
          className="ml-auto grid h-8 w-8 place-items-center rounded-xl border border-rose-500/25 text-rose-400 transition hover:bg-rose-500/10 disabled:opacity-40"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}

function OpenLoginModal({ open, onClose, onLaunched }) {
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [proxyServer, setProxyServer] = useState('http://127.0.0.1:7891');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const launch = async () => {
    if (!proxyServer.trim()) return toast('Vui lòng nhập Proxy để không lộ IP máy', 'error');
    setBusy(true);
    try {
      const proxy = { server: proxyServer.trim(), username: username.trim() };
      if (password) proxy.password = password;
      const out = await api.openLoginBrowser({
        label: label.trim() || undefined,
        proxy,
        requireProxy: true,
      });
      const s = out.session;
      toast(`Đã mở cửa sổ Muse qua IP ${s?.exit_ip} (${s?.country_code || 'Proxy'}). Hãy đăng nhập xong rồi bấm «Lưu TK vào tool»!`, 'ok');
      onLaunched?.();
      onClose();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Mở Muse đăng nhập tài khoản mới (Qua Proxy)">
      <div className="space-y-3.5">
        <div className="rounded-xl border border-brand-400/25 bg-brand-500/[0.06] p-3 text-[12px] leading-relaxed text-mist-200">
          Cửa sổ Chrome mới sẽ chạy trong profile riêng, <b>ép toàn bộ lưu lượng qua Proxy</b> và kiểm tra IP không phải Việt Nam trước khi mở <code className="rounded bg-black/40 px-1">muse.ai</code>.
        </div>

        <Field label="Tên gợi nhớ cho tài khoản mới (tùy chọn)">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ví dụ: Tài khoản phụ 2" />
        </Field>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-medium text-mist-300">Proxy bắt buộc</span>
            <button
              type="button"
              onClick={() => { setProxyServer('http://127.0.0.1:7891'); setUsername(''); setPassword(''); }}
              className="text-[11px] text-brand-400 hover:text-brand-300"
            >
              Dùng VPN Mỹ (127.0.0.1:7891)
            </button>
          </div>
          <Input
            value={proxyServer}
            onChange={(e) => setProxyServer(e.target.value)}
            placeholder="http://127.0.0.1:7891"
            className="font-mono text-[12px]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Username (nếu có)">
            <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Để trống nếu không cần" className="font-mono text-[12px]" />
          </Field>
          <Field label="Password (nếu có)">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Để trống nếu không cần" className="font-mono text-[12px]" />
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button onClick={launch} loading={busy}>
            <MonitorPlay size={14} /> Kiểm tra Proxy & Mở Muse
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ProxyModal({ account, onClose, onDone }) {
  const toast = useToast();
  const [server, setServer] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    if (!account) return;
    setServer(account.proxy?.server || '');
    setUsername(account.proxy?.username || '');
    setPassword('');
    setTestResult(null);
  }, [account]);

  if (!account) return null;

  const buildPayload = () => {
    const s = server.trim();
    if (!s) return null;
    const out = { server: s, username: username.trim() };
    if (password) out.password = password;
    return out;
  };

  const runTest = async () => {
    const payload = buildPayload();
    if (!payload) return toast('Vui lòng nhập địa chỉ Proxy trước khi kiểm tra', 'error');
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testAccountProxy(account.id, payload);
      setTestResult(res);
      if (res.ok) toast(`Proxy thông suốt · IP: ${res.exit_ip}`, 'ok');
      else toast(res.message || 'Kiểm tra Proxy thất bại', 'error');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const save = async () => {
    const payload = buildPayload();
    if (!payload) return toast('Vui lòng nhập địa chỉ Proxy hoặc bấm «Gỡ Proxy»', 'error');
    setSaving(true);
    try {
      const out = await api.setAccountProxy(account.id, payload);
      toast(out?.reset ? 'Đã lưu Proxy & reset Muse sang vùng mới' : 'Đã lưu Proxy cho tài khoản', 'ok');
      onDone();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const clearProxy = async () => {
    setSaving(true);
    try {
      await api.setAccountProxy(account.id, null);
      toast('Đã gỡ Proxy & reset Muse về mạng trực tiếp', 'ok');
      onDone();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={!!account} onClose={onClose} title={`Cấu hình Proxy · ${account.label}`}>
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0d111c] px-3.5 py-2.5 text-[11.5px] text-mist-300">
          <span>Dùng VPN Mỹ cài sẵn của tool (cổng 7891)?</span>
          <button
            type="button"
            onClick={() => {
              setServer('http://127.0.0.1:7891');
              setUsername('');
              setPassword('');
              setTestResult(null);
            }}
            className="rounded-lg bg-brand-500/15 px-2.5 py-1 font-mono text-[11px] text-brand-300 transition hover:bg-brand-500/25"
          >
            Điền http://127.0.0.1:7891
          </button>
        </div>

        <Field
          label="Địa chỉ Proxy"
          hint="Hỗ trợ http://host:port, socks5://host:port hoặc dán kèm user:pass (vd http://user:pass@ip:port)"
        >
          <Input
            value={server}
            onChange={(e) => setServer(e.target.value)}
            placeholder="http://127.0.0.1:7891"
            className="font-mono text-[12px]"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Tên đăng nhập (nếu có)">
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Để trống nếu không cần"
              className="font-mono text-[12px]"
            />
          </Field>
          <Field label={account.proxy?.has_password ? 'Mật khẩu (đang lưu)' : 'Mật khẩu (nếu có)'}>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={account.proxy?.has_password ? 'Để trống để giữ mật khẩu cũ' : 'Để trống nếu không cần'}
              className="font-mono text-[12px]"
            />
          </Field>
        </div>

        {testResult && (
          <div
            className={clsx(
              'rounded-xl border p-3 text-[12px]',
              testResult.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            )}
          >
            <p className="font-medium">
              {testResult.exit_ip ? `IP thoát: ${testResult.exit_ip}` : 'Không kết nối được Proxy'}
              {(testResult.country || testResult.country_code) && ` · ${testResult.country || ''} (${testResult.country_code || ''})`}
              {testResult.region && ` · ${testResult.region}`}
              {testResult.session_ok === true && ' · Phiên Muse hợp lệ'}
              {testResult.session_ok === false && ' · Cookie Muse hết hạn hoặc bị chặn'}
            </p>
            {testResult.timezone && (
              <p className="mt-1 font-mono text-[11px] opacity-80">Múi giờ trình duyệt: {testResult.timezone}</p>
            )}
            {testResult.message && <p className="mt-1 text-[11px] opacity-85">{testResult.message}</p>}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex gap-2">
            <Button variant="soft" onClick={runTest} loading={testing} disabled={saving}>
              Kiểm tra Proxy
            </Button>
            {account.proxy?.server && (
              <Button variant="danger" onClick={clearProxy} disabled={saving || testing}>
                Gỡ Proxy
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>Đóng</Button>
            <Button onClick={save} loading={saving} disabled={testing}>Lưu Proxy</Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function BindDrawer({ open, onClose, onDone }) {
  const toast = useToast();
  const [code, setCode] = useState(null);
  const [status, setStatus] = useState('idle');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState('');

  const link = code ? `${location.origin}/bind/${code.code}` : '';

  useEffect(() => {
    if (!open) {
      setCode(null);
      setStatus('idle');
      setErr('');
      return;
    }
    let cancelled = false;
    (async () => {
      setStatus('creating');
      setErr('');
      try {
        const out = await api.bindCode();
        if (cancelled) return;
        setCode(out);
        setStatus('waiting');
      } catch (e) {
        if (cancelled) return;
        setErr(e.message);
        setStatus('error');
      }
    })();
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    if (status !== 'waiting' || !code) return undefined;
    const t = setInterval(async () => {
      try {
        const s = await api.bindStatus(code.code);
        if (s.status === 'done') {
          setStatus('done');
          onDone?.();
        } else if (s.status === 'expired') {
          setStatus('expired');
        }
      } catch (e) {
        if (e.status === 404) setStatus('expired');
      }
    }, 2500);
    return () => clearInterval(t);
  }, [status, code, onDone]);

  const copy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(''), 1600);
    } catch {
      toast('Sao chép thất bại, vui lòng tự bôi đen để chép', 'error');
    }
  };

  const steps = [
    ['Sao chép liên kết', 'Sao chép liên kết (hoặc mã liên kết) bên dưới'],
    ['Mở trình duyệt đã đăng nhập muse.ai', 'Đảm bảo trình duyệt đã cài tiện ích Muse'],
    ['Mở liên kết trong trình duyệt đó', 'Tiện ích sẽ tự động đọc phiên đăng nhập và gửi về'],
    ['Chờ hoàn tất', 'Trang này tự động kiểm tra và đưa tài khoản vào danh sách'],
  ];

  return (
    <Drawer open={open} onClose={onClose} title="Quy trình liên kết nhanh" subtitle="Liên kết bằng đường dẫn, không cần mở F12 tìm Cookie">
      <div className="space-y-5">
        <div className="panel p-4">
          <p className="mb-2.5 text-[13px] font-medium text-mist-100">Mã xác thực liên kết</p>
          {status === 'creating' && (
            <div className="flex items-center gap-2 py-3 text-[12.5px] text-mist-400">
              <Loader2 size={14} className="animate-spin text-brand-400" /> Đang tạo mã liên kết…
            </div>
          )}
          {code && (
            <>
              <div className="flex items-stretch overflow-hidden rounded-xl border border-white/[0.07] bg-[#0d111c]">
                <span className="min-w-0 flex-1 truncate px-3.5 py-2.5 font-mono text-[16px] font-semibold tracking-wider text-brand-300">
                  {code.code}
                </span>
                <button
                  onClick={() => copy(code.code, 'code')}
                  title="Sao chép mã"
                  className="grid w-11 place-items-center border-l border-white/[0.07] text-mist-300 hover:bg-white/5 hover:text-white"
                >
                  {copied === 'code' ? <CheckCircle2 size={15} className="text-brand-400" /> : <Copy size={15} />}
                </button>
              </div>
              <div className="mt-2.5 flex gap-2">
                <div className="min-w-0 flex-1 truncate rounded-xl border border-white/[0.07] bg-[#0d111c] px-3 py-2 font-mono text-[11px] text-mist-300" title={link}>
                  {link}
                </div>
                <Button variant="soft" size="sm" className="h-9" onClick={() => copy(link, 'link')}>
                  {copied === 'link' ? <CheckCircle2 size={13} /> : <Copy size={13} />}
                </Button>
                <a href={link} target="_blank" rel="noreferrer">
                  <Button size="sm" className="h-9">Mở</Button>
                </a>
              </div>
            </>
          )}

          {status === 'waiting' && (
            <p className="mt-3 flex items-center gap-2 text-[12px] text-mist-400">
              <Loader2 size={13} className="animate-spin text-brand-400" /> Đang chờ tiện ích gửi dữ liệu… mở liên kết xong sẽ tự hoàn tất
            </p>
          )}
          {status === 'done' && (
            <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2 text-[12.5px] text-emerald-300">
              <CheckCircle2 size={14} /> Liên kết thành công, tài khoản đã được thêm vào danh sách
            </p>
          )}
          {status === 'expired' && (
            <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-[12.5px] text-amber-200">
              Mã liên kết đã hết hạn, hãy đóng bảng và bấm lại «Liên kết nhanh»
            </p>
          )}
          {status === 'error' && (
            <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-[12.5px] text-rose-300">{err || 'Tạo mã liên kết thất bại'}</p>
          )}
        </div>

        <div>
          <p className="mb-3 text-[13px] font-medium text-mist-100">Các bước thực hiện</p>
          <ol className="relative space-y-4">
            <span className="absolute bottom-3 left-[11px] top-3 w-px bg-white/[0.07]" />
            {steps.map(([t, d], i) => (
              <li key={t} className="relative flex gap-3">
                <span className="z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-500/20 font-mono text-[11px] font-semibold text-brand-300 ring-4 ring-[#0f1320]">
                  {i + 1}
                </span>
                <div>
                  <p className="text-[13px] font-medium text-mist-100">{t}</p>
                  <p className="mt-0.5 text-[11.5px] text-mist-400">{d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="panel p-4">
          <p className="text-[13px] font-medium text-mist-100">Chưa cài tiện ích mở rộng?</p>
          <div className="mt-3 flex items-start gap-3 rounded-xl border border-white/[0.06] bg-[#0d111c] p-3">
            <Download size={18} className="mt-0.5 shrink-0 text-mist-300" />
            <div className="text-[11.5px] leading-relaxed text-mist-400">
              <p className="text-[12.5px] font-medium text-mist-100">Tải tiện ích trình duyệt Muse</p>
              Giải nén rồi vào <code className="rounded bg-white/5 px-1">chrome://extensions</code>, bật «Chế độ dành cho nhà phát triển» → «Tải tiện ích đã giải nén». Hỗ trợ Chrome / Edge.
            </div>
          </div>
          <a href="/download/museapi-video-extension.zip" download className="mt-3 block">
            <Button variant="outline" className="w-full border-brand-400/40 text-brand-300 hover:border-brand-400/70">
              Tải xuống ngay <ExternalLink size={13} />
            </Button>
          </a>
        </div>

        <p className="flex items-start gap-2 text-[11.5px] leading-relaxed text-mist-400">
          <Lock size={13} className="mt-0.5 shrink-0" />
          Mã liên kết có hiệu lực khoảng 20 phút. Thao tác này chỉ đọc phiên đăng nhập muse.ai, không lấy mật khẩu của bạn.
        </p>
      </div>
    </Drawer>
  );
}

function ImportModal({ open, onClose, onDone }) {
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [cookie, setCookie] = useState('');
  const [proxy, setProxy] = useState('http://127.0.0.1:7891');
  const [busy, setBusy] = useState(false);

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setCookie(t.trim());
    } catch {
      toast('Trình duyệt không cho phép đọc khay nhớ tạm, vui lòng dán thủ công', 'error');
    }
  };

  const submit = async () => {
    if (cookie.trim().length < 10) return toast('Vui lòng dán Cookie', 'error');
    setBusy(true);
    try {
      const out = await api.importAccount({
        label: label.trim() || undefined,
        cookie: cookie.trim(),
        proxy: proxy.trim() || undefined,
      });
      if (out.essentialMissing?.length) {
        toast(`Đã nhập nhưng thiếu ${out.essentialMissing.join(', ')}, có thể không tạo được video`, 'error');
      } else {
        toast('Đã lưu tài khoản', 'ok');
      }
      setLabel(''); setCookie(''); setProxy('http://127.0.0.1:7891');
      onDone();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Dán Cookie để nhập tài khoản">
      <div className="space-y-3.5">
        <Field label="Tên gợi nhớ" hint="Giúp phân biệt nhiều tài khoản, có thể để trống">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ví dụ: Tài khoản phụ 1" />
        </Field>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-medium text-mist-300">Proxy (tùy chọn)</span>
            <button
              type="button"
              onClick={() => setProxy('http://127.0.0.1:7891')}
              className="text-[11px] text-brand-400 hover:text-brand-300"
            >
              Dùng VPN Mỹ (127.0.0.1:7891)
            </button>
          </div>
          <Input
            value={proxy}
            onChange={(e) => setProxy(e.target.value)}
            placeholder="Để trống nếu đi trực tiếp, hoặc nhập http://127.0.0.1:7891"
            className="font-mono text-[12px]"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[13px] font-medium text-mist-300">Cookie</span>
            <button onClick={paste} className="flex items-center gap-1 text-[11.5px] text-brand-400 hover:text-brand-300">
              <ClipboardPaste size={11} /> Dán từ bộ nhớ tạm
            </button>
          </div>
          <Textarea
            rows={5}
            value={cookie}
            onChange={(e) => setCookie(e.target.value)}
            placeholder={'hatch_sess=eyJhbGciOi...; hatch_vml=...; ...'}
            className="font-mono text-[11.5px]"
          />
          <p className="mt-1 text-[11px] text-ink-500">
            Bắt buộc phải có <code className="rounded bg-ink-800 px-1">hatch_sess</code>. Có thể dán nguyên đoạn, xuống dòng thừa sẽ tự được làm sạch.
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          <Button onClick={submit} loading={busy}>Nhập</Button>
        </div>
      </div>
    </Modal>
  );
}
