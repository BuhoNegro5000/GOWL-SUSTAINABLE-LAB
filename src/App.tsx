import React, { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import {
  EVALUATION_LEVELS,
  INDICATORS_CATALOG,
  SECTORS_CATALOG,
} from "./data/catalog";
import { evaluateIndicator } from "./engine/scientificEngine";
import {
  EvaluationLevelId,
  EvidenceGrade,
  IndicatorInputsMap,
  MaterialityMode,
  VariableRuntimeValue,
} from "./types/gowl";
import { MissionControlView } from "./components/MissionControlView";
import { ScientificLabView } from "./components/ScientificLabView";
import {
  ScenarioSimulatorView,
  SimulatorState,
} from "./components/ScenarioSimulatorView";
import { TwinAndPlanetView } from "./components/TwinAndPlanetView";
import { MissionsAndGovernanceView } from "./components/MissionsAndGovernanceView";
import { CopilotDrawer } from "./components/CopilotDrawer";

type MainTab = "control" | "lab" | "simulator" | "twin" | "missions";

function buildInitialInputs(): IndicatorInputsMap {
  const map: IndicatorInputsMap = {};
  for (const ind of INDICATORS_CATALOG) {
    map[ind.id] = {};
    for (const v of ind.variables) {
      map[ind.id][v.id] = {
        value: v.defaultValue,
        grade: v.defaultGrade,
        source: v.defaultSource,
      };
    }
  }
  return map;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>("control");
  const [level, setLevel] = useState<EvaluationLevelId>("02-facility");
  const [sectorId, setSectorId] = useState<string>("manufactura-demo");
  const [materiality, setMateriality] = useState<MaterialityMode>("double");
  const [selectedIndicatorId, setSelectedIndicatorId] = useState<string>("GOWL-WAT-001");
  const [inputsMap, setInputsMap] = useState<IndicatorInputsMap>(() => buildInitialInputs());
  const [lowPowerMode, setLowPowerMode] = useState<boolean>(false);
  const [copilotOpen, setCopilotOpen] = useState<boolean>(false);
  const [copilotPrompt, setCopilotPrompt] = useState<string | null>(null);

  const sector = useMemo(
    () => SECTORS_CATALOG.find((s) => s.id === sectorId) ?? SECTORS_CATALOG[0],
    [sectorId]
  );

  const [sim, setSim] = useState<SimulatorState>({
    reusePct: 25,
    waterCostPerM3: 5.0,
    solarTransitionPct: 0,
    circularityGainPct: 0,
    productionDeltaPct: 0,
    capexSoles: 280000,
  });

  const handleChangeSector = (newSectorId: string) => {
    setSectorId(newSectorId);
    const nextSector = SECTORS_CATALOG.find((s) => s.id === newSectorId) ?? SECTORS_CATALOG[0];
    setSim((prev) => ({
      ...prev,
      waterCostPerM3: nextSector.baselineKpis.waterCostPerM3,
    }));
    // Sync key water intensity variables in Scientific Lab with selected sector baseline
    setInputsMap((prev) => ({
      ...prev,
      "GOWL-WAT-001": {
        water_withdrawal: {
          ...prev["GOWL-WAT-001"].water_withdrawal,
          value: nextSector.baselineKpis.waterWithdrawalM3,
        },
        production: {
          ...prev["GOWL-WAT-001"].production,
          value: nextSector.baselineKpis.productionUnits,
        },
      },
    }));
  };

  const handleUpdateVariable = (
    indicatorId: string,
    varId: string,
    patch: Partial<VariableRuntimeValue>
  ) => {
    setInputsMap((prev) => ({
      ...prev,
      [indicatorId]: {
        ...prev[indicatorId],
        [varId]: {
          ...prev[indicatorId]?.[varId],
          ...patch,
        },
      },
    }));
  };

  const handleResetIndicator = (indicatorId: string) => {
    const ind = INDICATORS_CATALOG.find((i) => i.id === indicatorId);
    if (!ind) return;
    const resetVars: Record<string, VariableRuntimeValue> = {};
    for (const v of ind.variables) {
      resetVars[v.id] = {
        value: v.defaultValue,
        grade: v.defaultGrade,
        source: v.defaultSource,
      };
    }
    setInputsMap((prev) => ({ ...prev, [indicatorId]: resetVars }));
  };

  // Live deterministic traces for core KPIs
  const waterTrace = useMemo(() => {
    const ind = INDICATORS_CATALOG.find((i) => i.id === "GOWL-WAT-001")!;
    return evaluateIndicator(ind, inputsMap["GOWL-WAT-001"]);
  }, [inputsMap]);

  const energyTrace = useMemo(() => {
    const ind = INDICATORS_CATALOG.find((i) => i.id === "GOWL-ENG-001")!;
    return evaluateIndicator(ind, inputsMap["GOWL-ENG-001"]);
  }, [inputsMap]);

  const wasteTrace = useMemo(() => {
    const ind = INDICATORS_CATALOG.find((i) => i.id === "GOWL-WST-001")!;
    return evaluateIndicator(ind, inputsMap["GOWL-WST-001"]);
  }, [inputsMap]);

  const ghgTrace = useMemo(() => {
    const ind = INDICATORS_CATALOG.find((i) => i.id === "GOWL-CLM-003")!;
    return evaluateIndicator(ind, inputsMap["GOWL-CLM-003"]);
  }, [inputsMap]);

  const liveKpis = useMemo(() => {
    const isDemoManuf = sector.id === "manufactura-demo";
    const carbonKt = isDemoManuf && ghgTrace.valid && ghgTrace.result !== null
      ? ghgTrace.result / 1000
      : sector.baselineKpis.carbonKt;
    const renewablePct = isDemoManuf && energyTrace.valid && energyTrace.result !== null
      ? energyTrace.result
      : sector.baselineKpis.renewablePct;
    const waterIntensity = waterTrace.valid && waterTrace.result !== null
      ? waterTrace.result
      : sector.baselineKpis.waterIntensity;
    const circularityPct = isDemoManuf && wasteTrace.valid && wasteTrace.result !== null
      ? wasteTrace.result
      : sector.baselineKpis.circularityPct;

    return {
      carbonKt,
      renewablePct,
      waterIntensity,
      circularityPct,
    };
  }, [sector, ghgTrace, energyTrace, waterTrace, wasteTrace]);

  const evidenceSummary = useMemo(() => {
    let gradeACount = 0;
    let gradeBCount = 0;
    let gradeCCount = 0;
    let gradeDECount = 0;
    let totalVariables = 0;
    const integrityWarnings: string[] = [];

    for (const ind of INDICATORS_CATALOG) {
      const vars = inputsMap[ind.id] ?? {};
      for (const spec of ind.variables) {
        totalVariables += 1;
        const rt = vars[spec.id];
        const grade: EvidenceGrade = rt?.grade ?? spec.defaultGrade;
        if (grade === "A") gradeACount += 1;
        else if (grade === "B") gradeBCount += 1;
        else if (grade === "C") gradeCCount += 1;
        else gradeDECount += 1;

        if (rt?.value === null) {
          integrityWarnings.push(`Variable faltante en ${ind.id}: ${spec.label}`);
        }
      }
    }

    if (gradeDECount > 0) {
      integrityWarnings.push(
        `${gradeDECount} variable(s) usan factores genéricos o supuestos (Nivel D/E).`
      );
    }

    return {
      gradeACount,
      gradeBCount,
      gradeCCount,
      gradeDECount,
      totalVariables,
      integrityWarnings: integrityWarnings.slice(0, 3),
    };
  }, [inputsMap]);

  const primaryEvidencePct =
    evidenceSummary.totalVariables > 0
      ? Math.round(
          ((evidenceSummary.gradeACount + evidenceSummary.gradeBCount) /
            evidenceSummary.totalVariables) *
            100
        )
      : 0;

  const activeIndicatorObj = useMemo(
    () =>
      INDICATORS_CATALOG.find((i) => i.id === selectedIndicatorId) ??
      INDICATORS_CATALOG[0],
    [selectedIndicatorId]
  );

  const activeIndicatorTrace = useMemo(
    () =>
      evaluateIndicator(
        activeIndicatorObj,
        inputsMap[activeIndicatorObj.id] ?? {}
      ),
    [activeIndicatorObj, inputsMap]
  );

  const activeLevelObj =
    EVALUATION_LEVELS.find((l) => l.id === level) ?? EVALUATION_LEVELS[1];

  const copilotContext = useMemo(() => {
    const prodFactor = 1 + sim.productionDeltaPct / 100;
    const grossWater =
      sector.baselineKpis.waterWithdrawalM3 * (1 + (prodFactor - 1) * 0.85);
    const avoidedWaterM3 = grossWater * (sim.reusePct / 100);
    const projectedCarbonKt = Math.max(
      0.2,
      sector.baselineKpis.carbonKt *
        (1 + (prodFactor - 1) * 0.78) *
        (1 - (sim.solarTransitionPct / 100) * 0.62)
    );

    return {
      level: `${activeLevelObj.code} ${activeLevelObj.name}`,
      sector: sector.name,
      materiality,
      kpis: liveKpis,
      selectedIndicator: {
        id: activeIndicatorObj.id,
        name: activeIndicatorObj.name,
        formulaLatex: activeIndicatorObj.formulaDisplay,
        resultFormatted: activeIndicatorTrace.resultFormatted,
        unit: activeIndicatorTrace.unit,
        evidenceSummary: `Nivel dominante ${activeIndicatorTrace.dominantGrade}`,
        uncertaintyPct: activeIndicatorTrace.uncertaintyPct,
        variables: activeIndicatorObj.variables.map((v) => ({
          label: v.label,
          value: inputsMap[activeIndicatorObj.id]?.[v.id]?.value ?? null,
          unit: v.unit,
          grade: inputsMap[activeIndicatorObj.id]?.[v.id]?.grade ?? v.defaultGrade,
          source: inputsMap[activeIndicatorObj.id]?.[v.id]?.source ?? v.defaultSource,
        })),
      },
      simulator: {
        reusePct: sim.reusePct,
        solarTransitionPct: sim.solarTransitionPct,
        productionDeltaPct: sim.productionDeltaPct,
        avoidedWaterM3: Math.round(avoidedWaterM3),
        grossSavingsSoles: Math.round(avoidedWaterM3 * sim.waterCostPerM3),
        projectedCarbonKt: Number(projectedCarbonKt.toFixed(2)),
      },
    };
  }, [
    activeLevelObj,
    sector,
    materiality,
    liveKpis,
    activeIndicatorObj,
    activeIndicatorTrace,
    inputsMap,
    sim,
  ]);

  const openCopilotWithPrompt = (prompt: string) => {
    setCopilotPrompt(prompt);
    setCopilotOpen(true);
  };

  const navItems: Array<{ id: MainTab; label: string }> = [
    { id: "control", label: "Centro de control" },
    { id: "lab", label: "Laboratorio" },
    { id: "simulator", label: "Simulador" },
    { id: "twin", label: "Gemelo y Planeta" },
    { id: "missions", label: "Misiones" },
  ];

  return (
    <div
      className={`min-h-screen bg-[#081710] text-[#E6F2EC] flex flex-col ${
        lowPowerMode ? "low-power-mode" : ""
      }`}
    >
      {/* Top Bar Contract: Zone 1 Brand (1 line) — Zone 2 Nav Links (5 single-line) — Zone 3 Primary Action */}
      <header className="sticky top-0 z-40 bg-[#081710]/95 backdrop-blur-sm border-b border-[#1D3B2C]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab("control")}
            className="text-base sm:text-lg font-bold tracking-tight text-[#E6F2EC] hover:text-[#72E6A2] transition-colors whitespace-nowrap shrink-0"
          >
            GOWL Sustainability Lab
          </button>

          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "border-[#72E6A2] text-[#72E6A2]"
                      : "border-transparent text-[#9AB8A8] hover:text-[#E6F2EC]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-[#081710] bg-[#72E6A2] hover:bg-[#5CD690] rounded transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Copilot IA
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-[#1D3B2C] px-4 py-2 flex items-center gap-4 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  active
                    ? "border-[#72E6A2] text-[#72E6A2]"
                    : "border-transparent text-[#9AB8A8]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === "control" && (
          <MissionControlView
            level={level}
            onChangeLevel={setLevel}
            sector={sector}
            onChangeSector={handleChangeSector}
            materiality={materiality}
            onChangeMateriality={setMateriality}
            kpis={liveKpis}
            evidenceSummary={evidenceSummary}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === "lab" && (
          <ScientificLabView
            selectedIndicatorId={selectedIndicatorId}
            onSelectIndicator={setSelectedIndicatorId}
            inputsMap={inputsMap}
            onUpdateVariable={handleUpdateVariable}
            onResetIndicator={handleResetIndicator}
            contextMeta={{
              level: `${activeLevelObj.code} ${activeLevelObj.name}`,
              sector: sector.name,
              materiality,
            }}
            onAskCopilot={openCopilotWithPrompt}
          />
        )}

        {activeTab === "simulator" && (
          <ScenarioSimulatorView
            sector={sector}
            sim={sim}
            onChangeSim={(patch) => setSim((prev) => ({ ...prev, ...patch }))}
            onResetSim={() =>
              setSim({
                reusePct: 25,
                waterCostPerM3: sector.baselineKpis.waterCostPerM3,
                solarTransitionPct: 0,
                circularityGainPct: 0,
                productionDeltaPct: 0,
                capexSoles: 280000,
              })
            }
            onAskCopilot={openCopilotWithPrompt}
          />
        )}

        {activeTab === "twin" && (
          <TwinAndPlanetView
            sector={sector}
            sim={sim}
            lowPowerMode={lowPowerMode}
            onToggleLowPower={() => setLowPowerMode((p) => !p)}
          />
        )}

        {activeTab === "missions" && (
          <MissionsAndGovernanceView
            kpis={liveKpis}
            primaryEvidencePct={primaryEvidencePct}
            dominantEnergyGrade={energyTrace.dominantGrade}
            dominantWaterGrade={waterTrace.dominantGrade}
            onNavigateToLabIndicator={(id) => {
              setSelectedIndicatorId(id);
              setActiveTab("lab");
            }}
          />
        )}
      </main>

      {/* Quiet Product Identity Footer */}
      <footer className="border-t border-[#1D3B2C] bg-[#081710] py-5 px-4 sm:px-6 mt-8">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#7C9A8B]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#E6F2EC]">
              GOWL Sustainability Lab
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#72E6A2]">
              MEASURE · UNDERSTAND · REGENERATE
            </span>
            <span aria-hidden="true">·</span>
            <span>La sostenibilidad no se declara. Se demuestra.</span>
          </div>
          <div>Powered by Green Owl Labs</div>
        </div>
      </footer>

      {/* Scientific Copilot Drawer */}
      <CopilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        initialPrompt={copilotPrompt}
        onClearInitialPrompt={() => setCopilotPrompt(null)}
        contextPayload={copilotContext}
      />
    </div>
  );
}
