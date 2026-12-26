import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useAthlix } from '../../context/AthlixContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useAthlix();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 no-print">
      {toasts.map((t) => {
        const Icon =
          t.tone === 'error' ? AlertCircle : t.tone === 'info' ? Info : CheckCircle2;
        const toneColor =
          t.tone === 'error'
            ? 'text-rose-400 border-rose-500/30'
            : t.tone === 'info'
            ? 'text-sky-400 border-slate-700'
            : 'text-emerald-400 border-emerald-500/30';

        return (
          <div
            key={t.id}
            className={`flex items-center gap-2.5 rounded-lg border bg-[#0c1425] px-4 py-2.5 text-xs font-medium shadow-xl ${toneColor}`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="text-slate-100">{t.text}</span>
            <button
              onClick={() => dismissToast(t.id)}
              className="ml-2 text-slate-500 hover:text-slate-300 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
