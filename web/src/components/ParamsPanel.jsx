import { useEffect, useState } from 'react';
import { X, RotateCcw, Sliders, Dices, Save } from 'lucide-react';
import { useToast } from './ui.jsx';

const DEFAULTS = {
  stylize: 100,
  chaos: 0,
  weird: 0,
  iw: 1,
  cw: 0,
  sw: 0,
  seed: '',
  quality: 1,
};

export const PARAM_SPECS = [
  { key: 'stylize', label: 'Cách điệu (Stylize)', min: 0, max: 1000, step: 10, flag: '--st', hint: 'Giá trị cao tăng tính nghệ thuật, thấp bám sát mô tả hơn' },
  { key: 'chaos', label: 'Độ biến hóa (Chaos)', min: 0, max: 100, step: 1, flag: '--chaos', hint: 'Tăng mức đa dạng bố cục giữa các lần tạo' },
  { key: 'weird', label: 'Độ độc lạ (Weird)', min: 0, max: 3000, step: 50, flag: '--weird', hint: 'Thêm nét thẩm mỹ phá cách ngoài khuôn mẫu' },
  { key: 'iw', label: 'Trọng số ảnh (IW)', min: 0, max: 3, step: 0.1, flag: '--iw', hint: 'Mức độ ảnh tham khảo chi phối khung hình' },
  { key: 'cw', label: 'Giữ nhân vật (CW)', min: 0, max: 100, step: 1, flag: '--cw', hint: 'Độ nhất quán khuôn mặt và trang phục nhân vật' },
  { key: 'sw', label: 'Giữ phong cách (SW)', min: 0, max: 100, step: 1, flag: '--sw', hint: 'Cường độ bám theo phong cách ảnh mẫu' },
  { key: 'quality', label: 'Chất lượng (Quality)', min: 0.25, max: 2, step: 0.25, flag: '--q', hint: 'Mức chi tiết khi kết xuất khung hình' },
];

export function buildExtra(params) {
  const parts = [];
  for (const spec of PARAM_SPECS) {
    const v = params[spec.key];
    if (v === '' || v == null) continue;
    if (Number(v) === DEFAULTS[spec.key]) continue;
    parts.push(`${spec.flag} ${v}`);
  }
  if (params.seed !== '' && params.seed != null) parts.push(`--seed ${String(params.seed).replace(/\D/g, '')}`);
  return parts.length ? parts.join(' ') : null;
}

export default function ParamsPanel({ open, onClose, params, onChange }) {
  const toast = useToast();
  const [draft, setDraft] = useState(params || DEFAULTS);

  useEffect(() => {
    if (open) setDraft(params || DEFAULTS);
  }, [open, params]);

  if (!open) return null;

  const set = (key) => (e) => {
    const raw = e.target.value;
    setDraft((d) => ({ ...d, [key]: raw === '' ? '' : Number(raw) }));
  };

  const reset = () => {
    setDraft({ ...DEFAULTS });
    toast('Đã khôi phục thông số mặc định', 'ok');
  };

  const randomSeed = () => {
    setDraft((d) => ({ ...d, seed: String(Math.floor(Math.random() * 4294967295)) }));
  };

  const apply = () => {
    onChange(draft);
    toast('Đã áp dụng thông số nâng cao', 'ok');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div className="card relative w-full max-w-lg overflow-hidden shadow-2xl fade-in">
        <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.02] px-5 py-3.5">
          <h3 className="flex items-center gap-2 text-[14.5px] font-semibold text-white">
            <Sliders size={15} className="text-cyan-400" /> Thông số kết xuất nâng cao
          </h3>
          <div className="flex items-center gap-1.5">
            <button onClick={reset} className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11.5px] text-mist-400 hover:bg-white/10 hover:text-white">
              <RotateCcw size={11} /> Mặc định
            </button>
            <button onClick={onClose} className="rounded-lg p-1.5 text-mist-400 hover:bg-white/10 hover:text-white">
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="max-h-[62vh] space-y-4 overflow-y-auto px-5 py-4">
          {PARAM_SPECS.map((spec) => (
            <div key={spec.key}>
              <div className="mb-1 flex items-baseline justify-between">
                <label className="text-[12.5px] font-medium text-mist-200">{spec.label}</label>
                <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                  {draft[spec.key] === '' ? 'Mặc định' : draft[spec.key]}
                </span>
              </div>
              <input
                type="range"
                min={spec.min}
                max={spec.max}
                step={spec.step}
                value={draft[spec.key] === '' ? DEFAULTS[spec.key] : draft[spec.key]}
                onChange={set(spec.key)}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-indigo-500"
              />
              <p className="mt-1 text-[10.5px] text-mist-400">{spec.hint}</p>
            </div>
          ))}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-[12.5px] font-medium text-mist-200">Hạt giống (Seed)</label>
              <button onClick={randomSeed} className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300">
                <Dices size={11} /> Tạo ngẫu nhiên
              </button>
            </div>
            <input
              value={draft.seed}
              onChange={(e) => setDraft((d) => ({ ...d, seed: e.target.value.replace(/\D/g, '') }))}
              placeholder="Để trống để chọn ngẫu nhiên"
              className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#090a11] px-3 font-mono text-[12px] text-mist-100 outline-none focus:border-indigo-400/60"
            />
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-[#090a11] px-3.5 py-2.5">
            <p className="text-[11px] text-mist-400">
              Tham số gửi kèm:
              <span className="ml-1.5 font-mono text-cyan-300">{buildExtra(draft) || '(Mặc định)'}</span>
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-white/[0.07] bg-white/[0.02] px-5 py-3">
          <button onClick={onClose} className="rounded-xl border border-white/10 px-4 py-1.5 text-[12.5px] text-mist-300 hover:text-white">
            Hủy
          </button>
          <button onClick={apply} className="cinema-btn flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-[12.5px] font-semibold">
            <Save size={13} /> Áp dụng thông số
          </button>
        </div>
      </div>
    </div>
  );
}

export { DEFAULTS as PARAM_DEFAULTS };
