import React from 'react';

export interface RadarDataPoint {
  label: string;
  value: number; // 0 - 100
  benchmark?: number; // 0 - 100
}

interface ChartRadarProps {
  data: RadarDataPoint[];
  size?: number;
  label?: string;
  benchmarkLabel?: string;
}

export const ChartRadar: React.FC<ChartRadarProps> = ({
  data,
  size = 280,
  label = 'Current Status',
  benchmarkLabel = 'Elite Benchmark',
}) => {
  const radius = size * 0.38;
  const center = size / 2;
  const numAxes = data.length;
  const angleStep = (Math.PI * 2) / numAxes;

  // Grid concentric rings (20%, 40%, 60%, 80%, 100%)
  const levels = [0.2, 0.4, 0.6, 0.8, 1.0];

  const getCoordinates = (value: number, index: number) => {
    const angle = index * angleStep - Math.PI / 2;
    const r = (value / 100) * radius;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    return { x, y };
  };

  const athletePoints = data
    .map((d, i) => {
      const { x, y } = getCoordinates(d.value, i);
      return `${x},${y}`;
    })
    .join(' ');

  const benchmarkPoints = data
    .map((d, i) => {
      const { x, y } = getCoordinates(d.benchmark ?? 85, i);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} className="overflow-visible">
        {/* Background Web Rings */}
        {levels.map((lvl, idx) => (
          <polygon
            key={idx}
            points={data
              .map((_, i) => {
                const angle = i * angleStep - Math.PI / 2;
                const r = lvl * radius;
                return `${center + r * Math.cos(angle)},${center + r * Math.sin(angle)}`;
              })
              .join(' ')}
            fill="none"
            stroke="currentColor"
            className="text-slate-800"
            strokeWidth="1"
            strokeDasharray={idx === levels.length - 1 ? 'none' : '3,3'}
          />
        ))}

        {/* Axis lines from center to outer vertex */}
        {data.map((_, i) => {
          const angle = i * angleStep - Math.PI / 2;
          const x2 = center + radius * Math.cos(angle);
          const y2 = center + radius * Math.sin(angle);
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              className="text-slate-800"
              strokeWidth="1"
            />
          );
        })}

        {/* Benchmark Polygon */}
        <polygon
          points={benchmarkPoints}
          fill="rgba(56, 189, 248, 0.12)"
          stroke="#38bdf8"
          strokeWidth="1.5"
          strokeDasharray="4,4"
        />

        {/* Athlete Polygon */}
        <polygon
          points={athletePoints}
          fill="rgba(16, 185, 129, 0.25)"
          stroke="#10b981"
          strokeWidth="2.5"
        />

        {/* Data points circles */}
        {data.map((d, i) => {
          const { x, y } = getCoordinates(d.value, i);
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="4"
              className="fill-emerald-400 stroke-slate-900 stroke-2"
            />
          );
        })}

        {/* Labels */}
        {data.map((d, i) => {
          const angle = i * angleStep - Math.PI / 2;
          const labelDist = radius + 22;
          const lx = center + labelDist * Math.cos(angle);
          const ly = center + labelDist * Math.sin(angle);
          return (
            <text
              key={i}
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="text-[11px] font-semibold fill-slate-300 select-none"
            >
              {d.label} ({d.value})
            </text>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="flex items-center gap-6 mt-4 text-xs">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-full bg-emerald-500 inline-block" />
          <span className="text-slate-300 font-medium">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-0.5 w-5 border-t-2 border-dashed border-sky-400 inline-block" />
          <span className="text-slate-400 font-medium">{benchmarkLabel}</span>
        </div>
      </div>
    </div>
  );
};
