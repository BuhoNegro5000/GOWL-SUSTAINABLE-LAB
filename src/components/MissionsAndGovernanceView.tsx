import React, { useState } from "react";
import { Award, CheckCircle2, Lock, BookOpen } from "lucide-react";
import {
  INITIAL_MISSIONS,
  STANDARDS_CATALOG,
} from "../data/catalog";
import { EvidenceGrade } from "../types/gowl";

interface MissionsAndGovernanceViewProps {
  kpis: {
    carbonKt: number;
    renewablePct: number;
    waterIntensity: number;
    circularityPct: number;
  };
  primaryEvidencePct: number;
  dominantEnergyGrade: EvidenceGrade;
  dominantWaterGrade: EvidenceGrade;
  onNavigateToLabIndicator: (id: string) => void;
}

const ROADMAP_PHASES = [
  { phase: "Fase I", name: "Scientific Core", detail: "Registro de indicadores, motor matemático, validación dimensional y 40 indicadores validados." },
  { phase: "Fase II", name: "Open Lab", detail: "Frontend científico gaming, calculadoras interactivas, biblioteca pública y trazabilidad." },
  { phase: "Fase III", name: "Industry Packs", detail: "Paquetes para minería, agricultura, manufactura, saneamiento, data centers y servicios." },
  { phase: "Fase IV", name: "Sustainability Management", detail: "Organizaciones, instalaciones, evidencias A–E, series históricas, metas y reportes." },
  { phase: "Fase V", name: "Simulation Engine", detail: "Escenarios, análisis económico, sensibilidad, Monte Carlo y optimización multicriterio." },
  { phase: "Fase VI", name: "Planet Intelligence", detail: "Información geoespacial, riesgos territoriales WRI/NASA/ANA y gemelos digitales." },
  { phase: "Fase VII", name: "Scientific Copilot", detail: "Asistente especializado con separación estricta motor determinista vs. interpretación IA." },
  { phase: "Fase VIII", name: "Internacionalización", detail: "Expansión latinoamericana, paquetes regulatorios, API pública y catálogo de 240 indicadores." },
];

const PLANS = [
  { name: "GOWL Open Lab", price: "Gratuito", audience: "Calculadoras básicas, biblioteca de indicadores, fórmulas públicas y aprendizaje." },
  { name: "GOWL Professional", price: "S/ 79–149 / mes", audience: "Consultores, ingenieros y profesionales. Proyectos, simulaciones e informes técnicos." },
  { name: "GOWL Business", price: "S/ 299–799 / mes", audience: "Empresas, múltiples instalaciones, colaboradores, metas y gestión de evidencias." },
  { name: "GOWL Enterprise", price: "Cotización personalizada", audience: "Integraciones industriales, API, desarrollos especializados y evaluación técnica." },
];

export const MissionsAndGovernanceView: React.FC<MissionsAndGovernanceViewProps> = ({
  kpis,
  primaryEvidencePct,
  dominantEnergyGrade,
  dominantWaterGrade,
  onNavigateToLabIndicator,
}) => {
  const [sectionTab, setSectionTab] = useState<"missions" | "standards" | "roadmap">("missions");

  const getMissionLiveState = (id: string) => {
    if (id === "mission-energy") {
      const val = kpis.renewablePct;
      const gradeOk = dominantEnergyGrade === "A" || dominantEnergyGrade === "B";
      const completed = val >= 50 && gradeOk;
      const pct = Math.min(100, Math.round((val / 50) * 100));
      return { current: val, pct, gradeOk, completed };
    }
    if (id === "mission-water") {
      const val = kpis.waterIntensity;
      const gradeOk = dominantWaterGrade === "A" || dominantWaterGrade === "B";
      const completed = val <= 0.9 && gradeOk;
      const pct = Math.min(100, Math.max(10, Math.round((0.9 / Math.max(0.1, val)) * 100)));
      return { current: val, pct, gradeOk, completed };
    }
    if (id === "mission-circularity") {
      const val = kpis.circularityPct;
      const gradeOk = primaryEvidencePct >= 50;
      const completed = val >= 85 && gradeOk;
      const pct = Math.min(100, Math.round((val / 85) * 100));
      return { current: val, pct, gradeOk, completed };
    }
    const val = primaryEvidencePct;
    const completed = val >= 95;
    const pct = Math.min(100, Math.round((val / 95) * 100));
    return { current: val, pct, gradeOk: val >= 75, completed };
  };

  const earnedXp = INITIAL_MISSIONS.reduce((acc, m) => {
    const st = getMissionLiveState(m.id);
    return acc + (st.completed ? m.xpReward : 0);
  }, 0);

  return (
    <div className="space-y-6">
      <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-[#72E6A2] uppercase tracking-wider">
            Árbol de progresión GOWL · Gamificación responsable basada en evidencias
          </div>
          <h1 className="text-xl font-semibold text-[#E6F2EC] mt-1">
            Misiones verificables, marcos metodológicos y arquitectura
          </h1>
        </div>

        <div className="inline-flex bg-[#081710] border border-[#1D3B2C] p-1 rounded">
          {(
            [
              { id: "missions", label: "Árbol de misiones" },
              { id: "standards", label: "Marcos (13)" },
              { id: "roadmap", label: "Modelo y roadmap" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSectionTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                sectionTab === t.id
                  ? "bg-[#72E6A2] text-[#081710]"
                  : "text-[#9AB8A8] hover:text-[#E6F2EC]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      {sectionTab === "missions" && (
        <div className="space-y-4">
          <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Award className="w-5 h-5 text-[#E9BA5D]" />
              <div>
                <div className="text-sm font-semibold text-[#E6F2EC]">
                  Progresión científica verificada: {earnedXp} pts de evidencia
                </div>
                <div className="text-xs text-[#8BA899]">
                  Nunca se otorgan puntos por completar formularios vacíos: cada misión exige cálculo determinista + calidad de evidencia Nivel A o B.
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {INITIAL_MISSIONS.map((mission) => {
              const st = getMissionLiveState(mission.id);
              return (
                <div
                  key={mission.id}
                  className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-[#72E6A2]">{mission.code}</span>
                      <span
                        className={
                          st.completed ? "text-[#72E6A2]" : "text-[#E9BA5D]"
                        }
                      >
                        {st.completed ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verificada (+{mission.xpReward} pts)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5" />
                            En progreso ({mission.xpReward} pts)
                          </span>
                        )}
                      </span>
                    </div>

                    <h2 className="text-base font-semibold text-[#E6F2EC] mt-2">
                      {mission.title}
                    </h2>
                    <p className="text-xs text-[#9AB8A8] mt-1">
                      {mission.description}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#8BA899]">{mission.metricLabel}</span>
                      <span className="text-[#E6F2EC]">
                        {st.current.toFixed(1)} / {mission.targetValue} {mission.unit}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#081710] border border-[#1D3B2C] rounded overflow-hidden">
                      <div
                        className={`h-full transition-transform ${
                          st.completed ? "bg-[#72E6A2]" : "bg-[#49B8EE]"
                        }`}
                        style={{ width: `${st.pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#7C9A8B]">
                      <span>{mission.verifiedCondition}</span>
                      <button
                        type="button"
                        onClick={() => onNavigateToLabIndicator(mission.linkedIndicatorId)}
                        className="text-[#72E6A2] hover:underline font-mono whitespace-nowrap ml-2"
                      >
                        Abrir {mission.linkedIndicatorId}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sectionTab === "standards" && (
        <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#E6F2EC]">
                Marcos metodológicos integrados por módulos versionados
              </h2>
              <p className="text-xs text-[#8BA899] mt-1">
                La incorporación de estos marcos organiza la trazabilidad y distingue materialidad de impacto, financiera y doble materialidad; no implica certificación automática.
              </p>
            </div>
            <BookOpen className="w-4 h-4 text-[#9874D6] shrink-0" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {STANDARDS_CATALOG.map((std) => (
              <div
                key={std.id}
                className="bg-[#081710] border border-[#1D3B2C] rounded p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#72E6A2] font-semibold">{std.name}</span>
                  <span className="text-[#7C9A8B]">{std.version}</span>
                </div>
                <div className="text-xs text-[#E6F2EC]">{std.scope}</div>
                <div className="text-[11px] font-mono text-[#9874D6]">
                  {std.materialityType}
                </div>
                <div className="text-[11px] text-[#7C9A8B] pt-1 border-t border-[#1D3B2C]">
                  {std.disclaimer}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {sectionTab === "roadmap" && (
        <div className="space-y-6">
          <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5">
            <h2 className="text-base font-semibold text-[#E6F2EC]">
              Modelo híbrido propuesto — Mercado peruano e internacional
            </h2>
            <p className="text-xs text-[#8BA899] mt-1">
              Precios preliminares propuestos pendientes de validación comercial, más evaluación técnica independiente de tecnologías ambientales.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
              {PLANS.map((p) => (
                <div
                  key={p.name}
                  className="bg-[#081710] border border-[#1D3B2C] rounded p-4 space-y-2"
                >
                  <div className="text-sm font-semibold text-[#E6F2EC]">{p.name}</div>
                  <div className="text-lg font-mono font-bold text-[#72E6A2]">
                    {p.price}
                  </div>
                  <p className="text-xs text-[#9AB8A8] leading-relaxed">{p.audience}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5">
            <h2 className="text-base font-semibold text-[#E6F2EC]">
              Hoja de ruta de desarrollo (8 Fases)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
              {ROADMAP_PHASES.map((rp) => (
                <div
                  key={rp.phase}
                  className="bg-[#081710] border border-[#1D3B2C] rounded p-3.5 space-y-1.5"
                >
                  <div className="text-xs font-mono text-[#49B8EE]">{rp.phase}</div>
                  <div className="text-sm font-semibold text-[#E6F2EC]">{rp.name}</div>
                  <p className="text-xs text-[#8BA899] leading-relaxed">{rp.detail}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
