import { useCallback, useEffect, useState } from 'react';
import {
  X, Play, Pause, ArrowUp, ArrowDown, Trash2, Loader2, Clock, Plus, ListOrdered,
} from 'lucide-react';
import { clsx } from 'clsx';
import { api, fmtAgo } from '../lib/api.js';
import { useToast } from './ui.jsx';

const STATUS = {
  pending: { label: 'Chờ chạy', cls: 'bg-amber-500/15 text-amber-300 border border-amber-500/25' },
  running: { label: 'Đang chạy', cls: 'bg-indigo-500/20 text-cyan-300 border border-indigo-400/30' },
  done: { label: 'Đã chạy', cls: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25' },
  paused: { label: 'Tạm dừng', cls: 'bg-white/[0.07] text-mist-300 border border-white/10' },
  failed: { label: 'Thất bại', cls: 'bg-rose-500/15 text-rose-300 border border-rose-500/25' },
};

export default function QueueDrawer({ open, onClose, prompt, duration, size }) {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(false);
  const [intervalMin, setIntervalMin] = useState(5);
  const [maxRuns, setMaxRuns] = useState(3);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const out = await api.queue();
      setItems(out.items || []);
      setStats(out.stats || {});
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!open) return undefined;
    load();
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [open, load]);

  const add = async () => {
    if (!prompt?.trim()) return toast('Vui lòng nhập mô tả ở khung Tạo Video trước', 'error');
    setBusy(true);
    try {
      await api.addQueue({ prompt: prompt.trim(), duration, size, intervalMin, maxRuns });
      toast('Đã đưa lịch chạy tự động vào hàng đợi', 'ok');
      await load();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const act = async (fn, msg) => {
    try {
      await fn();
      if (msg) toast(msg, 'ok');
      await load();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[430px] flex-col border-l border-white/[0.08] bg-[#0b0d16]/95 backdrop-blur-2xl fade-in">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <h2 className="flex items-center gap-2 text-[14.5px] font-semibold text-white">
            <ListOrdered size={16} className="text-cyan-400" /> Hàng đợi lập lịch tự động
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-mist-400 hover:bg-white/10 hover:text-white">
            <X size={15} />
          </button>
        </div>

        {/* Add Task */}
        <div className="border-b border-white/[0.07] p-4">
          <div className="mb-3 rounded-xl border border-white/[0.07] bg-[#090a11] px-3.5 py-2.5">
            <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-mist-400">Prompt hiện tại</p>
            <p className="line-clamp-2 text-[12.5px] leading-relaxed text-mist-200">
              {prompt?.trim() || '(Chưa nhập prompt ở khung Tạo Video)'}
            </p>
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] text-mist-400">Giãn cách (phút)</label>
              <input
                type="number"
                min={1}
                max={1440}
                value={intervalMin}
                onChange={(e) => setIntervalMin(Number(e.target.value) || 1)}
                className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#090a11] px-3 font-mono text-[12.5px] text-mist-100 outline-none focus:border-indigo-400/60"
              />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-[11px] text-mist-400">Số lần lặp</label>
              <input
                type="number"
                min={1}
                max={50}
                value={maxRuns}
                onChange={(e) => setMaxRuns(Number(e.target.value) || 1)}
                className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#090a11] px-3 font-mono text-[12.5px] text-mist-100 outline-none focus:border-indigo-400/60"
              />
            </div>
            <button
              onClick={add}
              disabled={busy}
              className="cinema-btn flex h-9 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-semibold"
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />} Thêm
            </button>
          </div>

          <p className="mt-2.5 font-mono text-[10.5px] text-mist-400">
            Cấu hình: {duration}s · {size} · Lặp {maxRuns} lần
          </p>
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.015] px-4 py-2.5">
          <div className="flex gap-3 text-[11px] text-mist-400">
            <span>Chờ <b className="font-mono text-amber-300">{stats.pending || 0}</b></span>
            <span>Chạy <b className="font-mono text-cyan-300">{stats.running || 0}</b></span>
            <span>Xong <b className="font-mono text-emerald-300">{stats.done || 0}</b></span>
            <span>Dừng <b className="font-mono text-mist-200">{stats.paused || 0}</b></span>
          </div>
          <button onClick={load} className="text-[11px] text-cyan-400 hover:text-cyan-300">
            {loading ? 'Đang tải…' : 'Làm mới'}
          </button>
        </div>

        {/* Items */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="grid place-items-center py-20 text-center">
              <Clock size={28} className="text-mist-400/50" />
              <p className="mt-2.5 text-[13px] font-medium text-mist-300">Hàng đợi đang trống</p>
              <p className="mt-1 text-[11.5px] text-mist-400">Nhập prompt ở khung tạo rồi bấm «Thêm»</p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {items.map((q, i) => {
                const st = STATUS[q.status] || STATUS.pending;
                return (
                  <div key={q.id} className="px-4 py-3.5 transition hover:bg-white/[0.02]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10.5px] text-mist-400">{String(i + 1).padStart(2, '0')}</span>
                      <span className={clsx('rounded-full px-2 py-0.5 text-[10px] font-medium', st.cls)}>{st.label}</span>
                      <span className="ml-auto font-mono text-[10.5px] text-mist-400">
                        {q.runs}/{q.maxRuns} lần
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-snug text-mist-100">{q.prompt}</p>
                    <p className="mt-1 font-mono text-[10px] text-mist-400">
                      {q.nextRunAt && q.status === 'pending'
                        ? `Chạy lúc ${new Date(q.nextRunAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
                        : q.lastRunAt
                          ? `Chạy lần trước ${fmtAgo(q.lastRunAt)}`
                          : 'Chưa chạy'}
                      {' · '}Mỗi {q.intervalMin} phút
                    </p>
                    {q.note && <p className="mt-1 truncate text-[10.5px] text-mist-400">{q.note}</p>}

                    <div className="mt-2.5 flex items-center gap-1">
                      {q.status === 'paused' ? (
                        <IconAction icon={Play} title="Tiếp tục" onClick={() => act(() => api.patchQueue(q.id, { status: 'pending' }), 'Đã tiếp tục')} />
                      ) : (
                        <IconAction icon={Pause} title="Tạm dừng" onClick={() => act(() => api.patchQueue(q.id, { status: 'paused' }), 'Đã tạm dừng')} />
                      )}
                      <IconAction icon={ArrowUp} title="Đưa lên" onClick={() => act(() => api.moveQueue(q.id, 'up'))} />
                      <IconAction icon={ArrowDown} title="Đưa xuống" onClick={() => act(() => api.moveQueue(q.id, 'down'))} />
                      <button
                        onClick={() => { api.deleteQueue(q.id).then(load).catch((e) => toast(e.message, 'error')); }}
                        className="ml-auto grid h-7 w-7 place-items-center rounded-lg text-mist-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                        title="Xóa"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 border-t border-white/[0.07] p-3.5">
          <button
            onClick={() => act(() => api.clearQueueDone(), 'Đã dọn các mục hoàn tất')}
            className="flex-1 rounded-xl border border-white/10 py-2 text-[12px] text-mist-300 transition hover:border-white/25 hover:text-white"
          >
            Dọn mục đã xong
          </button>
          <button
            onClick={() => {
              if (!confirm('Xóa toàn bộ hàng đợi?')) return;
              act(() => api.clearQueueAll(), 'Đã xóa toàn bộ hàng đợi');
            }}
            className="flex-1 rounded-xl border border-rose-500/30 py-2 text-[12px] text-rose-300 transition hover:bg-rose-500/15"
          >
            Xóa tất cả
          </button>
        </div>
      </aside>
    </>
  );
}

function IconAction({ icon: Icon, title, onClick }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.06] bg-white/[0.02] text-mist-300 transition hover:border-white/20 hover:text-white"
    >
      <Icon size={12} />
    </button>
  );
}
