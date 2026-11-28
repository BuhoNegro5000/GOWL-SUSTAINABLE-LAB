import React from "react";
import { ArrowUpRight, ShieldAlert, CheckCircle2, SlidersHorizontal } from "lucide-react";
import {
  EVALUATION_LEVELS,
  SECTORS_CATALOG,
  STANDARDS_CATALOG,
} from "../data/catalog";
import {
  EvaluationLevelId,
  MaterialityMode,
  SectorProfile,
} from "../types/gowl";
import { RadarProfileChart } from "./RadarProfileChart";

interface MissionControlViewProps {
  level: EvaluationLevelId;
  onChangeLevel: (lvl: EvaluationLevelId) => void;
  sector: SectorProfile;
  onChangeSector: (sectorId: string) => void;
  materiality: MaterialityMode;
  onChangeMateriality: (mode: MaterialityMode) => void;
  kpis: {
    carbonKt: number;
    renewablePct: number;
    waterIntensity: number;
    circularityPct: number;
  };
  evidenceSummary: {
    gradeACount: number;
    gradeBCount: number;
    gradeCCount: number;
    gradeDECount: number;
    totalVariables: number;
    integrityWarnings: string[];
  };
  onNavigate: (tab: "lab" | "simulator" | "twin" | "missions") => void;
}

export const MissionControlView: React.FC<MissionControlViewProps> = ({
  level,
  onChangeLevel,
  sector,
  onChangeSector,
  materiality,
  onChangeMateriality,
  kpis,
  evidenceSummary,
  onNavigate,
}) => {
  const activeLevelObj = EVALUATION_LEVELS.find((l) => l.id === level) ?? EVALUATION_LEVELS[1];

  const primaryEvidenceRatio =
    evidenceSummary.totalVariables > 0
      ? Math.round(
          ((evidenceSummary.gradeACount + evidenceSummary.gradeBCount) /
            evidenceSummary.totalVariables) *
            100
        )
      : 0;

  const radarAxes = [
    {
      label: "Clima",
      actual: Math.max(20, Math.min(95, 100 - kpis.carbonKt * 1.6)),
      benchmark: 72,
      detail: `${kpis.carbonKt.toFixed(1)} ktCO₂e`,
    },
    {
      label: "Energía",
      actual: Math.max(15, Math.min(98, kpis.renewablePct * 1.4)),
      benchmark: 70,
      detail: `${kpis.renewablePct.toFixed(1)}% ren.`,
    },
    {
      label: "Agua",
      actual: Math.max(20, Math.min(95, 92 - kpis.waterIntensity * 18)),
      benchmark: 74,
      detail: `${kpis.waterIntensity.toFixed(2)} m³/u`,
    },
    {
      label: "Circularidad",
      actual: Math.max(15, Math.min(98, kpis.circularityPct)),
      benchmark: 80,
      detail: `${kpis.circularityPct.toFixed(1)}% val.`,
    },
    {
      label: "Social",
      actual: 76,
      benchmark: 78,
      detail: "LTIFR 2.61",
    },
    {
      label: "Gobernanza",
      actual: 68,
      benchmark: 75,
      detail: "42.9% indep.",
    },
  ];

  const materialityLabel =
    materiality === "impact"
      ? "Materialidad de impacto (GRI)"
      : materiality === "financial"
      ? "Materialidad financiera (ISSB / IFRS S1-S2)"
      : "Doble materialidad (ESRS)";

  const missionProgressPct = Math.min(100, Math.round((kpis.renewablePct / 50) * 100));

  return (
    <div className="space-y-6">
      {/* Calibration & Context Bar */}
      <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#7C9A8B] uppercase tracking-wider">
              {sector.name} · {activeLevelObj.code} {activeLevelObj.name}
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#E6F2EC] mt-1 tracking-tight">
              Centro de control operativo de sostenibilidad
            </h1>
            <p className="text-xs text-[#9AB8A8] mt-1">
              Límite activo: {activeLevelObj.boundaryRule}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Sector Selector */}
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-mono text-[#7C9A8B] uppercase">
                Paquete sectorial
              </span>
              <select
                value={sector.id}
                onChange={(e) => onChangeSector(e.target.value)}
                className="bg-[#081710] border border-[#1D3B2C] text-xs text-[#E6F2EC] rounded px-3 py-2 focus:outline-none focus:border-[#72E6A2]"
              >
                {SECTORS_CATALOG.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            {/* Materiality Segmented Control */}
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-mono text-[#7C9A8B] uppercase">
                Enfoque de materialidad
              </span>
              <div className="inline-flex bg-[#081710] border border-[#1D3B2C] rounded p-0.5">
                {(
                  [
                    { id: "impact", label: "Impacto GRI" },
                    { id: "financial", label: "Financiera ISSB" },
                    { id: "double", label: "Doble ESRS" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeMateriality(m.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                      materiality === m.id
                        ? "bg-[#72E6A2] text-[#081710]"
                        : "text-[#9AB8A8] hover:text-[#E6F2EC]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 4 Evaluation Levels Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4 pt-4 border-t border-[#1D3B2C]">
          {EVALUATION_LEVELS.map((lvl) => {
            const active = lvl.id === level;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => onChangeLevel(lvl.id)}
                className={`text-left p-3 rounded border transition-colors ${
                  active
                    ? "bg-[#12291D] border-[#72E6A2]"
                    : "bg-[#081710] border-[#1D3B2C] hover:border-[#34634A]"
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className={active ? "text-[#72E6A2]" : "text-[#7C9A8B]"}>
                    Nivel {lvl.code}
                  </span>
                  <span className="text-[#7C9A8B]">
                    {active ? "● Activo" : "Seleccionar"}
                  </span>
                </div>
                <div className="text-sm font-semibold text-[#E6F2EC] mt-1">
                  {lvl.name}
                </div>
                <div className="text-xs text-[#8BA899] mt-0.5 line-clamp-2">
                  {lvl.scope}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4 Primary Telemetry Readout Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
          <div className="flex items-center justify-between text-xs text-[#8BA899]">
            <span>Huella de carbono</span>
            <span className="font-mono text-[#E9BA5D]">▲ Alcance 1–3</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-mono font-bold tabular-nums text-[#E6F2EC]">
              {kpis.carbonKt.toFixed(1)}
            </span>
            <span className="text-xs font-mono uppercase text-[#8BA899]">
              kt CO₂e
            </span>
          </div>
          <div className="mt-2 text-xs text-[#7C9A8B]">
            Emisiones brutas consolidadas · Sin compensaciones restadas
          </div>
        </div>

        <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
          <div className="flex items-center justify-between text-xs text-[#8BA899]">
            <span>Energía renovable</span>
            <span className="font-mono text-[#E9BA5D]">
              {kpis.renewablePct >= 50 ? "● Meta lograda" : "▲ Meta 50.0%"}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-mono font-bold tabular-nums text-[#72E6A2]">
              {kpis.renewablePct.toFixed(1)}
            </span>
            <span className="text-xs font-mono uppercase text-[#8BA899]">%</span>
          </div>
          <div className="mt-2 text-xs text-[#7C9A8B]">
            Participación energética trazable · ISO 50001
          </div>
        </div>

        <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
          <div className="flex items-center justify-between text-xs text-[#8BA899]">
            <span>Intensidad hídrica</span>
            <span className="font-mono text-[#49B8EE]">
              {kpis.waterIntensity <= 1.05 ? "● Nominal" : "▲ Sobre ref."}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-mono font-bold tabular-nums text-[#49B8EE]">
              {kpis.waterIntensity.toFixed(2)}
            </span>
            <span className="text-xs font-mono text-[#8BA899]">
              m³ / {sector.denominatorUnit.split("/")[0]}
            </span>
          </div>
          <div className="mt-2 text-xs text-[#7C9A8B]">
            Extracción / {sector.denominatorName.toLowerCase()}
          </div>
        </div>

        <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
          <div className="flex items-center justify-between text-xs text-[#8BA899]">
            <span>Circularidad de residuos</span>
            <span className="font-mono text-[#72E6A2]">● Valorización</span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-mono font-bold tabular-nums text-[#E6F2EC]">
              {kpis.circularityPct.toFixed(1)}
            </span>
            <span className="text-xs font-mono uppercase text-[#8BA899]">%</span>
          </div>
          <div className="mt-2 text-xs text-[#7C9A8B]">
            Tasa de desviación de relleno · GRI 306-4
          </div>
        </div>
      </section>

      {/* Main Split: Radar Profile + Anti-Greenwashing 3-Dimension Matrix */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Multidimensional Spider Chart */}
        <div className="lg:col-span-5 bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#E6F2EC]">
                Perfil multidimensional
              </h2>
              <span className="text-xs font-mono text-[#E9BA5D]">
                Datos ilustrativos
              </span>
            </div>
            <p className="text-xs text-[#8BA899] mt-1">
              La evaluación real requiere criterios de normalización documentados y separación por dimensión.
            </p>
          </div>

          <div className="my-4">
            <RadarProfileChart axes={radarAxes} />
          </div>

          <div className="pt-3 border-t border-[#1D3B2C] flex items-center justify-between text-xs text-[#8BA899]">
            <span>{materialityLabel}</span>
            <button
              type="button"
              onClick={() => onNavigate("lab")}
              className="text-[#72E6A2] hover:underline inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0"
            >
              Abrir fichas científicas
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: 3 Dimensions Anti-Greenwashing + Integrity Checks */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5">
            <h2 className="text-base font-semibold text-[#E6F2EC]">
              Separación científica anti-greenwashing
            </h2>
            <p className="text-xs text-[#8BA899] mt-1">
              GOWL nunca colapsa impactos heterogéneos en un único puntaje comercial verde. Se evalúan tres dimensiones independientes:
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
              <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3.5">
                <div className="text-xs font-mono text-[#72E6A2]">01 · Desempeño</div>
                <div className="text-sm font-semibold text-[#E6F2EC] mt-1">
                  Impacto físico real
                </div>
                <p className="text-xs text-[#8BA899] mt-1.5">
                  Intensidad hídrica {kpis.waterIntensity.toFixed(2)} m³/u y {kpis.carbonKt.toFixed(1)} ktCO₂e bajo límites del {activeLevelObj.name.toLowerCase()}.
                </p>
              </div>

              <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3.5">
                <div className="text-xs font-mono text-[#49B8EE]">
                  02 · Calidad de datos
                </div>
                <div className="text-sm font-semibold text-[#E6F2EC] mt-1 tabular-nums">
                  {primaryEvidenceRatio}% Evidencia A–B
                </div>
                <p className="text-xs text-[#8BA899] mt-1.5 tabular-nums">
                  A: {evidenceSummary.gradeACount} · B: {evidenceSummary.gradeBCount} · C: {evidenceSummary.gradeCCount} · D/E: {evidenceSummary.gradeDECount} variables.
                </p>
              </div>

              <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3.5">
                <div className="text-xs font-mono text-[#9874D6]">
                  03 · Cumplimiento
                </div>
                <div className="text-sm font-semibold text-[#E6F2EC] mt-1">
                  {STANDARDS_CATALOG.length} marcos enlazados
                </div>
                <p className="text-xs text-[#8BA899] mt-1.5">
                  Trazabilidad documental GRI, GHG, ISO y IFRS. No constituye certificación automática.
                </p>
              </div>
            </div>
          </div>

          {/* Integrity & Active Mission */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#E6F2EC]">
                    Controles de integridad científica
                  </span>
                  <ShieldAlert className="w-4 h-4 text-[#E9BA5D]" />
                </div>
                <ul className="mt-3 space-y-2 text-xs text-[#A7C4B5]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#72E6A2] shrink-0 mt-0.5" />
                    <span>Dato desconocido nunca se registra como cero.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#72E6A2] shrink-0 mt-0.5" />
                    <span>
                      Validación dimensional de unidades y denominadores ({sector.denominatorUnit}).
                    </span>
                  </li>
                  {evidenceSummary.integrityWarnings.map((w) => (
                    <li key={w} className="flex items-start gap-2 text-[#E9BA5D]">
                      <span className="font-mono shrink-0">▲</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("lab")}
                className="mt-4 w-full py-2 px-3 bg-[#12291D] hover:bg-[#193828] border border-[#1D3B2C] rounded text-xs font-medium text-[#E6F2EC] transition-colors flex items-center justify-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#72E6A2]" />
                Auditar variables en Laboratorio
              </button>
            </div>

            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4 flex flex-col justify-between">
              <div>
                <div className="text-xs font-mono text-[#72E6A2]">
                  Misión prioritaria · Evidencia verificable
                </div>
                <h3 className="text-sm font-semibold text-[#E6F2EC] mt-1">
                  Misión: transición energética
                </h3>
                <p className="text-xs text-[#8BA899] mt-1">
                  Incrementar el uso de energía renovable del 30% al 50%.
                </p>

                <div className="mt-4">
                  <div className="flex justify-between text-xs font-mono tabular-nums mb-1.5">
                    <span className="text-[#E6F2EC]">
                      {kpis.renewablePct.toFixed(1)} de 50.0 puntos porcentuales
                    </span>
                    <span className="text-[#72E6A2]">{missionProgressPct}%</span>
                  </div>
                  <div className="w-full h-2 bg-[#081710] rounded overflow-hidden border border-[#1D3B2C]">
                    <div
                      className="h-full bg-[#72E6A2] transition-transform duration-300"
                      style={{ width: `${missionProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate("simulator")}
                  className="flex-1 py-2 px-3 bg-[#72E6A2] hover:bg-[#5CD690] text-[#081710] rounded text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Simular transición
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("missions")}
                  className="py-2 px-3 bg-[#081710] hover:bg-[#12291D] border border-[#1D3B2C] text-xs text-[#E6F2EC] rounded transition-colors whitespace-nowrap"
                >
                  Ver árbol
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
