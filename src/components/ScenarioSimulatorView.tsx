import React, { useMemo, useState } from "react";
import { RotateCcw, Sparkles } from "lucide-react";
import { SectorProfile } from "../types/gowl";

export interface SimulatorState {
  reusePct: number; // 0-70%
  waterCostPerM3: number; // S/ per m3
  solarTransitionPct: number; // 0-60%
  circularityGainPct: number; // 0-25%
  productionDeltaPct: number; // -30% to +50%
  capexSoles: number;
}

interface ScenarioSimulatorViewProps {
  sector: SectorProfile;
  sim: SimulatorState;
  onChangeSim: (patch: Partial<SimulatorState>) => void;
  onResetSim: () => void;
  onAskCopilot: (prompt: string) => void;
}

export const ScenarioSimulatorView: React.FC<ScenarioSimulatorViewProps> = ({
  sector,
  sim,
  onChangeSim,
  onResetSim,
  onAskCopilot,
}) => {
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);

  const baseWater = sector.baselineKpis.waterWithdrawalM3;
  const baseProd = sector.baselineKpis.productionUnits;
  const baseCarbonKt = sector.baselineKpis.carbonKt;
  const baseRenPct = sector.baselineKpis.renewablePct;
  const baseCircPct = sector.baselineKpis.circularityPct;

  const computed = useMemo(() => {
    const prodFactor = 1 + sim.productionDeltaPct / 100;
    const adjustedProd = Math.max(1, baseProd * prodFactor);
    // Reference demand scales modestly (0.85 elasticity) with production
    const grossWaterDemand = baseWater * (1 + (prodFactor - 1) * 0.85);
    const avoidedWaterM3 = grossWaterDemand * (sim.reusePct / 100);
    const projectedWaterM3 = Math.max(0, grossWaterDemand - avoidedWaterM3);
    const projectedWaterIntensity = projectedWaterM3 / adjustedProd;

    // Energy & Carbon transition (solar + diesel substitution)
    const projectedRenPct = Math.min(95, baseRenPct + sim.solarTransitionPct);
    const energyCarbonReductionFactor = (sim.solarTransitionPct / 100) * 0.62;
    const grossCarbonKt = baseCarbonKt * (1 + (prodFactor - 1) * 0.78);
    const avoidedCarbonKt = grossCarbonKt * energyCarbonReductionFactor;
    const projectedCarbonKt = Math.max(0.2, grossCarbonKt - avoidedCarbonKt);

    // Circularity
    const projectedCircularityPct = Math.min(98, baseCircPct + sim.circularityGainPct);

    // Economics (Soles per year)
    const waterSavingsSoles = avoidedWaterM3 * sim.waterCostPerM3;
    // Approx S/ 320 per tCO2e / energy efficiency saving
    const energySavingsSoles = avoidedCarbonKt * 1000 * 0.085 * 140;
    const totalAnnualSavingsSoles = waterSavingsSoles + energySavingsSoles;
    const paybackYears =
      totalAnnualSavingsSoles > 0 ? sim.capexSoles / totalAnnualSavingsSoles : 0;

    return {
      grossWaterDemand,
      avoidedWaterM3,
      projectedWaterM3,
      projectedWaterIntensity,
      projectedRenPct,
      projectedCarbonKt,
      avoidedCarbonKt,
      projectedCircularityPct,
      waterSavingsSoles,
      energySavingsSoles,
      totalAnnualSavingsSoles,
      paybackYears,
    };
  }, [baseWater, baseProd, baseCarbonKt, baseRenPct, baseCircPct, sim]);

  // 5-year trajectory for Conservative / Base / Optimistic scenarios
  const trajectory = useMemo(() => {
    const years = [0, 1, 2, 3, 4, 5];
    return years.map((yr) => {
      const progress = yr / 5;
      const baseLine = baseCarbonKt * (1 + (sim.productionDeltaPct / 100) * 0.78 * progress);
      const scenarioBase =
        baseCarbonKt - (baseCarbonKt - computed.projectedCarbonKt) * progress;
      const scenarioOpt =
        baseCarbonKt - (baseCarbonKt - computed.projectedCarbonKt) * 1.18 * progress;
      const scenarioCons =
        baseCarbonKt - (baseCarbonKt - computed.projectedCarbonKt) * 0.72 * progress;
      return {
        year: 2026 + yr,
        inaction: Number(baseLine.toFixed(2)),
        base: Number(Math.max(0.2, scenarioBase).toFixed(2)),
        optimistic: Number(Math.max(0.2, scenarioOpt).toFixed(2)),
        conservative: Number(Math.max(0.2, scenarioCons).toFixed(2)),
      };
    });
  }, [baseCarbonKt, computed.projectedCarbonKt, sim.productionDeltaPct]);

  const maxY = Math.max(
    ...trajectory.map((t) => Math.max(t.inaction, t.conservative, t.base))
  ) * 1.12;
  const chartW = 560;
  const chartH = 220;
  const padL = 46;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const toX = (idx: number) => padL + (idx / (trajectory.length - 1)) * plotW;
  const toY = (val: number) => padT + plotH - (val / Math.max(1, maxY)) * plotH;

  const buildPath = (key: "inaction" | "conservative" | "base" | "optimistic") =>
    trajectory
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(pt[key]).toFixed(1)}`)
      .join(" ");

  const fmtInt = (n: number) =>
    new Intl.NumberFormat("es-PE", { maximumFractionDigits: 0 }).format(n);

  return (
    <div className="space-y-6">
      <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-[#49B8EE] uppercase tracking-wider">
            GOWL Scenario Simulator · Análisis de decisiones antes de invertir
          </div>
          <h1 className="text-xl font-semibold text-[#E6F2EC] mt-1">
            Simulador de transición hídrica, energética y circularidad
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetSim}
            className="px-3 py-1.5 bg-[#081710] hover:bg-[#12291D] border border-[#1D3B2C] rounded text-xs text-[#E6F2EC] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#72E6A2]" />
            Restablecer escenario
          </button>
          <button
            type="button"
            onClick={() =>
              onAskCopilot(
                `Analiza este escenario simulado: Reúso hídrico ${sim.reusePct}%, transición solar +${sim.solarTransitionPct}%, variación de producción ${sim.productionDeltaPct}%. Se evitan ${fmtInt(computed.avoidedWaterM3)} m³/año y se proyecta ${computed.projectedCarbonKt.toFixed(1)} ktCO₂e con payback de ${computed.paybackYears.toFixed(1)} años. ¿Qué riesgos y supuestos debo validar?`
              )
            }
            className="px-3 py-1.5 bg-[#12291D] hover:bg-[#193828] border border-[#9874D6]/50 rounded text-xs text-[#E6F2EC] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#9874D6]" />
            Evaluar trade-offs con Copilot
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Simulation Levers */}
        <aside className="lg:col-span-4 bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5 space-y-5">
          <div>
            <div className="text-xs font-mono text-[#7C9A8B] uppercase">
              Palancas de decisión operacional
            </div>
            <div className="text-xs text-[#9AB8A8] mt-1 tabular-nums">
              Consumo sustituible base: {fmtInt(baseWater)} m³/año
            </div>
          </div>

          {/* Lever 1: Water Reuse */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#E6F2EC] font-medium">
                Demanda cubierta mediante reúso PTAR
              </span>
              <span className="font-mono tabular-nums text-[#49B8EE] font-semibold">
                {sim.reusePct}%
              </span>
            </div>
            <input
              type="range"
              className="w-full gowl-slider"
              min={0}
              max={70}
              step={1}
              value={sim.reusePct}
              onChange={(e) => onChangeSim({ reusePct: Number(e.target.value) })}
            />
            <div className="flex justify-between text-[11px] font-mono text-[#7C9A8B]">
              <span>0%</span>
              <span>35%</span>
              <span>70%</span>
            </div>
          </div>

          {/* Lever 2: Solar / Renewable Transition */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#E6F2EC] font-medium">
                Sustitución diésel / red por solar FV
              </span>
              <span className="font-mono tabular-nums text-[#72E6A2] font-semibold">
                +{sim.solarTransitionPct} pp
              </span>
            </div>
            <input
              type="range"
              className="w-full gowl-slider"
              min={0}
              max={60}
              step={1}
              value={sim.solarTransitionPct}
              onChange={(e) =>
                onChangeSim({ solarTransitionPct: Number(e.target.value) })
              }
            />
            <div className="flex justify-between text-[11px] font-mono text-[#7C9A8B]">
              <span>0 pp</span>
              <span>+20 pp (Meta)</span>
              <span>+60 pp</span>
            </div>
          </div>

          {/* Lever 3: Circularity Gain */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#E6F2EC] font-medium">
                Incremento en valorización de residuos
              </span>
              <span className="font-mono tabular-nums text-[#72E6A2] font-semibold">
                +{sim.circularityGainPct} pp
              </span>
            </div>
            <input
              type="range"
              className="w-full gowl-slider"
              min={0}
              max={25}
              step={1}
              value={sim.circularityGainPct}
              onChange={(e) =>
                onChangeSim({ circularityGainPct: Number(e.target.value) })
              }
            />
          </div>

          {/* Lever 4: Production Scale */}
          <div className="space-y-1.5 pt-2 border-t border-[#1D3B2C]">
            <div className="flex justify-between text-xs">
              <span className="text-[#E6F2EC] font-medium">
                Variación de volumen productivo
              </span>
              <span className="font-mono tabular-nums text-[#E9BA5D] font-semibold">
                {sim.productionDeltaPct >= 0 ? `+${sim.productionDeltaPct}%` : `${sim.productionDeltaPct}%`}
              </span>
            </div>
            <input
              type="range"
              className="w-full gowl-slider"
              min={-30}
              max={50}
              step={5}
              value={sim.productionDeltaPct}
              onChange={(e) =>
                onChangeSim({ productionDeltaPct: Number(e.target.value) })
              }
            />
            <div className="flex justify-between text-[11px] font-mono text-[#7C9A8B]">
              <span>-30%</span>
              <span>0% base</span>
              <span>+30% / +50%</span>
            </div>
          </div>

          {/* Economic Inputs */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#1D3B2C]">
            <label className="space-y-1">
              <span className="text-[11px] font-mono text-[#7C9A8B] block">
                Costo agua (S/ / m³)
              </span>
              <input
                type="number"
                step={0.5}
                min={0}
                value={sim.waterCostPerM3}
                onChange={(e) =>
                  onChangeSim({ waterCostPerM3: Math.max(0, Number(e.target.value)) })
                }
                className="w-full bg-[#081710] border border-[#1D3B2C] rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#E6F2EC]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-mono text-[#7C9A8B] block">
                CAPEX proyecto (S/)
              </span>
              <input
                type="number"
                step={10000}
                min={0}
                value={sim.capexSoles}
                onChange={(e) =>
                  onChangeSim({ capexSoles: Math.max(0, Number(e.target.value)) })
                }
                className="w-full bg-[#081710] border border-[#1D3B2C] rounded px-2.5 py-1.5 text-xs font-mono tabular-nums text-[#E6F2EC]"
              />
            </label>
          </div>
        </aside>

        {/* Right: Projected Telemetry & Sensitivity Chart */}
        <div className="lg:col-span-8 space-y-4">
          {/* Exact Water Transition Prototype Readouts + Carbon/ROI */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
              <div className="text-xs text-[#8BA899]">Extracción evitada</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#49B8EE] mt-1">
                {fmtInt(computed.avoidedWaterM3)} m³
              </div>
              <div className="text-[11px] font-mono text-[#7C9A8B] mt-1">Por año</div>
            </div>

            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
              <div className="text-xs text-[#8BA899]">Ahorro bruto agua</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#72E6A2] mt-1">
                S/ {fmtInt(computed.waterSavingsSoles)}
              </div>
              <div className="text-[11px] font-mono text-[#7C9A8B] mt-1">Por año</div>
            </div>

            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
              <div className="text-xs text-[#8BA899]">Extracción proyectada</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#E6F2EC] mt-1">
                {fmtInt(computed.projectedWaterM3)} m³
              </div>
              <div className="text-[11px] font-mono text-[#7C9A8B] mt-1">
                Intensidad: {computed.projectedWaterIntensity.toFixed(2)} m³/u
              </div>
            </div>

            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
              <div className="text-xs text-[#8BA899]">Emisiones proyectadas</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#E9BA5D] mt-1">
                {computed.projectedCarbonKt.toFixed(1)} kt
              </div>
              <div className="text-[11px] font-mono text-[#7C9A8B] mt-1">
                Renovable: {computed.projectedRenPct.toFixed(1)}%
              </div>
            </div>

            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
              <div className="text-xs text-[#8BA899]">Circularidad proyectada</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#72E6A2] mt-1">
                {computed.projectedCircularityPct.toFixed(1)}%
              </div>
              <div className="text-[11px] font-mono text-[#7C9A8B] mt-1">
                Valorización de residuos
              </div>
            </div>

            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
              <div className="text-xs text-[#8BA899]">Retorno simple estimado</div>
              <div className="text-2xl font-mono font-bold tabular-nums text-[#E6F2EC] mt-1">
                {computed.paybackYears > 0 ? `${computed.paybackYears.toFixed(1)} años` : "—"}
              </div>
              <div className="text-[11px] font-mono text-[#7C9A8B] mt-1">
                Ahorro total: S/ {fmtInt(computed.totalAnnualSavingsSoles)}/año
              </div>
            </div>
          </div>

          {/* Sensitivity Trajectory Chart */}
          <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-[#E6F2EC]">
                  Trayectoria de emisiones y análisis de sensibilidad (2026–2031)
                </h2>
                <p className="text-xs text-[#8BA899]">
                  Comparación entre línea tendencial sin intervención y bandas Conservadora / Base / Optimista.
                </p>
              </div>
              {hoveredYear !== null && (
                <div className="text-xs font-mono tabular-nums text-[#72E6A2] bg-[#081710] border border-[#1D3B2C] px-2.5 py-1 rounded">
                  Año {trajectory[hoveredYear].year}: Base {trajectory[hoveredYear].base} kt · Tendencial {trajectory[hoveredYear].inaction} kt
                </div>
              )}
            </div>

            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto cursor-crosshair"
              role="img"
              aria-label="Trayectoria de escenarios de emisiones"
            >
              {/* Horizontal Grid */}
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const yVal = maxY * frac;
                const y = toY(yVal);
                return (
                  <g key={frac}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="rgba(114, 230, 162, 0.1)"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#7C9A8B] text-[10px] font-mono tabular-nums"
                    >
                      {yVal.toFixed(0)}
                    </text>
                  </g>
                );
              })}

              {/* Lines */}
              <path
                d={buildPath("inaction")}
                fill="none"
                stroke="#E9BA5D"
                strokeWidth="1.75"
                strokeDasharray="5 4"
              />
              <path
                d={buildPath("conservative")}
                fill="none"
                stroke="#9874D6"
                strokeWidth="1.5"
                strokeDasharray="2 3"
              />
              <path
                d={buildPath("base")}
                fill="none"
                stroke="#72E6A2"
                strokeWidth="2.5"
              />
              <path
                d={buildPath("optimistic")}
                fill="none"
                stroke="#49B8EE"
                strokeWidth="1.75"
              />

              {/* X labels & interactive hover columns */}
              {trajectory.map((pt, idx) => {
                const x = toX(idx);
                return (
                  <g
                    key={pt.year}
                    onMouseEnter={() => setHoveredYear(idx)}
                    onMouseLeave={() => setHoveredYear(null)}
                  >
                    <rect
                      x={x - 24}
                      y={padT}
                      width={48}
                      height={plotH}
                      fill="transparent"
                    />
                    {hoveredYear === idx && (
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={padT + plotH}
                        stroke="rgba(114, 230, 162, 0.35)"
                        strokeWidth="1"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={toY(pt.base)}
                      r={hoveredYear === idx ? 5 : 3}
                      fill="#081710"
                      stroke="#72E6A2"
                      strokeWidth="2"
                    />
                    <text
                      x={x}
                      y={chartH - 8}
                      textAnchor="middle"
                      className="fill-[#8BA899] text-[10px] font-mono tabular-nums"
                    >
                      {pt.year}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="mt-3 pt-3 border-t border-[#1D3B2C] flex flex-wrap items-center gap-4 text-xs text-[#9AB8A8]">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-0.5 bg-[#72E6A2]" />
                Escenario Base
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-0.5 bg-[#49B8EE]" />
                Optimista (+18% eficiencia)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-0.5 border-t border-dashed border-[#9874D6]" />
                Conservador (-28% captura)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-3 h-0.5 border-t border-dashed border-[#E9BA5D]" />
                Tendencial sin proyecto
              </span>
            </div>
          </div>

          <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3.5 text-xs text-[#8BA899]">
            Alcance del modelo simplificado: sustitución directa de agua fresca y energía sin pérdidas hidráulicas adicionales ni costos financieros de capital (WACC). Para ingeniería de detalle, incorporar curvas horarias y análisis Monte Carlo.
          </div>
        </div>
      </div>
    </div>
  );
};
