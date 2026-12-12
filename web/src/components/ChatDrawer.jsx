import { useEffect, useRef, useState } from 'react';
import { Send, Loader2, Trash2, Copy, Wand2, Sparkles, ArrowDownLeft } from 'lucide-react';
import { clsx } from 'clsx';
import { api } from '../lib/api.js';
import { useToast } from './ui.jsx';

const PROMPT_PREFIX =
  '[TEXT-ONLY PROMPT ASSISTANT] Reply with plain text ONLY. Do NOT call any image or video generation tool. ' +
  'Write one clean, detailed English video prompt based on the user request below so they can paste it into the video generator:\n\n';

export default function ChatDrawer({ open = true, onUsePrompt, embedded = false, onClose }) {
  const toast = useToast();
  const [models, setModels] = useState([]);
  const [model, setModel] = useState('muse-spark');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [promptOnly, setPromptOnly] = useState(true);
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    if (!open && !embedded) return;
    api.chatModels().then((d) => {
      setModels(d.models || []);
      if (d.models?.length) setModel(d.models[0].id);
    }).catch(() => {});
  }, [open, embedded]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, busy]);

  const send = async () => {
    const text = input.trim();
    if (!text) return;
    const next = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setBusy(true);
    try {
      const apiMessages = promptOnly
        ? next.map((m, idx) =>
            idx === next.length - 1 && m.role === 'user'
              ? { ...m, content: `${PROMPT_PREFIX}${m.content}` }
              : m
          )
        : next;
      const out = await api.chat({ messages: apiMessages, model });
      setMessages([...next, { role: 'assistant', content: out.content || '(Phản hồi trống)' }]);
    } catch (e) {
      toast(e.message, 'error');
      setMessages(next);
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast('Đã sao chép prompt', 'ok');
    } catch {
      toast('Sao chép thất bại', 'error');
    }
  };

  if (!embedded && !open) return null;

  const content = (
    <div className="flex h-full min-h-0 flex-col">
      {/* Config bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Wand2 size={13} className="text-indigo-400" />
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="h-7 rounded-lg border border-white/[0.09] bg-[#090a11] px-2 font-mono text-[11px] text-mist-200 outline-none"
          >
            {models.length === 0 ? (
              <option value="muse-spark">muse-spark</option>
            ) : (
              models.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))
            )}
          </select>
        </div>

        <div className="flex items-center gap-2.5">
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-mist-300 select-none">
            <input
              type="checkbox"
              checked={promptOnly}
              onChange={(e) => setPromptOnly(e.target.checked)}
              className="accent-indigo-500"
            />
            Chỉ viết Prompt
          </label>
          {messages.length > 0 && (
            <button
              onClick={() => setMessages([])}
              title="Xóa hội thoại"
              className="rounded-lg p-1 text-mist-400 hover:bg-white/10 hover:text-white"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Info Notice */}
      <div className="border-b border-white/[0.06] bg-indigo-500/[0.08] px-4 py-2 text-[11px] leading-relaxed text-indigo-200/90">
        Nhập ý tưởng bằng tiếng Việt → AI viết thành prompt tiếng Anh chuẩn → Bấm <b>«Đưa sang Tạo Video»</b> để dựng thành file MP4 trong Thư viện.
      </div>

      {/* Chat Messages */}
      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="grid place-items-center py-12 text-center">
            <div className="grid h-11 w-11 place-items-center rounded-2xl border border-indigo-400/25 bg-indigo-500/10 text-cyan-300">
              <Sparkles size={20} />
            </div>
            <p className="mt-3 text-[13px] font-medium text-white">Trợ lý viết Prompt Điện Ảnh</p>
            <p className="mt-1 max-w-[260px] text-[11.5px] leading-relaxed text-mist-400">
              Ví dụ: &ldquo;Quay cảnh đám cưới lãng mạn trên bãi biển lúc hoàng hôn, flycam quay chậm&rdquo;
            </p>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={clsx('flex gap-2', m.role === 'user' && 'justify-end')}>
              {m.role === 'assistant' && (
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-indigo-500/20 font-mono text-[10px] font-bold text-cyan-300">
                  AI
                </span>
              )}
              <div
                className={clsx(
                  'max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed',
                  m.role === 'user'
                    ? 'bg-indigo-500/25 text-white border border-indigo-400/30'
                    : 'bg-[#141724] text-mist-100 border border-white/[0.07]'
                )}
              >
                {m.content}
                {m.role === 'assistant' && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-2">
                    {onUsePrompt && (
                      <button
                        onClick={() => onUsePrompt(m.content)}
                        className="flex items-center gap-1 rounded-lg bg-indigo-500/25 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 transition hover:bg-indigo-500/40"
                      >
                        <ArrowDownLeft size={12} /> Đưa sang Tạo Video
                      </button>
                    )}
                    <button
                      onClick={() => copy(m.content)}
                      className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-mist-400 hover:bg-white/5 hover:text-white"
                    >
                      <Copy size={11} /> Sao chép
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
        {busy && (
          <div className="flex items-center gap-2 text-[11.5px] text-mist-300">
            <Loader2 size={13} className="animate-spin text-cyan-400" /> AI đang soạn prompt…
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-white/[0.07] p-3">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
            }}
            rows={2}
            placeholder="Nhập ý tưởng muốn viết prompt… (Enter để gửi)"
            className="max-h-28 min-h-[44px] flex-1 resize-none rounded-xl border border-white/[0.09] bg-[#090a11] px-3 py-2 text-[12.5px] leading-relaxed text-white outline-none placeholder:text-mist-400/60 focus:border-indigo-400/60"
          />
          <button
            onClick={send}
            disabled={busy}
            className="cinema-btn flex h-[44px] items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-semibold"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
          </button>
        </div>
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="fixed right-0 top-0 z-50 flex h-full w-full max-w-[440px] flex-col border-l border-white/[0.08] bg-[#0b0d16]/95 backdrop-blur-2xl fade-in">
        {content}
      </aside>
    </>
  );
}
