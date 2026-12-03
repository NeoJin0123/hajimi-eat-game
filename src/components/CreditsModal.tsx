import { X } from 'lucide-react';
import { CREDITS } from '../game/constants';
import { sanitizeCreditField } from '../game/rules';

interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * 合规素材致谢浮层
 * 严格遍历 CREDITS 配置渲染，并隐藏所有内部 note 字段（不要让 note 可视化）。
 */
export function CreditsModal({ open, onClose }: CreditsModalProps) {
  if (!open) return null;

  const projectTitle = sanitizeCreditField(CREDITS.project.title);
  const contactText = sanitizeCreditField(CREDITS.contact);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop w-full max-w-xl max-h-[82vh] flex flex-col rounded-3xl border-2 border-sky-200/30 bg-[#131F35]/95 text-slate-100 shadow-[0_20px_60px_rgba(0,0,0,0.55)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 id="credits-modal-title" className="font-display text-xl text-sky-200 tracking-wide">
              素材致谢与授权说明
            </h2>
            {projectTitle && (
              <p className="text-xs text-slate-300/75 mt-0.5">{projectTitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭素材致谢"
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto space-y-5 text-sm leading-relaxed">
          <section className="space-y-1.5">
            <h3 className="font-display text-base text-amber-200">作品声明</h3>
            <ul className="space-y-1 text-slate-200/85 text-xs">
              {CREDITS.project.statement.map((line, idx) => {
                const clean = sanitizeCreditField(line);
                if (!clean) return null;
                return <li key={idx}>• {clean}</li>;
              })}
            </ul>
          </section>

          <section className="space-y-2.5">
            <h3 className="font-display text-base text-amber-200">角色造型参考</h3>
            <div className="space-y-2.5">
              {CREDITS.characters.map((ch) => {
                const name = sanitizeCreditField(ch.name);
                const inspiration = sanitizeCreditField(ch.inspiration);
                const license = sanitizeCreditField(ch.licenseStatus);
                if (!name) return null;
                return (
                  <div key={name} className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 space-y-1">
                    <div className="font-bold text-sky-200 text-sm">{name}</div>
                    {inspiration && (
                      <div className="text-xs text-slate-200/85">灵感来源：{inspiration}</div>
                    )}
                    {license && (
                      <div className="text-xs text-slate-300/70">授权状态：{license}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-2.5">
            <h3 className="font-display text-base text-amber-200">音频与合成说明</h3>
            <div className="space-y-2">
              {CREDITS.audio.map((au, idx) => {
                const title = sanitizeCreditField(au.title);
                const author = sanitizeCreditField(au.author);
                const platform = sanitizeCreditField(au.platform);
                const license = sanitizeCreditField(au.license);
                if (!title) return null;
                return (
                  <div key={idx} className="rounded-2xl bg-white/5 border border-white/10 px-4 py-2.5 space-y-0.5 text-xs">
                    <div className="font-bold text-purple-200 text-sm">{title}</div>
                    {author && <div className="text-slate-200/85">作者 / 制作：{author}</div>}
                    {platform && <div className="text-slate-300/75">来源：{platform}</div>}
                    {license && <div className="text-emerald-300/90">协议：{license}</div>}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-base text-amber-200">制作工具</h3>
            <div className="flex flex-wrap gap-3 text-xs text-slate-200/85">
              {CREDITS.tools.map((tool, idx) => {
                const name = sanitizeCreditField(tool.name);
                if (!name) return null;
                return (
                  <span key={idx} className="rounded-xl bg-white/5 border border-white/10 px-3 py-1.5">
                    {name}
                  </span>
                );
              })}
            </div>
          </section>

          {contactText && (
            <p className="text-xs text-slate-300/75 pt-2 border-t border-white/10">
              {contactText}
            </p>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-white/10 flex justify-end bg-black/20">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-2xl font-display text-sm bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold shadow-[0_4px_0_#0284C7] active:translate-y-0.5 transition-all cursor-pointer"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
