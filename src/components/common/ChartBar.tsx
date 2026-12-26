import React from 'react';

export interface BarDataPoint {
  label: string;
  load: number;
}

interface ChartBarProps {
  data: BarDataPoint[];
  unit?: string;
  height?: number;
}

export const ChartBar: React.FC<ChartBarProps> = ({ data, unit = 'AU', height = 180 }) => {
  const maxVal = Math.max(...data.map((d) => d.load), 100);

  return (
    <div className="w-full">
      <div className="flex items-end justify-between gap-3 pt-4" style={{ height }}>
        {data.map((d, idx) => {
          const pct = Math.max(2, Math.round((d.load / maxVal) * 100));
          const isCurrent = idx === data.length - 1;
          return (
            <div key={d.label} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {d.load}
              </span>
              <div className="relative w-full flex-1 flex items-end rounded-md bg-slate-900/60 overflow-hidden max-w-[56px]">
                <div
                  className={`w-full rounded-t-sm transition-all duration-300 ${
                    isCurrent ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                  style={{ height: d.load > 0 ? `${pct}%` : '2%' }}
                />
              </div>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">{d.label}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-slate-800/70 pt-2 text-[11px] text-slate-500">
        <span>Rolling weekly load (Duration × RPE)</span>
        <span className="font-mono">{unit}</span>
      </div>
    </div>
  );
};
