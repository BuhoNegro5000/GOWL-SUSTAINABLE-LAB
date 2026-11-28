import React, { useState } from "react";

interface RadarAxis {
  label: string;
  actual: number; // 0-100
  benchmark: number; // 0-100
  detail: string;
}

interface RadarProfileChartProps {
  axes: RadarAxis[];
}

export const RadarProfileChart: React.FC<RadarProfileChartProps> = ({ axes }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 108;
  const rings = [25, 50, 75, 100];
  const n = axes.length;

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / n - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const buildPolygon = (vals: number[]) =>
    vals
      .map((v, i) => {
        const pt = getPoint(i, v);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(" ");

  const actualPoly = buildPolygon(axes.map((a) => a.actual));
  const benchPoly = buildPolygon(axes.map((a) => a.benchmark));

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[340px]">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Perfil multidimensional de sostenibilidad"
        >
          {/* Concentric reference rings */}
          {rings.map((ring) => {
            const poly = buildPolygon(axes.map(() => ring));
            return (
              <polygon
                key={ring}
                points={poly}
                fill="none"
                stroke="rgba(114, 230, 162, 0.12)"
                strokeWidth="1"
              />
            );
          })}

          {/* Radial axes */}
          {axes.map((axis, i) => {
            const outer = getPoint(i, 100);
            const labelPt = getPoint(i, 122);
            return (
              <g key={axis.label}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={outer.x}
                  y2={outer.y}
                  stroke="rgba(114, 230, 162, 0.16)"
                  strokeWidth="1"
                />
                <text
                  x={labelPt.x}
                  y={labelPt.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="fill-[#A7C4B5] text-[10px] font-mono uppercase tracking-wider select-none"
                >
                  {axis.label}
                </text>
              </g>
            );
          })}

          {/* Benchmark polygon */}
          <polygon
            points={benchPoly}
            fill="rgba(233, 186, 93, 0.06)"
            stroke="#E9BA5D"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />

          {/* Actual performance polygon */}
          <polygon
            points={actualPoly}
            fill="rgba(114, 230, 162, 0.18)"
            stroke="#72E6A2"
            strokeWidth="2"
          />

          {/* Interactive vertices */}
          {axes.map((axis, i) => {
            const pt = getPoint(i, axis.actual);
            const isHovered = hoveredIdx === i;
            return (
              <g
                key={axis.label}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-crosshair"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : 4}
                  fill="#081710"
                  stroke="#72E6A2"
                  strokeWidth="2"
                />
                <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend & hover readout */}
      <div className="w-full mt-2 pt-3 border-t border-[#1D3B2C] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-4 text-[#A7C4B5]">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-0.5 bg-[#72E6A2]" />
            Desempeño actual
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-0.5 border-t border-dashed border-[#E9BA5D]" />
            Referencia sectorial
          </span>
        </div>
        {hoveredIdx !== null ? (
          <div className="font-mono tabular-nums text-[#72E6A2]">
            {axes[hoveredIdx].label}: {axes[hoveredIdx].actual.toFixed(0)}/100 ({axes[hoveredIdx].detail})
          </div>
        ) : (
          <div className="font-mono text-[#7C9A8B]">Pase el cursor por un vértice</div>
        )}
      </div>
    </div>
  );
};
