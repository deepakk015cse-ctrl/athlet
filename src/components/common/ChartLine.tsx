import React, { useState } from 'react';

export interface LineDataPoint {
  date: string;
  value: number;
  secondaryValue?: number;
}

interface ChartLineProps {
  data: LineDataPoint[];
  metricLabel: string;
  unit: string;
  secondaryLabel?: string;
  height?: number;
}

export const ChartLine: React.FC<ChartLineProps> = ({
  data,
  metricLabel,
  unit,
  secondaryLabel,
  height = 200,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-800 text-slate-500 text-sm">
        No performance points recorded in this period.
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const secValues = data.filter((d) => d.secondaryValue !== undefined).map((d) => d.secondaryValue as number);
  const allVals = [...values, ...secValues];

  const minVal = Math.floor(Math.min(...allVals) * 0.9);
  const maxVal = Math.ceil(Math.max(...allVals) * 1.08) || 1;
  const valRange = maxVal - minVal || 1;

  const width = 600;
  const paddingX = 40;
  const paddingY = 25;
  const chartW = width - paddingX * 2;
  const chartH = height - paddingY * 2;

  const getX = (index: number) => paddingX + (index / (data.length - 1 || 1)) * chartW;
  const getY = (val: number) => height - paddingY - ((val - minVal) / valRange) * chartH;

  const pointsPrimary = data.map((d, i) => `${getX(i)},${getY(d.value)}`).join(' ');
  const pointsSecondary = data
    .filter((d) => d.secondaryValue !== undefined)
    .map((d, i) => `${getX(i)},${getY(d.secondaryValue!)}`)
    .join(' ');

  return (
    <div className="w-full">
      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible select-none"
        >
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const y = height - paddingY - ratio * chartH;
            const valLabel = Math.round(minVal + ratio * valRange);
            return (
              <g key={idx}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-800/80"
                  strokeDasharray="4,4"
                  strokeWidth="1"
                />
                <text
                  x={paddingX - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="text-[10px] fill-slate-500 font-mono"
                >
                  {valLabel}
                </text>
              </g>
            );
          })}

          {/* Area fill for primary */}
          <polygon
            points={`${paddingX},${height - paddingY} ${pointsPrimary} ${width - paddingX},${height - paddingY}`}
            fill="url(#primaryGradient)"
            opacity="0.2"
          />

          <defs>
            <linearGradient id="primaryGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Secondary Line */}
          {secondaryLabel && pointsSecondary && (
            <polyline
              points={pointsSecondary}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
              strokeDasharray="4,4"
            />
          )}

          {/* Primary Line */}
          <polyline
            points={pointsPrimary}
            fill="none"
            stroke="#10b981"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data Points */}
          {data.map((d, i) => {
            const cx = getX(i);
            const cy = getY(d.value);
            const isHovered = hoveredIndex === i;

            return (
              <g
                key={i}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 6 : 4}
                  className={`transition-all duration-150 ${
                    isHovered
                      ? 'fill-white stroke-emerald-500 stroke-3'
                      : 'fill-emerald-400 stroke-slate-900 stroke-2'
                  }`}
                />
                {/* Date label at bottom */}
                <text
                  x={cx}
                  y={height - 6}
                  textAnchor="middle"
                  className="text-[10px] fill-slate-400"
                >
                  {d.date.slice(5)}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Card */}
        {hoveredIndex !== null && data[hoveredIndex] && (
          <div
            className="absolute top-2 left-1/2 -translate-x-1/2 rounded-lg border border-slate-700 bg-slate-900/95 px-3 py-1.5 shadow-xl backdrop-blur-sm pointer-events-none text-xs"
          >
            <span className="text-slate-400">{data[hoveredIndex].date}: </span>
            <span className="font-bold text-emerald-400">
              {data[hoveredIndex].value} {unit}
            </span>
            {data[hoveredIndex].secondaryValue !== undefined && (
              <span className="text-sky-400 ml-2">
                ({secondaryLabel}: {data[hoveredIndex].secondaryValue} {unit})
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400 mt-2 px-1">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 inline-block" />
            <span className="text-slate-300 font-medium">{metricLabel}</span>
          </span>
          {secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 border-t-2 border-dashed border-sky-400 inline-block" />
              <span className="text-slate-400 font-medium">{secondaryLabel}</span>
            </span>
          )}
        </div>
        <span className="text-[11px] text-slate-500">Unit: {unit}</span>
      </div>
    </div>
  );
};
