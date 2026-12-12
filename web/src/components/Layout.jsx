import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Film, Network, Users, Sparkles, ShieldCheck, ShieldAlert, RotateCcw, Loader2, Cpu,
} from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '../lib/api.js';
import { useToast } from './ui.jsx';

const NAV = [
  { to: '/create', label: 'Phòng Dựng Video', icon: Film },
  { to: '/canvas', label: 'Kịch Bản Node', icon: Network },
  { to: '/accounts', label: 'Tài Khoản & Proxy', icon: Users },
];

export default function Layout() {
  const nav = useNavigate();
  const toast = useToast();
  const [pool, setPool] = useState(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => api.accounts()
      .then((d) => { if (alive) setPool(d); })
      .catch(() => {});
    load();
    const t = setInterval(load, 20_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const quickReset = async () => {
    setResetting(true);
    try {
      await api.resetMuse();
      toast('Đã reset nhân Muse và nhận lại Proxy mới', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  const firstProxyAcc = (pool?.accounts || []).find((a) => a.proxyStatus?.exit_ip);
  const isVnExit = firstProxyAcc?.proxyStatus?.country_code === 'VN';

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#06070c]">
      {/* ---------------- Top Cinema Command Bar ---------------- */}
      <header className="glass relative z-30 flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] px-4 lg:px-6">
        {/* Brand */}
        <button
          onClick={() => nav('/create')}
          className="group flex items-center gap-2.5 text-left"
        >
          <span className="cinema-btn grid h-9 w-9 shrink-0 place-items-center rounded-xl transition group-hover:scale-105">
            <Sparkles size={17} strokeWidth={2.2} />
          </span>
          <div className="leading-tight">
            <p className="flex items-center gap-1.5 text-[15px] font-bold tracking-tight text-white">
              MuseStudio <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-cyan-300">PRO</span>
            </p>
            <p className="hidden font-mono text-[10px] text-mist-400 sm:block">AI Video Workstation</p>
          </div>
        </button>

        {/* Center Segmented Tabs */}
        <nav className="flex items-center gap-1 rounded-2xl border border-white/[0.07] bg-[#0a0c14] p-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-2 rounded-xl px-3 py-1.5 text-[12.5px] font-medium transition sm:px-4',
                  isActive
                    ? 'bg-gradient-to-r from-indigo-500/90 to-cyan-500/85 text-white shadow-[0_6px_20px_-6px_rgba(99,102,241,0.85)]'
                    : 'text-mist-400 hover:bg-white/[0.05] hover:text-white'
                )
              }
            >
              <Icon size={15} />
              <span className="hidden md:inline">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Right Live Telemetry Capsule */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => nav('/accounts')}
            title="Xem & cấu hình Proxy"
            className={clsx(
              'hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] transition lg:flex',
              !firstProxyAcc
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                : isVnExit
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            )}
          >
            {isVnExit ? <ShieldAlert size={13} /> : <ShieldCheck size={13} />}
            <span>
              {firstProxyAcc
                ? `${firstProxyAcc.proxyStatus.country_code || 'PROXY'} · ${firstProxyAcc.proxyStatus.exit_ip}`
                : 'Chưa đo Proxy'}
            </span>
          </button>

          <button
            onClick={() => nav('/accounts')}
            className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[12px] transition hover:border-indigo-400/50"
            title="Quản lý tài khoản Muse"
          >
            <span className={clsx('h-2 w-2 rounded-full', pool?.summary?.usable ? 'bg-cyan-400 pulse-dot' : 'bg-amber-400')} />
            <span className="font-mono text-mist-100">
              {pool?.summary?.usable ? `${pool.summary.usable}/${pool.summary.total} TK` : '0 TK'}
            </span>
            {pool?.summary?.weeklyLeftPct != null && (
              <span className="hidden rounded-md bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10.5px] text-cyan-300 sm:inline">
                {pool.summary.weeklyLeftPct}%
              </span>
            )}
          </button>

          <button
            onClick={quickReset}
            disabled={resetting}
            title="Reset trình duyệt ngầm Muse"
            className="flex h-8 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 text-[12px] text-mist-300 transition hover:border-cyan-400/50 hover:text-white disabled:opacity-50"
          >
            {resetting ? <Loader2 size={13} className="animate-spin text-cyan-400" /> : <RotateCcw size={13} />}
            <span className="hidden xl:inline">Reset Muse</span>
          </button>

          <span
            title="Local Workstation · Đã bỏ qua bước đăng nhập"
            className="hidden h-8 items-center gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-2.5 font-mono text-[10.5px] text-mist-400 sm:flex"
          >
            <Cpu size={12} className="text-indigo-400" /> LOCAL
          </span>
        </div>
      </header>

      {/* ---------------- Main Workspace ---------------- */}
      <main className="cinema-bg min-h-0 min-w-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
