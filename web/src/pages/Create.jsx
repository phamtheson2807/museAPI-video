import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus, Sparkles, X, Loader2, RefreshCw, AlertTriangle, Image as ImageIcon, ChevronDown, Zap,
  SlidersHorizontal, Clock, Check, Trash2, Download, Copy, Wand2, Search, Play, Upload,
  Film, Maximize2, Clapperboard, BookOpen,
} from 'lucide-react';
import { clsx } from 'clsx';
import { api, fmtAgo } from '../lib/api.js';
import { useAuth } from '../store/auth.jsx';
import { useToast, Modal } from '../components/ui.jsx';
import QueueDrawer from '../components/QueueDrawer.jsx';
import ChatDrawer from '../components/ChatDrawer.jsx';
import ParamsPanel, { buildExtra, PARAM_DEFAULTS } from '../components/ParamsPanel.jsx';
import { SCENES, FORMULA, inspirationsByScene } from '../data/inspirations.js';

const STORE_KEY = 'xm_projects';

const STYLE_PRESETS = [
  { label: 'Điện ảnh 4K', tag: 'cinematic lighting, shallow depth of field, 4K film grain' },
  { label: 'Quảng cáo SP', tag: 'studio commercial product photography, crisp reflections, high-key light' },
  { label: 'Flycam FPV', tag: 'smooth aerial drone tracking shot, sweeping wide landscape' },
  { label: 'Slow-Mo 60fps', tag: 'high-speed slow motion, realistic physics, fine water droplets' },
  { label: 'Góc nhìn POV', tag: 'first-person POV handheld camera, natural motion blur' },
];

export default function Create() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const nav = useNavigate();

  const [projects, setProjects] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch { return []; }
  });
  const [active, setActive] = useState(null);
  const [searchText, setSearchText] = useState('');

  // Left Inspector Mode: compose | copilot
  const [dockMode, setDockMode] = useState('compose');

  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState(5);
  const [size, setSize] = useState('16:9');
  const [refs, setRefs] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const [jobs, setJobs] = useState([]);
  const [tab, setTab] = useState('all'); // all | running | done | failed | inspire
  const [spotlightId, setSpotlightId] = useState(null);
  const [modalJob, setModalJob] = useState(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [paramsOpen, setParamsOpen] = useState(false);
  const [params, setParams] = useState({ ...PARAM_DEFAULTS });

  const [summary, setSummary] = useState(null);
  const [openSessions, setOpenSessions] = useState([]);
  const [pulling, setPulling] = useState(false);

  const [scene, setScene] = useState('all');
  const [showFormula, setShowFormula] = useState(false);
  const [jobsLoaded, setJobsLoaded] = useState(false);

  const fileRef = useRef(null);
  const pollRef = useRef(null);

  const cost = 10 + 2 * duration;

  useEffect(() => {
    localStorage.setItem(STORE_KEY, JSON.stringify(projects));
  }, [projects]);

  const addProject = () => {
    const name = window.prompt('Nhập tên dự án mới', '');
    if (!name?.trim()) return;
    const p = { id: 'p_' + Date.now(), name: name.trim(), createdAt: Date.now() };
    setProjects((list) => [p, ...list]);
    setActive(p.id);
    toast('Đã tạo dự án mới', 'ok');
  };

  const removeProject = (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Xác nhận xóa dự án này?')) return;
    setProjects((list) => list.filter((p) => p.id !== id));
    if (active === id) setActive(null);
  };

  const loadJobs = useCallback(async () => {
    try {
      const out = await api.jobs({ pageSize: 24 });
      setJobs(out.jobs || []);
      setJobsLoaded(true);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { loadJobs(); }, [loadJobs]);

  useEffect(() => {
    if (jobsLoaded && jobs.length === 0) setTab('inspire');
  }, [jobsLoaded, jobs.length]);

  useEffect(() => {
    let alive = true;
    const load = () => {
      api.accounts().then((d) => { if (alive) setSummary(d.summary); }).catch(() => {});
      api.browserSessions().then((d) => { if (alive) setOpenSessions(d.sessions || []); }).catch(() => {});
    };
    load();
    const t = setInterval(load, 15_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  const pullFromMuseWindow = async () => {
    if (!openSessions.length) return;
    setPulling(true);
    let total = 0;
    try {
      for (const s of openSessions) {
        try {
          const out = await api.pullBrowserSessionVideos(s.id);
          total += out?.count || 0;
        } catch { /* try next */ }
      }
      if (total > 0) {
        await loadJobs();
        setTab('all');
        toast(`Đã đồng bộ ${total} video từ cửa sổ Muse về Thư viện!`, 'ok');
      } else {
        toast('Chưa thấy video mới nào đang mở trong cửa sổ Muse', 'error');
      }
    } finally {
      setPulling(false);
    }
  };

  useEffect(() => {
    const running = jobs.some((j) => ['queued', 'processing'].includes(j.status));
    if (!running) return undefined;
    pollRef.current = setTimeout(async () => {
      const next = await Promise.all(
        jobs.map(async (j) => {
          if (!['queued', 'processing'].includes(j.status)) return j;
          try { return (await api.job(j.id)).job; } catch { return j; }
        })
      );
      setJobs(next);
      if (!next.some((j) => ['queued', 'processing'].includes(j.status))) refresh();
    }, 2500);
    return () => clearTimeout(pollRef.current);
  }, [jobs, refresh]);

  const MAX_REFS = 3;
  const onPick = async (files) => {
    if (!files?.length) return;
    const list = Array.from(files);
    for (const f of list) {
      if (f.type.startsWith('video/') && f.size > 40 * 1024 * 1024) {
        return toast(`Video "${f.name}" vượt quá 40MB, vui lòng nén trước`, 'error');
      }
    }
    if (refs.length + list.length > MAX_REFS) return toast(`Tối đa ${MAX_REFS} tư liệu tham khảo`, 'error');

    setUploading(true);
    try {
      const out = await api.upload(list);
      const withType = (out.files || []).map((f) => ({
        ...f,
        kind: String(f.mime || '').startsWith('video/') ? 'video' : 'image',
      }));
      setRefs((r) => [...r, ...withType].slice(0, MAX_REFS));
      toast('Đã tải lên tư liệu tham khảo', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const generate = async () => {
    if (prompt.trim().length < 2) return toast('Vui lòng nhập mô tả video trước', 'error');
    if ((user?.credits ?? 0) < cost) return toast(`Không đủ điểm, cần ${cost}`, 'error');
    setBusy(true);
    try {
      const created = await api.createVideo({
        prompt: prompt.trim(),
        duration,
        size,
        images: refs.map((r) => ({ url: r.url, mime: r.mime })),
        extra: buildExtra(params),
      });
      setPrompt('');
      setRefs([]);
      if (tab === 'inspire') setTab('all');
      await loadJobs();
      if (created?.job?.id) setSpotlightId(created.job.id);
      refresh();
      toast('Đã gửi tác vụ tạo video vào hàng đợi', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const reuseJob = (j) => {
    setDockMode('compose');
    setPrompt(j.prompt || '');
    if ([5, 8, 10].includes(Number(j.params?.duration))) setDuration(Number(j.params.duration));
    if (['16:9', '9:16', '1:1'].includes(j.params?.size)) setSize(j.params.size);
    toast('Đã nạp lại mô tả & thông số vào khung dựng', 'ok');
  };

  const deleteJob = async (e, id) => {
    e?.stopPropagation();
    if (!confirm('Xóa tác phẩm này?')) return;
    try {
      await api.deleteJob(id);
      setJobs((l) => l.filter((x) => x.id !== id));
      if (spotlightId === id) setSpotlightId(null);
      if (modalJob?.id === id) setModalJob(null);
      toast('Đã xóa tác phẩm', 'ok');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  const clearFailed = async () => {
    const failed = jobs.filter((j) => j.status === 'failed');
    if (!failed.length) return;
    if (!confirm(`Xóa ${failed.length} tác vụ bị lỗi?`)) return;
    try {
      await Promise.all(failed.map((j) => api.deleteJob(j.id)));
      setJobs((l) => l.filter((j) => j.status !== 'failed'));
      toast('Đã dọn các tác vụ lỗi', 'ok');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const appendStyleTag = (tag) => {
    setPrompt((prev) => {
      const clean = prev.trim();
      if (!clean) return tag;
      if (clean.includes(tag)) return prev;
      return `${clean}, ${tag}`;
    });
  };

  const running = jobs.filter((j) => ['queued', 'processing'].includes(j.status)).length;
  const doneCount = jobs.filter((j) => j.status === 'completed').length;
  const failedCount = jobs.filter((j) => j.status === 'failed').length;
  const activeProject = projects.find((p) => p.id === active);

  const shown = useMemo(
    () =>
      jobs.filter((j) => {
        if (tab === 'running' && !['queued', 'processing'].includes(j.status)) return false;
        if (tab === 'done' && j.status !== 'completed') return false;
        if (tab === 'failed' && j.status !== 'failed') return false;
        if (searchText.trim() && !(j.prompt || '').toLowerCase().includes(searchText.trim().toLowerCase())) return false;
        return true;
      }),
    [jobs, tab, searchText]
  );

  const spotlightJob = useMemo(() => {
    if (spotlightId) {
      const match = jobs.find((j) => j.id === spotlightId);
      if (match) return match;
    }
    return jobs.find((j) => j.status === 'completed' && j.mediaUrl) || jobs[0] || null;
  }, [jobs, spotlightId]);

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      {/* ============================================================
          LEFT INSPECTOR DOCK: Director's Console & AI Prompt Co-Pilot
         ============================================================ */}
      <aside className="dock-shell flex w-full shrink-0 flex-col border-b border-white/[0.07] lg:h-full lg:w-[400px] lg:border-b-0 lg:border-r xl:w-[425px]">
        {/* Dock Mode Tabs */}
        <div className="flex items-center gap-1.5 border-b border-white/[0.07] p-3">
          <button
            onClick={() => setDockMode('compose')}
            className={clsx(
              'flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-[12.5px] font-semibold transition',
              dockMode === 'compose'
                ? 'bg-gradient-to-r from-indigo-500/25 to-cyan-500/20 text-white border border-indigo-400/40'
                : 'text-mist-400 hover:bg-white/[0.04] hover:text-mist-100 border border-transparent'
            )}
          >
            <Clapperboard size={14} className={dockMode === 'compose' ? 'text-cyan-400' : ''} />
            Tạo Video
          </button>
          <button
            onClick={() => setDockMode('copilot')}
            className={clsx(
              'flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-[12.5px] font-semibold transition',
              dockMode === 'copilot'
                ? 'bg-gradient-to-r from-violet-500/25 to-indigo-500/20 text-white border border-violet-400/40'
                : 'text-mist-400 hover:bg-white/[0.04] hover:text-mist-100 border border-transparent'
            )}
          >
            <Wand2 size={14} className={dockMode === 'copilot' ? 'text-violet-300' : ''} />
            AI Viết Prompt
          </button>
        </div>

        {dockMode === 'copilot' ? (
          <div className="min-h-[380px] flex-1 overflow-hidden">
            <ChatDrawer
              embedded
              onUsePrompt={(txt) => {
                setPrompt(txt);
                setDockMode('compose');
                toast('Đã đưa prompt vào khung Tạo Video!', 'ok');
              }}
            />
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (e.dataTransfer?.files?.length) onPick(e.dataTransfer.files);
              }}
              className={clsx('min-h-0 flex-1 space-y-4 overflow-y-auto p-4 transition', dragOver && 'bg-indigo-500/[0.06]')}
            >
              {/* Sync from Open Muse Window Banner */}
              {openSessions.length > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2">
                  <span className="text-[11.5px] text-cyan-200">
                    Đang mở <b>{openSessions.length}</b> cửa sổ Muse riêng
                  </span>
                  <button
                    onClick={pullFromMuseWindow}
                    disabled={pulling}
                    className="flex shrink-0 items-center gap-1 rounded-lg bg-cyan-400/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-400/30 disabled:opacity-50"
                  >
                    {pulling ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                    Lấy video về
                  </button>
                </div>
              )}

              {/* Prompt Box */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-[12.5px] font-semibold text-white">Kịch bản cảnh quay (Prompt)</label>
                  <button
                    onClick={() => setDockMode('copilot')}
                    className="flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:text-cyan-300"
                  >
                    <Wand2 size={11} /> Nhờ AI viết hộ
                  </button>
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#08090f] transition focus-within:border-indigo-400/70 focus-within:ring-2 focus-within:ring-indigo-500/20">
                  <textarea
                    value={prompt}
                    maxLength={1000}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) generate();
                    }}
                    rows={5}
                    placeholder="Mô tả chi tiết bối cảnh, chuyển động nhân vật, góc máy, ánh sáng và âm thanh... (Ctrl+Enter để tạo)"
                    className="block w-full resize-none bg-transparent px-3.5 py-3 text-[13px] leading-relaxed text-white outline-none placeholder:text-mist-400/60"
                  />
                  <div className="flex items-center justify-between border-t border-white/[0.06] bg-white/[0.015] px-3 py-1.5">
                    <div className="flex items-center gap-2">
                      {prompt && (
                        <button
                          type="button"
                          onClick={() => setPrompt('')}
                          className="text-[11px] text-mist-400 hover:text-rose-300"
                        >
                          Xóa chữ
                        </button>
                      )}
                    </div>
                    <span className="font-mono text-[10.5px] text-mist-400">{prompt.length}/1000</span>
                  </div>
                </div>

                {/* Quick Style Chips */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {STYLE_PRESETS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => appendStyleTag(s.tag)}
                      className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[10.5px] text-mist-300 transition hover:border-indigo-400/50 hover:bg-indigo-500/15 hover:text-white"
                    >
                      + {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reference Assets */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#08090f] p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[12px] font-semibold text-mist-100">
                    <Upload size={13} className="text-cyan-400" /> Ảnh / Video tham khảo
                  </span>
                  <span className="font-mono text-[10.5px] text-mist-400">{refs.length}/{MAX_REFS}</span>
                </div>

                {refs.length > 0 && (
                  <div className="mb-2.5 grid grid-cols-3 gap-2">
                    {refs.map((r, idx) => (
                      <div key={r.url} className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#121420]">
                        {r.kind === 'video' ? (
                          <div className="relative aspect-[4/3] bg-black">
                            <video src={r.url} muted className="h-full w-full object-cover" />
                            <span className="absolute bottom-1 left-1 rounded bg-black/80 px-1 font-mono text-[8.5px] text-white">MP4</span>
                          </div>
                        ) : (
                          <img src={r.url} alt="" className="aspect-[4/3] w-full object-cover" />
                        )}
                        <button
                          type="button"
                          onClick={() => setRefs((l) => l.filter((x) => x.url !== r.url))}
                          className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-black/75 text-mist-200 hover:bg-rose-500 hover:text-white"
                          title="Bỏ"
                        >
                          <X size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrompt((p) => (p ? `${p} @${idx + 1}` : `@${idx + 1} `))}
                          className="block w-full truncate border-t border-white/[0.06] py-1 text-center font-mono text-[10px] text-cyan-300 hover:bg-indigo-500/20"
                        >
                          Chèn @{idx + 1}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {refs.length < MAX_REFS && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.02] py-3 text-[12px] text-mist-300 transition hover:border-indigo-400/60 hover:bg-indigo-500/[0.08] hover:text-white"
                  >
                    {uploading ? <Loader2 size={14} className="animate-spin text-cyan-400" /> : <Plus size={14} className="text-cyan-400" />}
                    <span>Kéo thả hoặc chọn ảnh / video mẫu</span>
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  hidden
                  onChange={(e) => onPick(e.target.files)}
                />
              </div>

              {/* Aspect Ratio */}
              <div>
                <span className="mb-2 block text-[12px] font-semibold text-mist-200">Tỉ lệ khung hình</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: '16:9', label: 'Ngang', box: 'w-5 h-3' },
                    { id: '9:16', label: 'Dọc Reels', box: 'w-3 h-5' },
                    { id: '1:1', label: 'Vuông', box: 'w-3.5 h-3.5' },
                  ].map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSize(r.id)}
                      className={clsx(
                        'flex flex-col items-center justify-center gap-1.5 rounded-xl border py-2.5 transition',
                        size === r.id
                          ? 'border-cyan-400/60 bg-indigo-500/20 text-white shadow-[0_0_20px_-8px_rgba(34,211,238,0.65)]'
                          : 'border-white/[0.07] bg-[#08090f] text-mist-400 hover:border-white/20 hover:text-mist-100'
                      )}
                    >
                      <span className={clsx('rounded-[2px] border-[1.5px] border-current', r.box)} />
                      <span className="font-mono text-[11.5px] font-semibold">{r.id}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Duration & Advanced */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1.5 block text-[12px] font-semibold text-mist-200">Thời lượng</span>
                  <div className="seg w-full">
                    {[5, 8, 10].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDuration(d)}
                        className={clsx('flex-1', duration === d && 'on')}
                        style={{ minWidth: 0 }}
                      >
                        {d}s
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-[12px] font-semibold text-mist-200">Công cụ khác</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setParamsOpen(true)}
                      className={clsx(
                        'flex h-[38px] flex-1 items-center justify-center gap-1 rounded-xl border text-[11.5px] font-medium transition',
                        buildExtra(params)
                          ? 'border-cyan-400/50 bg-indigo-500/20 text-cyan-300'
                          : 'border-white/[0.08] bg-[#08090f] text-mist-300 hover:border-white/20 hover:text-white'
                      )}
                      title="Thông số nâng cao"
                    >
                      <SlidersHorizontal size={13} /> Tham số
                    </button>
                    <button
                      type="button"
                      onClick={() => setQueueOpen(true)}
                      className="flex h-[38px] items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-[#08090f] px-2.5 text-[11.5px] text-mist-300 hover:border-white/20 hover:text-white"
                      title="Hàng đợi chạy tự động"
                    >
                      <Clock size={13} />
                      <span className="font-mono text-[10.5px]">{running}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Footer CTA */}
            <div className="shrink-0 border-t border-white/[0.07] bg-[#0a0b12] p-4">
              <div className="mb-2.5 flex items-center justify-between text-[11.5px] text-mist-400">
                <span>
                  {summary?.usable
                    ? `Sẵn sàng ${summary.usable} TK · Hạn mức ${summary.weeklyLeftPct ?? '—'}%`
                    : (
                      <button onClick={() => nav('/accounts')} className="text-amber-300 underline">
                        Chưa gắn tài khoản Muse → Gắn ngay
                      </button>
                    )}
                </span>
                <span className="font-mono text-cyan-300">{duration}s · {size}</span>
              </div>
              <button
                onClick={generate}
                disabled={busy}
                className="cinema-btn flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl text-[15px] font-bold tracking-wide"
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                <span>Tạo Video Ngay</span>
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* ============================================================
          RIGHT STAGE: Cinema Theater + Filmstrip Library
         ============================================================ */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* Stage Top Filter & Project Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#090b12]/80 px-5 py-3 backdrop-blur-xl">
          {/* Left: Project + Status Segmented */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex items-center rounded-xl border border-white/[0.08] bg-[#0e101a] px-2.5 py-1.5">
              <select
                value={active || ''}
                onChange={(e) => setActive(e.target.value || null)}
                className="cursor-pointer appearance-none bg-transparent pr-5 text-[12.5px] font-semibold text-white outline-none"
              >
                <option value="" className="bg-[#121421]">Tất cả dự án</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#121421]">{p.name}</option>
                ))}
              </select>
              <ChevronDown size={13} className="pointer-events-none absolute right-2 text-mist-400" />
            </div>

            {activeProject && (
              <button
                onClick={(e) => removeProject(e, activeProject.id)}
                className="flex items-center gap-1 rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-2 py-1 text-[11px] text-cyan-300"
                title="Xóa dự án đang chọn"
              >
                {activeProject.name} <X size={11} />
              </button>
            )}

            <button
              onClick={addProject}
              className="flex items-center gap-1 rounded-xl border border-dashed border-white/15 px-2.5 py-1.5 text-[12px] text-mist-300 transition hover:border-indigo-400/50 hover:text-white"
            >
              <Plus size={13} /> Dự án
            </button>

            <div className="seg ml-1">
              {[
                ['all', `Tất cả (${jobs.length})`],
                ['running', `Đang tạo (${running})`],
                ['done', `Hoàn tất (${doneCount})`],
                ['failed', `Lỗi (${failedCount})`],
                ['inspire', 'Cảm hứng'],
              ].map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={clsx(tab === k && 'on')}
                  style={{ minWidth: 0, padding: '5px 10px', fontSize: 12 }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Right: Search + Actions */}
          <div className="flex items-center gap-2">
            {tab !== 'inspire' && (
              <label className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-mist-400" />
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Tìm kiếm tác phẩm..."
                  className="h-9 w-[175px] rounded-xl border border-white/[0.08] bg-[#0b0d16] pl-8 pr-3 text-[12px] text-white outline-none placeholder:text-mist-400/70 focus:border-indigo-400/60"
                />
              </label>
            )}
            {failedCount > 0 && tab !== 'inspire' && (
              <button
                onClick={clearFailed}
                className="flex h-9 items-center gap-1 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 text-[12px] text-rose-300 hover:bg-rose-500/20"
              >
                <Trash2 size={12} /> Dọn lỗi
              </button>
            )}
            <button
              onClick={loadJobs}
              title="Làm mới danh sách"
              className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-mist-300 transition hover:border-indigo-400/50 hover:text-white"
            >
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {/* Scrollable Stage Content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 lg:p-6">
          {tab === 'inspire' ? (
            <div className="mx-auto max-w-[1160px] pb-6">
              {/* Scene Pills */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {SCENES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setScene(s.id)}
                    className={clsx(
                      'group relative overflow-hidden rounded-2xl border p-3.5 text-left transition',
                      scene === s.id
                        ? 'border-cyan-400/60 bg-indigo-500/15 shadow-[0_10px_28px_-14px_rgba(34,211,238,0.5)]'
                        : 'border-white/[0.08] bg-[#0e101a] hover:border-white/20'
                    )}
                  >
                    <div className={clsx('pointer-events-none absolute inset-0 bg-gradient-to-br opacity-50', s.grad)} />
                    <div className="relative">
                      <p className="text-[13px] font-semibold text-white">{s.title}</p>
                      <p className="mt-1 text-[11px] leading-snug text-mist-300">{s.desc}</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="mt-6">
                <div className="mb-3.5 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-[14px] font-semibold text-white">
                    <BookOpen size={15} className="text-cyan-400" />
                    Kho Kịch Bản Mẫu Thực Chiến
                    <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 font-mono text-[10.5px] font-normal text-mist-300">
                      {inspirationsByScene(scene).length} mẫu
                    </span>
                  </h3>
                  <button
                    onClick={() => setShowFormula((v) => !v)}
                    className="flex items-center gap-1.5 text-[12px] font-medium text-cyan-400 hover:text-cyan-300"
                  >
                    <Sparkles size={12} /> Công thức viết prompt {showFormula ? 'Thu gọn' : 'Mở xem'}
                  </button>
                </div>

                {showFormula && (
                  <div className="mb-4 rounded-2xl border border-indigo-400/30 bg-indigo-500/[0.07] p-4">
                    <pre className="whitespace-pre-wrap break-words rounded-xl bg-black/50 p-3 font-mono text-[11px] leading-relaxed text-mist-100">
{FORMULA.pattern}
                    </pre>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {FORMULA.rules.map((r) => (
                        <p key={r.k} className="text-[11.5px] leading-relaxed text-mist-300">
                          <b className="text-white">{r.k}</b> · {r.v}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  {inspirationsByScene(scene).map((it) => (
                    <button
                      key={it.id}
                      onClick={() => {
                        setDockMode('compose');
                        setPrompt(it.prompt);
                        setDuration([5, 8, 10].includes(it.duration) ? it.duration : 5);
                        setSize(it.size === '9:16' ? '9:16' : '16:9');
                        toast(`Đã nạp mẫu "${it.title}" vào khung Tạo Video`, 'ok');
                      }}
                      className="studio-card group flex flex-col p-4 text-left transition hover:-translate-y-0.5 hover:border-indigo-400/60"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[13.5px] font-semibold text-white group-hover:text-cyan-300">{it.title}</p>
                        <span className="shrink-0 rounded-lg bg-white/[0.07] px-2 py-0.5 font-mono text-[10px] text-mist-300">
                          {it.duration}s · {it.size}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-mist-400">
                        {it.prompt}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {it.tags.map((t) => (
                          <span key={t} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[10px] text-mist-300">
                            {t}
                          </span>
                        ))}
                        <span className="ml-auto text-[11px] font-semibold text-cyan-400 opacity-0 transition group-hover:opacity-100">
                          Áp dụng ngay →
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : shown.length === 0 ? (
            <div className="grid place-items-center py-24 text-center">
              <div className="grid h-16 w-16 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-cyan-300">
                <Film size={26} />
              </div>
              <p className="mt-4 text-[15px] font-semibold text-white">
                {jobs.length === 0 ? 'Phòng dựng chưa có video nào' : 'Không tìm thấy tác phẩm phù hợp'}
              </p>
              <p className="mt-1.5 max-w-sm text-[12.5px] text-mist-400">
                Nhập mô tả bên cột trái rồi bấm <b>Tạo Video Ngay</b>, hoặc lấy kịch bản mẫu từ Kho Cảm Hứng.
              </p>
              <button
                onClick={() => setTab('inspire')}
                className="cinema-btn mt-5 rounded-xl px-4 py-2 text-[12.5px] font-semibold"
              >
                Mở Kho Cảm Hứng
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Hero Cinema Theater Stage */}
              {spotlightJob && (
                <div className="studio-card overflow-hidden border-indigo-400/25">
                  <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
                    {/* Screen */}
                    <div className="relative flex min-h-[260px] max-h-[420px] items-center justify-center bg-[#040508]">
                      {spotlightJob.mediaUrl ? (
                        /\.(mp4|webm|mov)/i.test(spotlightJob.mediaUrl) ? (
                          <video
                            key={spotlightJob.id}
                            src={spotlightJob.mediaUrl}
                            controls
                            autoPlay
                            loop
                            playsInline
                            className="max-h-[420px] w-full object-contain"
                          />
                        ) : (
                          <img src={spotlightJob.mediaUrl} alt="" className="max-h-[420px] w-full object-contain" />
                        )
                      ) : (
                        <div className="flex flex-col items-center gap-2.5 p-8 text-center">
                          {['queued', 'processing'].includes(spotlightJob.status) ? (
                            <>
                              <Loader2 size={28} className="animate-spin text-cyan-400" />
                              <p className="text-[13px] font-medium text-white">Đang kết xuất video ({spotlightJob.progress || 0}%)…</p>
                            </>
                          ) : (
                            <>
                              <AlertTriangle size={28} className="text-rose-400" />
                              <p className="max-w-md text-[12.5px] text-rose-200">{spotlightJob.error || 'Tác vụ thất bại'}</p>
                            </>
                          )}
                        </div>
                      )}
                      <button
                        onClick={() => setModalJob(spotlightJob)}
                        title="Phóng to toàn khung"
                        className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-xl border border-white/15 bg-black/60 text-mist-200 backdrop-blur hover:text-white"
                      >
                        <Maximize2 size={14} />
                      </button>
                    </div>

                    {/* Inspector Info */}
                    <div className="flex flex-col justify-between border-t border-white/[0.07] p-5 lg:border-l lg:border-t-0">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="eyebrow">Rạp Chiếu Xem Trước</span>
                          <span className="font-mono text-[11px] text-mist-400">{fmtAgo(spotlightJob.createdAt)}</span>
                        </div>
                        <p className="mt-3 line-clamp-6 rounded-xl border border-white/[0.07] bg-[#08090f] p-3 text-[12.5px] leading-relaxed text-mist-100">
                          {spotlightJob.prompt}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px] text-mist-300">
                          <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">{spotlightJob.params?.duration || 5}s</span>
                          <span className="rounded-lg bg-white/[0.06] px-2.5 py-1">{spotlightJob.params?.size || '16:9'}</span>
                          {spotlightJob.params?.extra && (
                            <span className="rounded-lg bg-indigo-500/15 px-2.5 py-1 text-cyan-300">{spotlightJob.params.extra}</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => reuseJob(spotlightJob)}
                          className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 text-[12px] font-medium text-white hover:border-indigo-400/50"
                        >
                          <Copy size={13} /> Dùng lại Prompt
                        </button>
                        {spotlightJob.mediaUrl && (
                          <a href={spotlightJob.mediaUrl} download>
                            <button className="cinema-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12px] font-semibold">
                              <Download size={13} /> Tải Video
                            </button>
                          </a>
                        )}
                        <button
                          onClick={(e) => deleteJob(e, spotlightJob.id)}
                          className="ml-auto rounded-xl border border-rose-500/30 px-3 py-2 text-[12px] text-rose-300 hover:bg-rose-500/15"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Filmstrip Gallery Grid */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-[13.5px] font-semibold text-white">
                    Thư viện cảnh quay <span className="ml-1 font-mono text-[11.5px] font-normal text-mist-400">({shown.length})</span>
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {shown.map((j) => (
                    <JobTile
                      key={j.id}
                      job={j}
                      selected={spotlightJob?.id === j.id}
                      onClick={() => setSpotlightId(j.id)}
                      onExpand={(e) => { e.stopPropagation(); setModalJob(j); }}
                      onReuse={(e) => { e.stopPropagation(); reuseJob(j); }}
                      onDelete={(e) => deleteJob(e, j.id)}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <QueueDrawer open={queueOpen} onClose={() => setQueueOpen(false)} prompt={prompt} duration={duration} size={size} />
      <ParamsPanel open={paramsOpen} onClose={() => setParamsOpen(false)} params={params} onChange={setParams} />

      <Modal open={!!modalJob} onClose={() => setModalJob(null)} title="Chi tiết tác phẩm" width="max-w-3xl">
        {modalJob && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-black">
              {modalJob.mediaUrl ? (
                /\.(mp4|webm|mov)/i.test(modalJob.mediaUrl) ? (
                  <video src={modalJob.mediaUrl} controls autoPlay loop className="max-h-[62vh] w-full" />
                ) : (
                  <img src={modalJob.mediaUrl} alt="" className="max-h-[62vh] w-full object-contain" />
                )
              ) : (
                <div className="grid h-44 place-items-center px-6 text-center text-[13px] text-mist-300">
                  {modalJob.status === 'failed' ? modalJob.error : 'Video đang được tạo...'}
                </div>
              )}
            </div>
            <p className="rounded-xl border border-white/[0.07] bg-[#08090f] p-3 text-[13px] leading-relaxed text-mist-100">
              {modalJob.prompt}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-mist-400">
                <span>{modalJob.params?.duration}s · {modalJob.params?.size}</span>
                {modalJob.params?.extra && <span>{modalJob.params.extra}</span>}
                <span>{fmtAgo(modalJob.createdAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { reuseJob(modalJob); setModalJob(null); }}
                  className="flex items-center gap-1.5 rounded-xl border border-white/12 px-3.5 py-2 text-[12px] text-mist-100 hover:border-indigo-400/50"
                >
                  <Copy size={13} /> Dùng lại prompt
                </button>
                {modalJob.mediaUrl && (
                  <a href={modalJob.mediaUrl} download>
                    <button className="cinema-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-[12px] font-semibold">
                      <Download size={13} /> Tải xuống
                    </button>
                  </a>
                )}
                <button
                  onClick={(e) => deleteJob(e, modalJob.id)}
                  className="rounded-xl border border-rose-500/30 px-3.5 py-2 text-[12px] text-rose-300 hover:bg-rose-500/15"
                >
                  Xóa
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function JobTile({ job, selected, onClick, onExpand, onReuse, onDelete }) {
  const running = ['queued', 'processing'].includes(job.status);
  const failed = job.status === 'failed';
  const done = job.status === 'completed';
  const isVideo = /\.(mp4|webm|mov)/i.test(job.mediaUrl || '');
  const title = (job.prompt || 'Chưa đặt tên').split(/[：:，,。.\n]/)[0].slice(0, 38);

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') onClick(); }}
      className={clsx(
        'group relative aspect-[16/10] cursor-pointer overflow-hidden rounded-2xl border bg-[#0d0f18] text-left transition duration-200 hover:-translate-y-0.5',
        selected
          ? 'border-cyan-400/75 ring-2 ring-cyan-400/20 shadow-[0_18px_40px_-18px_rgba(34,211,238,0.45)]'
          : 'border-white/[0.08] hover:border-indigo-400/50'
      )}
    >
      {job.mediaUrl ? (
        isVideo ? (
          <video
            src={`${job.mediaUrl}#t=0.5`}
            preload="metadata"
            muted
            loop
            playsInline
            onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
            onMouseLeave={(e) => e.currentTarget.pause()}
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <img src={job.mediaUrl} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        )
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(99,102,241,0.18),transparent_65%)]">
          {running ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 size={24} className="animate-spin text-cyan-400" />
              <span className="font-mono text-[11px] text-cyan-300">{job.progress || 0}%</span>
            </div>
          ) : failed ? (
            <AlertTriangle size={22} className="text-rose-400" />
          ) : (
            <ImageIcon size={22} className="text-mist-400" />
          )}
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/35" />

      {/* Top Status + Quick Actions */}
      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
        <span
          className={clsx(
            'flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium backdrop-blur-md',
            running && 'border-white/20 bg-black/65 text-mist-100',
            done && 'border-cyan-400/40 bg-[#0d1829]/85 text-cyan-300',
            failed && 'border-rose-400/40 bg-rose-950/85 text-rose-300'
          )}
        >
          {running && <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 pulse-dot" />}
          {done && <Check size={11} />}
          {failed && <X size={11} />}
          {running ? `Đang tạo · ${job.progress || 0}%` : done ? 'Hoàn tất' : failed ? 'Thất bại' : job.status}
        </span>

        <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
          <button
            onClick={onExpand}
            title="Phóng to"
            className="grid h-7 w-7 place-items-center rounded-lg bg-black/70 text-mist-200 backdrop-blur hover:bg-indigo-500 hover:text-white"
          >
            <Maximize2 size={12} />
          </button>
          <button
            onClick={onReuse}
            title="Dùng lại prompt"
            className="grid h-7 w-7 place-items-center rounded-lg bg-black/70 text-mist-200 backdrop-blur hover:bg-indigo-500 hover:text-white"
          >
            <Copy size={12} />
          </button>
          {job.mediaUrl && (
            <a href={job.mediaUrl} download onClick={(e) => e.stopPropagation()} title="Tải xuống">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-black/70 text-mist-200 backdrop-blur hover:bg-cyan-500 hover:text-white">
                <Download size={12} />
              </span>
            </a>
          )}
          <button
            onClick={onDelete}
            title="Xóa"
            className="grid h-7 w-7 place-items-center rounded-lg bg-black/70 text-mist-200 backdrop-blur hover:bg-rose-500 hover:text-white"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {done && job.mediaUrl && (
        <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-black/45 p-2.5 text-white/90 opacity-0 backdrop-blur transition group-hover:opacity-100">
          <Play size={14} />
        </span>
      )}

      <div className="absolute inset-x-0 bottom-0 p-3.5">
        <p className="line-clamp-1 text-[13.5px] font-semibold text-white">{title}</p>
        <p className="mt-0.5 flex items-center gap-2 font-mono text-[10.5px] text-mist-300">
          <span>{job.params?.duration}s · {job.params?.size}</span>
          <span>·</span>
          <span>{fmtAgo(job.createdAt)}</span>
        </p>
        {running && (
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all" style={{ width: `${Math.max(4, job.progress || 0)}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}
