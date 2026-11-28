import React, { useMemo, useState } from "react";
import {
  RotateCcw,
  Download,
  Search,
  AlertTriangle,
  Sparkles,
  FileText,
} from "lucide-react";
import {
  INDICATORS_CATALOG,
  THEMATIC_DOMAINS,
} from "../data/catalog";
import {
  EVIDENCE_GRADE_INFO,
  buildExportBundle,
  evaluateIndicator,
  generateExportCsv,
  generateTechnicalHtmlReport,
} from "../engine/scientificEngine";
import {
  DomainId,
  EvidenceGrade,
  IndicatorDefinition,
  IndicatorInputsMap,
  VariableRuntimeValue,
} from "../types/gowl";

interface ScientificLabViewProps {
  selectedIndicatorId: string;
  onSelectIndicator: (id: string) => void;
  inputsMap: IndicatorInputsMap;
  onUpdateVariable: (
    indicatorId: string,
    varId: string,
    patch: Partial<VariableRuntimeValue>
  ) => void;
  onResetIndicator: (indicatorId: string) => void;
  contextMeta: { level: string; sector: string; materiality: string };
  onAskCopilot: (prompt: string) => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ScientificLabView: React.FC<ScientificLabViewProps> = ({
  selectedIndicatorId,
  onSelectIndicator,
  inputsMap,
  onUpdateVariable,
  onResetIndicator,
  contextMeta,
  onAskCopilot,
}) => {
  const [domainFilter, setDomainFilter] = useState<DomainId | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeQuickTab, setActiveQuickTab] = useState<"water" | "energy" | "waste" | "climate" | "all">("all");

  const filteredIndicators = useMemo(() => {
    return INDICATORS_CATALOG.filter((ind) => {
      const effectiveDomain =
        activeQuickTab !== "all" ? activeQuickTab : domainFilter;
      if (effectiveDomain !== "all" && ind.domain !== effectiveDomain) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          ind.name.toLowerCase().includes(q) ||
          ind.id.toLowerCase().includes(q) ||
          ind.standardRef.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [domainFilter, activeQuickTab, searchQuery]);

  const indicator: IndicatorDefinition = useMemo(
    () =>
      INDICATORS_CATALOG.find((i) => i.id === selectedIndicatorId) ??
      INDICATORS_CATALOG[0],
    [selectedIndicatorId]
  );

  const runtimeInputs = useMemo(() => {
    const map: Record<string, VariableRuntimeValue> = {};
    for (const v of indicator.variables) {
      map[v.id] = inputsMap[indicator.id]?.[v.id] ?? {
        value: v.defaultValue,
        grade: v.defaultGrade,
        source: v.defaultSource,
      };
    }
    return map;
  }, [indicator, inputsMap]);

  const trace = useMemo(
    () => evaluateIndicator(indicator, runtimeInputs),
    [indicator, runtimeInputs]
  );

  const domainMeta = THEMATIC_DOMAINS.find((d) => d.id === indicator.domain);

  const handleQuickPreset = (tab: "water" | "energy" | "waste" | "climate" | "all") => {
    setActiveQuickTab(tab);
    setDomainFilter(tab === "all" ? "all" : tab);
    if (tab === "water") onSelectIndicator("GOWL-WAT-001");
    if (tab === "energy") onSelectIndicator("GOWL-ENG-001");
    if (tab === "waste") onSelectIndicator("GOWL-WST-001");
    if (tab === "climate") onSelectIndicator("GOWL-CLM-003");
  };

  return (
    <div className="space-y-6">
      {/* Top Quick-Lab Ribbon (matches Agua / Energía / Residuos + 240-indicator distribution) */}
      <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#72E6A2] uppercase tracking-wider">
              Motor de cálculo sin caja negra · Biblioteca científica (240 indicadores propuestos)
            </div>
            <h1 className="text-xl font-semibold text-[#E6F2EC] mt-1">
              Laboratorio interactivo de ecuaciones y trazabilidad
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-[#081710] border border-[#1D3B2C] p-1 rounded">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "water", label: "Agua" },
                { id: "energy", label: "Energía" },
                { id: "waste", label: "Residuos" },
                { id: "climate", label: "Clima" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleQuickPreset(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                  activeQuickTab === t.id
                    ? "bg-[#72E6A2] text-[#081710]"
                    : "text-[#9AB8A8] hover:text-[#E6F2EC]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* 10 Thematic Domains Distribution Bar (240 indicators) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2 mt-4 pt-4 border-t border-[#1D3B2C]">
          {THEMATIC_DOMAINS.map((dom) => {
            const isSelected = domainFilter === dom.id;
            const liveCount = INDICATORS_CATALOG.filter((i) => i.domain === dom.id).length;
            return (
              <button
                key={dom.id}
                type="button"
                onClick={() => {
                  setActiveQuickTab("all");
                  setDomainFilter(isSelected ? "all" : dom.id);
                }}
                className={`text-left p-2 rounded border transition-colors ${
                  isSelected
                    ? "bg-[#12291D] border-[#72E6A2]"
                    : "bg-[#081710] border-[#1D3B2C] hover:border-[#34634A]"
                }`}
              >
                <div className="text-[11px] font-medium text-[#E6F2EC] truncate">
                  {dom.shortName}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-[#7C9A8B] mt-0.5">
                  {liveCount} / {dom.proposedCatalogCount}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split Workspace: Left Selector Column + Right Black-Box-Free Calculation Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control Column */}
        <aside className="lg:col-span-4 bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#7C9A8B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar indicador, código o norma..."
              className="w-full bg-[#081710] border border-[#1D3B2C] rounded pl-8 pr-3 py-2 text-xs text-[#E6F2EC] placeholder:text-[#658274] focus:outline-none focus:border-[#72E6A2]"
            />
          </div>

          <div className="text-[11px] font-mono text-[#7C9A8B] flex items-center justify-between">
            <span>{filteredIndicators.length} fichas activas ejecutables</span>
            {domainFilter !== "all" && (
              <button
                type="button"
                onClick={() => {
                  setDomainFilter("all");
                  setActiveQuickTab("all");
                }}
                className="text-[#72E6A2] hover:underline"
              >
                Ver todos
              </button>
            )}
          </div>

          <div className="space-y-1.5 max-h-[620px] overflow-y-auto pr-1">
            {filteredIndicators.map((item) => {
              const active = item.id === indicator.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectIndicator(item.id)}
                  className={`w-full text-left p-3 rounded border transition-colors ${
                    active
                      ? "bg-[#12291D] border-[#72E6A2]"
                      : "bg-[#081710] border-[#1D3B2C] hover:border-[#34634A]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className={active ? "text-[#72E6A2]" : "text-[#7C9A8B]"}>
                      {item.id}
                    </span>
                    <span className="text-[#8BA899]">{item.outputUnit}</span>
                  </div>
                  <div className="text-xs font-semibold text-[#E6F2EC] mt-1">
                    {item.name}
                  </div>
                  <div className="text-[11px] text-[#7C9A8B] mt-0.5 truncate">
                    {item.standardRef}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Calculation & Methodological Sheet */}
        <div className="lg:col-span-8 space-y-4">
          {/* Header & Export Actions */}
          <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#7C9A8B]">
                  {indicator.id} · v{indicator.version} · {domainMeta?.name}
                </div>
                <h2 className="text-xl font-semibold text-[#E6F2EC] mt-1">
                  {indicator.name}
                </h2>
                <p className="text-xs text-[#9AB8A8] mt-1.5 leading-relaxed">
                  {indicator.definition}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onResetIndicator(indicator.id)}
                  className="px-3 py-1.5 bg-[#081710] hover:bg-[#12291D] border border-[#1D3B2C] rounded text-xs text-[#E6F2EC] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#72E6A2]" />
                  Restablecer ejemplo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskCopilot(
                      `Explica la fórmula ${indicator.formulaDisplay} del indicador ${indicator.id} (${indicator.name}), evalúa si el nivel de evidencia actual (${trace.dominantGrade}, incertidumbre ±${trace.uncertaintyPct}%) es suficiente para reporte y recomienda acciones verificables.`
                    )
                  }
                  className="px-3 py-1.5 bg-[#12291D] hover:bg-[#193828] border border-[#9874D6]/50 rounded text-xs text-[#E6F2EC] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#9874D6]" />
                  Interpretar con Copilot
                </button>
              </div>
            </div>

            {/* Editable Input Variables with Evidence Grade A-E */}
            <div className="mt-5 pt-5 border-t border-[#1D3B2C] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#A7C4B5]">
                  Variables de entrada y calificación de evidencia (A–E)
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    const firstVar = indicator.variables[0];
                    const isNull = runtimeInputs[firstVar.id]?.value === null;
                    onUpdateVariable(indicator.id, firstVar.id, {
                      value: isNull ? firstVar.defaultValue : null,
                    });
                  }}
                  className="text-[11px] font-mono text-[#E9BA5D] hover:underline"
                >
                  {runtimeInputs[indicator.variables[0].id]?.value === null
                    ? "Restaurar variable faltante"
                    : "Probar política de dato faltante"}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {indicator.variables.map((v) => {
                  const rt = runtimeInputs[v.id];
                  const val = rt?.value ?? null;
                  const maxSlider = Math.max(v.defaultValue * 2.5, 100);
                  return (
                    <div
                      key={v.id}
                      className="bg-[#081710] border border-[#1D3B2C] rounded p-3.5 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-medium text-[#E6F2EC]">
                            {v.label}
                          </div>
                          <div className="text-[11px] font-mono text-[#7C9A8B]">
                            Símbolo: {v.symbol} · Unidad: {v.unit}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-[#49B8EE]">
                          Grado {rt.grade}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={val === null ? "" : val}
                          step={v.step ?? "any"}
                          min={v.min}
                          placeholder="Dato faltante"
                          onChange={(e) => {
                            const raw = e.target.value;
                            onUpdateVariable(indicator.id, v.id, {
                              value: raw === "" ? null : Number(raw),
                            });
                          }}
                          className="w-full bg-[#0D2016] border border-[#1D3B2C] rounded px-2.5 py-1.5 text-sm font-mono tabular-nums text-[#E6F2EC] focus:outline-none focus:border-[#72E6A2]"
                        />
                        <span className="text-xs font-mono text-[#8BA899] whitespace-nowrap">
                          {v.unit}
                        </span>
                      </div>

                      {val !== null && (
                        <input
                          type="range"
                          className="w-full gowl-slider"
                          min={v.exclusiveMin !== undefined ? v.exclusiveMin + (v.step ?? 1) : v.min ?? 0}
                          max={maxSlider}
                          step={v.step ?? 1}
                          value={Math.min(maxSlider, val)}
                          onChange={(e) =>
                            onUpdateVariable(indicator.id, v.id, {
                              value: Number(e.target.value),
                            })
                          }
                        />
                      )}

                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <select
                          value={rt.grade}
                          onChange={(e) =>
                            onUpdateVariable(indicator.id, v.id, {
                              grade: e.target.value as EvidenceGrade,
                            })
                          }
                          className="bg-[#0D2016] border border-[#1D3B2C] rounded px-2 py-1 text-[11px] text-[#E6F2EC] focus:outline-none focus:border-[#72E6A2]"
                        >
                          {(["A", "B", "C", "D", "E"] as const).map((g) => (
                            <option key={g} value={g}>
                              Grado {g} (±{EVIDENCE_GRADE_INFO[g].uncertaintyPct}%)
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={rt.source}
                          onChange={(e) =>
                            onUpdateVariable(indicator.id, v.id, {
                              source: e.target.value,
                            })
                          }
                          aria-label={`Fuente de ${v.label}`}
                          className="bg-[#0D2016] border border-[#1D3B2C] rounded px-2 py-1 text-[11px] text-[#9AB8A8] focus:outline-none focus:border-[#72E6A2]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step-by-Step Mathematical Trace (01 / 02 / 03 / 04) */}
          <div className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono text-[#7C9A8B]">
                ID de cálculo: <span className="text-[#E6F2EC]">{trace.calculationId}</span>
              </div>
              <div
                className={`text-xs font-mono ${
                  trace.statusLabel === "Nominal"
                    ? "text-[#72E6A2]"
                    : trace.statusLabel === "Atención"
                    ? "text-[#E9BA5D]"
                    : "text-[#F87171]"
                }`}
              >
                {trace.statusGlyph} Estado: {trace.statusLabel}
              </div>
            </div>

            {!trace.valid ? (
              <div className="bg-[#1C1612] border border-[#E9BA5D]/50 rounded p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-[#E9BA5D] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-[#E9BA5D]">
                    Integridad matemática protegida — Cálculo detenido
                  </div>
                  <p className="text-xs text-[#E6F2EC] mt-1">{trace.errorMessage}</p>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {trace.steps.map((st) => (
                <div
                  key={st.stepNumber}
                  className="bg-[#081710] border border-[#1D3B2C] rounded p-3.5"
                >
                  <div className="text-[11px] font-mono text-[#7C9A8B] uppercase">
                    {st.stepNumber} / {st.title}
                  </div>
                  <div className="text-sm font-mono font-semibold text-[#72E6A2] mt-2 break-words tabular-nums">
                    {st.expression}
                  </div>
                  {st.detail && (
                    <div className="text-[11px] text-[#8BA899] mt-2 leading-relaxed">
                      {st.detail}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* 04 / Procedencia e interpretación técnica */}
            <div className="bg-[#081710] border border-[#1D3B2C] rounded p-4 space-y-3">
              <div className="text-[11px] font-mono text-[#7C9A8B] uppercase">
                04 / Procedencia de datos, incertidumbre y ficha metodológica
              </div>
              <p className="text-xs text-[#E6F2EC] leading-relaxed">
                {trace.interpretation}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#1D3B2C] text-xs">
                <div>
                  <span className="font-mono text-[#7C9A8B] block">
                    Restricciones de aplicación
                  </span>
                  <span className="text-[#A7C4B5]">{indicator.restrictions}</span>
                </div>
                <div>
                  <span className="font-mono text-[#7C9A8B] block">
                    Limitaciones y recomendación
                  </span>
                  <span className="text-[#A7C4B5]">
                    {indicator.limitations} {indicator.recommendation}
                  </span>
                </div>
              </div>

              {/* Export Bar */}
              <div className="pt-3 border-t border-[#1D3B2C] flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-[#7C9A8B]">
                  Datos ilustrativos editables. Exporte el expediente completo con variables y versión metodológica.
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const bundle = buildExportBundle(
                        indicator,
                        trace,
                        runtimeInputs,
                        contextMeta
                      );
                      downloadFile(
                        `${trace.calculationId}.json`,
                        JSON.stringify(bundle, null, 2),
                        "application/json"
                      );
                    }}
                    className="px-2.5 py-1.5 bg-[#12291D] hover:bg-[#193828] border border-[#1D3B2C] rounded text-xs text-[#E6F2EC] inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3 text-[#72E6A2]" />
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const csv = generateExportCsv(indicator, trace, runtimeInputs);
                      downloadFile(`${trace.calculationId}.csv`, csv, "text/csv");
                    }}
                    className="px-2.5 py-1.5 bg-[#12291D] hover:bg-[#193828] border border-[#1D3B2C] rounded text-xs text-[#E6F2EC] inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3 text-[#49B8EE]" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const html = generateTechnicalHtmlReport(
                        indicator,
                        trace,
                        runtimeInputs,
                        contextMeta
                      );
                      downloadFile(
                        `${trace.calculationId}.html`,
                        html,
                        "text/html"
                      );
                    }}
                    className="px-2.5 py-1.5 bg-[#12291D] hover:bg-[#193828] border border-[#1D3B2C] rounded text-xs text-[#E6F2EC] inline-flex items-center gap-1"
                  >
                    <FileText className="w-3 h-3 text-[#E9BA5D]" />
                    Informe HTML
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
