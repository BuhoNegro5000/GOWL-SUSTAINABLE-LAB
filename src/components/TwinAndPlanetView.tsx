import React, { useState } from "react";
import { Layers, Cpu, Globe2, BatteryCharging } from "lucide-react";
import {
  EXTERNAL_SOURCES_CATALOG,
  GEOSPATIAL_ZONES,
} from "../data/catalog";
import { GeospatialZone, SectorProfile } from "../types/gowl";
import { SimulatorState } from "./ScenarioSimulatorView";

interface TwinAndPlanetViewProps {
  sector: SectorProfile;
  sim: SimulatorState;
  lowPowerMode: boolean;
  onToggleLowPower: () => void;
}

type TwinNodeId = "water" | "energy" | "process" | "ptar" | "circular";

export const TwinAndPlanetView: React.FC<TwinAndPlanetViewProps> = ({
  sector,
  sim,
  lowPowerMode,
  onToggleLowPower,
}) => {
  const [subView, setSubView] = useState<"twin" | "planet">("twin");
  const [selectedNode, setSelectedNode] = useState<TwinNodeId>("process");
  const [selectedZone, setSelectedZone] = useState<GeospatialZone>(GEOSPATIAL_ZONES[0]);
  const [activeLayer, setActiveLayer] = useState<"water" | "climate" | "biodiversity">("water");
  const [cursorCoords, setCursorCoords] = useState<{ lat: string; lon: string }>({
    lat: "-12.046",
    lon: "-77.043",
  });

  // Live physical balance calculations for Digital Twin
  const prodFactor = 1 + sim.productionDeltaPct / 100;
  const grossWater = sector.baselineKpis.waterWithdrawalM3 * (1 + (prodFactor - 1) * 0.85);
  const reusedWater = grossWater * (sim.reusePct / 100);
  const freshWater = Math.max(0, grossWater - reusedWater);
  const effluentDischarged = Math.max(0, grossWater * 0.72 - reusedWater);

  const totalEnergyMwh = 12000 * (1 + (prodFactor - 1) * 0.8);
  const renPct = Math.min(95, sector.baselineKpis.renewablePct + sim.solarTransitionPct);
  const renMwh = totalEnergyMwh * (renPct / 100);
  const gridFuelMwh = totalEnergyMwh - renMwh;

  const totalWasteT = 1300 * prodFactor;
  const circPct = Math.min(98, sector.baselineKpis.circularityPct + sim.circularityGainPct);
  const valorizedWasteT = totalWasteT * (circPct / 100);
  const landfillWasteT = totalWasteT - valorizedWasteT;

  const projectedCarbonKt = Math.max(
    0.2,
    sector.baselineKpis.carbonKt *
      (1 + (prodFactor - 1) * 0.78) *
      (1 - (sim.solarTransitionPct / 100) * 0.62)
  );

  const fmtInt = (n: number) =>
    new Intl.NumberFormat("es-PE", { maximumFractionDigits: 0 }).format(n);

  const nodeInspectors: Record<
    TwinNodeId,
    { title: string; equation: string; metrics: string[]; note: string }
  > = {
    water: {
      title: "Captación y Suministro Hídrico",
      equation: "V_fresca = D_bruta - V_reuso_PTAR",
      metrics: [
        `Demanda bruta: ${fmtInt(grossWater)} m³/año`,
        `Agua fresca captada: ${fmtInt(freshWater)} m³/año`,
        `Aporte por reúso: ${sim.reusePct}% (${fmtInt(reusedWater)} m³/año)`,
      ],
      note: "La reducción de extracción fresca alivia directamente la presión sobre la cuenca hidrográfica local.",
    },
    energy: {
      title: "Matriz Energética de Planta",
      equation: "E_total = E_renovable + E_fósil_y_red",
      metrics: [
        `Demanda energética: ${fmtInt(totalEnergyMwh)} MWh/año`,
        `Energía renovable: ${renPct.toFixed(1)}% (${fmtInt(renMwh)} MWh)`,
        `Energía convencional/red: ${fmtInt(gridFuelMwh)} MWh`,
      ],
      note: "Los certificados I-REC y generación solar SCADA permiten trazabilidad Nivel A/B sin doble contabilidad.",
    },
    process: {
      title: `Núcleo Productivo (${sector.name})`,
      equation: `Salida = ${fmtInt(sector.baselineKpis.productionUnits * prodFactor)} ${sector.denominatorUnit.split("/")[0]}`,
      metrics: [
        `Escala productiva: ${sim.productionDeltaPct >= 0 ? "+" : ""}${sim.productionDeltaPct}%`,
        `Emisiones operativas: ${projectedCarbonKt.toFixed(1)} ktCO₂e/año`,
        `Intensidad hídrica: ${(freshWater / Math.max(1, sector.baselineKpis.productionUnits * prodFactor)).toFixed(2)} m³/u`,
      ],
      note: sector.operationalBoundary,
    },
    ptar: {
      title: "PTAR y Circuito de Reúso",
      equation: "V_vertido = V_efluente_bruto - V_reuso",
      metrics: [
        `Volumen regenerado: ${fmtInt(reusedWater)} m³/año`,
        `Vertimiento neto a red/cuerpo: ${fmtInt(effluentDischarged)} m³/año`,
        `Eficiencia remoción DQO objetivo: > 90%`,
      ],
      note: "El agua tratada retorna a procesos auxiliares de enfriamiento y lavado sin competir con uso poblacional.",
    },
    circular: {
      title: "Gestión de Materiales y Residuos",
      equation: "Tasa_val = (R_valorizado / R_generado) × 100",
      metrics: [
        `Generación total: ${fmtInt(totalWasteT)} t/año`,
        `Flujo valorizado: ${fmtInt(valorizedWasteT)} t/año (${circPct.toFixed(1)}%)`,
        `Disposición final en relleno: ${fmtInt(landfillWasteT)} t/año`,
      ],
      note: "Segregación en fuente con trazabilidad de manifiestos SIGERSOL y EO-RS.",
    },
  };

  const activeInspector = nodeInspectors[selectedNode];

  return (
    <div className="space-y-6">
      {/* Header & Switch */}
      <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-[#72E6A2] uppercase tracking-wider">
            Entornos interactivos · Gemelo de flujos y riesgo territorial
          </div>
          <h1 className="text-xl font-semibold text-[#E6F2EC] mt-1">
            {subView === "twin"
              ? "Digital Twin — Balance de materia, agua, energía y emisiones"
              : "Planet Explorer — Cuencas, estrés hídrico y fuentes satelitales"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleLowPower}
            className={`px-3 py-1.5 rounded border text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              lowPowerMode
                ? "bg-[#12291D] border-[#E9BA5D] text-[#E9BA5D]"
                : "bg-[#081710] border-[#1D3B2C] text-[#9AB8A8] hover:text-[#E6F2EC]"
            }`}
          >
            <BatteryCharging className="w-3.5 h-3.5" />
            {lowPowerMode ? "Bajo consumo activo" : "Modo bajo consumo"}
          </button>

          <div className="inline-flex bg-[#081710] border border-[#1D3B2C] p-1 rounded">
            <button
              type="button"
              onClick={() => setSubView("twin")}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm inline-flex items-center gap-1.5 whitespace-nowrap ${
                subView === "twin"
                  ? "bg-[#72E6A2] text-[#081710]"
                  : "text-[#9AB8A8] hover:text-[#E6F2EC]"
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              Digital Twin
            </button>
            <button
              type="button"
              onClick={() => setSubView("planet")}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm inline-flex items-center gap-1.5 whitespace-nowrap ${
                subView === "planet"
                  ? "bg-[#49B8EE] text-[#081710]"
                  : "text-[#9AB8A8] hover:text-[#E6F2EC]"
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" />
              Planet Explorer
            </button>
          </div>
        </div>
      </section>

      {subView === "twin" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Flow Schematic */}
          <div className="lg:col-span-8 bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-mono text-[#7C9A8B]">
                Esquema de flujos reactivo · Haga clic en cualquier módulo para auditar su balance
              </span>
              <span className="text-xs font-mono text-[#72E6A2] tabular-nums">
                {sector.name}
              </span>
            </div>

            <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3 overflow-x-auto">
              <svg
                viewBox="0 0 760 390"
                className="w-full min-w-[620px] h-auto"
                role="img"
                aria-label="Diagrama de flujos del gemelo digital"
              >
                {/* Grid backdrop */}
                <defs>
                  <pattern
                    id="gowlGrid"
                    width="24"
                    height="24"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 24 0 L 0 0 0 24"
                      fill="none"
                      stroke="rgba(114,230,162,0.06)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="760" height="390" fill="url(#gowlGrid)" />

                {/* Flow Pipes */}
                {/* Water -> Process */}
                <path
                  d="M 190 95 C 245 95, 255 170, 295 170"
                  fill="none"
                  stroke="#49B8EE"
                  strokeWidth={Math.max(2, 6 - sim.reusePct / 20)}
                  className="gowl-flow-line"
                />
                {/* Energy -> Process */}
                <path
                  d="M 190 280 C 245 280, 255 215, 295 215"
                  fill="none"
                  stroke="#E9BA5D"
                  strokeWidth="4"
                  className="gowl-flow-line"
                />
                {/* Process -> PTAR */}
                <path
                  d="M 465 165 C 510 165, 515 95, 560 95"
                  fill="none"
                  stroke="#49B8EE"
                  strokeWidth="3"
                  className="gowl-flow-line"
                />
                {/* PTAR Reuse Feedback Loop -> Water/Process */}
                {sim.reusePct > 0 && (
                  <path
                    d="M 640 55 C 640 20, 120 20, 120 55"
                    fill="none"
                    stroke="#72E6A2"
                    strokeWidth={Math.max(1.5, sim.reusePct / 15)}
                    className="gowl-flow-line"
                  />
                )}
                {/* Process -> Circular Waste */}
                <path
                  d="M 465 220 C 510 220, 515 280, 560 280"
                  fill="none"
                  stroke="#72E6A2"
                  strokeWidth="3.5"
                  className="gowl-flow-line"
                />

                {/* Reuse feedback label */}
                <text
                  x="380"
                  y="24"
                  textAnchor="middle"
                  className="fill-[#72E6A2] text-[11px] font-mono tabular-nums"
                >
                  Circuito de reúso PTAR: {sim.reusePct}% ({fmtInt(reusedWater)} m³/año)
                </text>

                {/* Node 1: Water */}
                <g
                  onClick={() => setSelectedNode("water")}
                  className="cursor-pointer"
                >
                  <rect
                    x="30"
                    y="55"
                    width="160"
                    height="82"
                    rx="4"
                    fill="#0D2016"
                    stroke={selectedNode === "water" ? "#49B8EE" : "#1D3B2C"}
                    strokeWidth={selectedNode === "water" ? "2" : "1"}
                  />
                  <text x="44" y="77" className="fill-[#49B8EE] text-[10px] font-mono uppercase">
                    Entrada hídrica
                  </text>
                  <text x="44" y="99" className="fill-[#E6F2EC] text-[15px] font-mono font-bold tabular-nums">
                    {fmtInt(freshWater)} m³
                  </text>
                  <text x="44" y="120" className="fill-[#8BA899] text-[10px] font-mono">
                    Fresca captada / año
                  </text>
                </g>

                {/* Node 2: Energy */}
                <g
                  onClick={() => setSelectedNode("energy")}
                  className="cursor-pointer"
                >
                  <rect
                    x="30"
                    y="240"
                    width="160"
                    height="82"
                    rx="4"
                    fill="#0D2016"
                    stroke={selectedNode === "energy" ? "#E9BA5D" : "#1D3B2C"}
                    strokeWidth={selectedNode === "energy" ? "2" : "1"}
                  />
                  <text x="44" y="262" className="fill-[#E9BA5D] text-[10px] font-mono uppercase">
                    Entrada energética
                  </text>
                  <text x="44" y="284" className="fill-[#E6F2EC] text-[15px] font-mono font-bold tabular-nums">
                    {fmtInt(totalEnergyMwh)} MWh
                  </text>
                  <text x="44" y="305" className="fill-[#72E6A2] text-[10px] font-mono tabular-nums">
                    {renPct.toFixed(1)}% renovable
                  </text>
                </g>

                {/* Node 3: Core Process */}
                <g
                  onClick={() => setSelectedNode("process")}
                  className="cursor-pointer"
                >
                  <rect
                    x="295"
                    y="125"
                    width="170"
                    height="135"
                    rx="4"
                    fill="#12291D"
                    stroke={selectedNode === "process" ? "#72E6A2" : "#2D5942"}
                    strokeWidth={selectedNode === "process" ? "2" : "1.2"}
                  />
                  <text x="310" y="150" className="fill-[#72E6A2] text-[10px] font-mono uppercase">
                    Proceso productivo
                  </text>
                  <text x="310" y="176" className="fill-[#E6F2EC] text-[14px] font-semibold">
                    {fmtInt(sector.baselineKpis.productionUnits * prodFactor)} u
                  </text>
                  <text x="310" y="200" className="fill-[#E9BA5D] text-[12px] font-mono tabular-nums">
                    GEI: {projectedCarbonKt.toFixed(1)} ktCO₂e
                  </text>
                  <text x="310" y="222" className="fill-[#49B8EE] text-[11px] font-mono tabular-nums">
                    I_h: {(freshWater / Math.max(1, sector.baselineKpis.productionUnits * prodFactor)).toFixed(2)} m³/u
                  </text>
                  <text x="310" y="244" className="fill-[#8BA899] text-[10px]">
                    Clic para auditar
                  </text>
                </g>

                {/* Node 4: PTAR */}
                <g
                  onClick={() => setSelectedNode("ptar")}
                  className="cursor-pointer"
                >
                  <rect
                    x="560"
                    y="55"
                    width="170"
                    height="82"
                    rx="4"
                    fill="#0D2016"
                    stroke={selectedNode === "ptar" ? "#49B8EE" : "#1D3B2C"}
                    strokeWidth={selectedNode === "ptar" ? "2" : "1"}
                  />
                  <text x="574" y="77" className="fill-[#49B8EE] text-[10px] font-mono uppercase">
                    PTAR &amp; Vertimiento
                  </text>
                  <text x="574" y="99" className="fill-[#E6F2EC] text-[15px] font-mono font-bold tabular-nums">
                    {fmtInt(effluentDischarged)} m³
                  </text>
                  <text x="574" y="120" className="fill-[#8BA899] text-[10px] font-mono">
                    Descarga neta tratada
                  </text>
                </g>

                {/* Node 5: Circularity */}
                <g
                  onClick={() => setSelectedNode("circular")}
                  className="cursor-pointer"
                >
                  <rect
                    x="560"
                    y="240"
                    width="170"
                    height="82"
                    rx="4"
                    fill="#0D2016"
                    stroke={selectedNode === "circular" ? "#72E6A2" : "#1D3B2C"}
                    strokeWidth={selectedNode === "circular" ? "2" : "1"}
                  />
                  <text x="574" y="262" className="fill-[#72E6A2] text-[10px] font-mono uppercase">
                    Residuos &amp; Circularidad
                  </text>
                  <text x="574" y="284" className="fill-[#E6F2EC] text-[15px] font-mono font-bold tabular-nums">
                    {circPct.toFixed(1)}% val.
                  </text>
                  <text x="574" y="305" className="fill-[#8BA899] text-[10px] font-mono tabular-nums">
                    Relleno: {fmtInt(landfillWasteT)} t/año
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* Right: Node Inspector */}
          <aside className="lg:col-span-4 bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5 space-y-4">
            <div className="text-xs font-mono text-[#72E6A2] uppercase">
              Inspector de nodo del gemelo
            </div>
            <h2 className="text-lg font-semibold text-[#E6F2EC]">
              {activeInspector.title}
            </h2>
            <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3 font-mono text-xs text-[#49B8EE]">
              {activeInspector.equation}
            </div>
            <ul className="space-y-2 text-xs font-mono tabular-nums text-[#E6F2EC]">
              {activeInspector.metrics.map((m) => (
                <li
                  key={m}
                  className="bg-[#081710] border border-[#1D3B2C] rounded px-3 py-2"
                >
                  {m}
                </li>
              ))}
            </ul>
            <p className="text-xs text-[#9AB8A8] leading-relaxed">
              {activeInspector.note}
            </p>
          </aside>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Geospatial Peru Map Viewport */}
            <div className="lg:col-span-7 bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-[#081710] border border-[#1D3B2C] p-1 rounded">
                  {(
                    [
                      { id: "water", label: "Estrés hídrico (WRI/ANA)" },
                      { id: "climate", label: "Riesgo climático (NASA)" },
                      { id: "biodiversity", label: "Biodiversidad (TNFD)" },
                    ] as const
                  ).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setActiveLayer(l.id)}
                      className={`px-2.5 py-1 text-xs rounded-sm transition-colors whitespace-nowrap ${
                        activeLayer === l.id
                          ? "bg-[#49B8EE] text-[#081710] font-medium"
                          : "text-[#9AB8A8] hover:text-[#E6F2EC]"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-mono tabular-nums text-[#7C9A8B]">
                  COORD: {cursorCoords.lat}°, {cursorCoords.lon}°
                </span>
              </div>

              {/* Stylized Scientific Geospatial Basin Map (Peru / Andes-Pacific-Amazon) */}
              <div
                className="relative bg-[#081710] border border-[#1D3B2C] rounded overflow-hidden cursor-crosshair"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const rx = (e.clientX - rect.left) / rect.width;
                  const ry = (e.clientY - rect.top) / rect.height;
                  const lat = (-1.0 - ry * 17.5).toFixed(3);
                  const lon = (-82.0 + rx * 13.5).toFixed(3);
                  setCursorCoords({ lat, lon });
                }}
              >
                <svg
                  viewBox="0 0 600 420"
                  className="w-full h-auto"
                  role="img"
                  aria-label="Mapa geoespacial de cuencas y riesgo territorial"
                >
                  {/* Coordinate Grid */}
                  {[100, 200, 300, 400, 500].map((x) => (
                    <line
                      key={`vx-${x}`}
                      x1={x}
                      y1="0"
                      x2={x}
                      y2="420"
                      stroke="rgba(73, 184, 238, 0.08)"
                      strokeWidth="1"
                    />
                  ))}
                  {[80, 160, 240, 320].map((y) => (
                    <line
                      key={`hy-${y}`}
                      x1="0"
                      y1={y}
                      x2="600"
                      y2={y}
                      stroke="rgba(73, 184, 238, 0.08)"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Simplified Peru Eco-Region Silhouette (Coast, Andes, Amazon) */}
                  <path
                    d="M 110 70 L 210 55 L 330 40 L 445 75 L 430 165 L 485 240 L 420 335 L 355 385 L 270 330 L 185 250 L 115 160 Z"
                    fill="rgba(18, 41, 29, 0.75)"
                    stroke="rgba(114, 230, 162, 0.3)"
                    strokeWidth="1.5"
                  />
                  {/* Andean Watershed Divide */}
                  <path
                    d="M 155 85 C 185 150, 230 220, 345 350"
                    fill="none"
                    stroke="rgba(233, 186, 93, 0.35)"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />

                  <text x="88" y="340" className="fill-[#49B8EE]/60 text-[10px] font-mono uppercase">
                    Océano Pacífico · Vertiente árida
                  </text>
                  <text x="360" y="135" className="fill-[#72E6A2]/50 text-[10px] font-mono uppercase">
                    Llanura Amazónica
                  </text>

                  {/* Interactive Zone Markers */}
                  {GEOSPATIAL_ZONES.map((z) => {
                    const cx = (z.xPct / 100) * 600;
                    const cy = (z.yPct / 100) * 420;
                    const active = z.id === selectedZone.id;
                    const color =
                      activeLayer === "water"
                        ? z.waterStressIndex >= 4
                          ? "#E9BA5D"
                          : z.waterStressIndex >= 2
                          ? "#49B8EE"
                          : "#72E6A2"
                        : activeLayer === "climate"
                        ? z.climateRiskIndex >= 80
                          ? "#E9BA5D"
                          : "#49B8EE"
                        : "#72E6A2";

                    return (
                      <g
                        key={z.id}
                        onClick={() => setSelectedZone(z)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={cx}
                          cy={cy}
                          r={active ? 22 : 14}
                          fill={color}
                          fillOpacity={active ? 0.22 : 0.12}
                          stroke={color}
                          strokeWidth={active ? 1.5 : 1}
                        />
                        <circle cx={cx} cy={cy} r={4.5} fill={color} />
                        <text
                          x={cx + 10}
                          y={cy + 3}
                          className="fill-[#E6F2EC] text-[10px] font-mono font-medium"
                        >
                          {z.name.split("·")[0].trim()}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Right: Zone Telemetry Detail */}
            <aside className="lg:col-span-5 bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5 space-y-4">
              <div>
                <div className="text-xs font-mono text-[#49B8EE]">
                  {selectedZone.region} · {selectedZone.lat.toFixed(2)}°, {selectedZone.lon.toFixed(2)}°
                </div>
                <h2 className="text-lg font-semibold text-[#E6F2EC] mt-1">
                  {selectedZone.name}
                </h2>
                <div className="text-xs text-[#8BA899] mt-0.5">
                  {selectedZone.basin}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3">
                  <div className="text-[11px] font-mono text-[#7C9A8B]">
                    Estrés hídrico WRI
                  </div>
                  <div className="text-xl font-mono font-bold tabular-nums text-[#E9BA5D] mt-1">
                    {selectedZone.waterStressIndex.toFixed(1)} / 5.0
                  </div>
                  <div className="text-[11px] text-[#9AB8A8] mt-0.5">
                    {selectedZone.waterStressLabel}
                  </div>
                </div>
                <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3">
                  <div className="text-[11px] font-mono text-[#7C9A8B]">
                    Índice riesgo climático
                  </div>
                  <div className="text-xl font-mono font-bold tabular-nums text-[#49B8EE] mt-1">
                    {selectedZone.climateRiskIndex} / 100
                  </div>
                  <div className="text-[11px] text-[#9AB8A8] mt-0.5">
                    Área protegida a {selectedZone.protectedAreaDistKm} km
                  </div>
                </div>
              </div>

              <div className="bg-[#081710] border border-[#1D3B2C] rounded p-3 text-xs">
                <div className="font-mono text-[#72E6A2] mb-1">
                  Sensibilidad ecosistémica (TNFD)
                </div>
                <p className="text-[#E6F2EC]">{selectedZone.biodiversitySensitivity}</p>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-mono text-[#7C9A8B] uppercase">
                  Acciones territoriales recomendadas
                </div>
                <ul className="space-y-1.5 text-xs text-[#A7C4B5]">
                  {selectedZone.recommendedActions.map((act) => (
                    <li key={act} className="bg-[#081710] border border-[#1D3B2C] rounded p-2.5">
                      {act}
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>

          {/* 13 External Scientific Data Sources Table */}
          <section className="bg-[#0D2016] border border-[#1D3B2C] rounded-md p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-base font-semibold text-[#E6F2EC]">
                  Conectores y fuentes científicas verificables
                </h2>
                <p className="text-xs text-[#8BA899]">
                  Cada fuente registra región, año, versión, licencia, incertidumbre y ámbito de aplicación.
                </p>
              </div>
              <Layers className="w-4 h-4 text-[#72E6A2]" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#1D3B2C] text-[#7C9A8B] font-mono">
                    <th className="py-2 pr-4">Fuente</th>
                    <th className="py-2 pr-4">Información</th>
                    <th className="py-2 pr-4">Región</th>
                    <th className="py-2 pr-4">Versión / Año</th>
                    <th className="py-2 pr-4">Incertidumbre</th>
                    <th className="py-2">Licencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D3B2C]/60">
                  {EXTERNAL_SOURCES_CATALOG.map((src) => (
                    <tr key={src.id} className="hover:bg-[#12291D]/60">
                      <td className="py-2.5 pr-4 font-semibold text-[#72E6A2] whitespace-nowrap">
                        {src.name}
                      </td>
                      <td className="py-2.5 pr-4 text-[#E6F2EC]">{src.information}</td>
                      <td className="py-2.5 pr-4 text-[#9AB8A8] whitespace-nowrap">{src.region}</td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums text-[#9AB8A8] whitespace-nowrap">
                        {src.version} ({src.year})
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#E9BA5D] whitespace-nowrap">
                        {src.uncertainty}
                      </td>
                      <td className="py-2.5 text-[#8BA899] whitespace-nowrap">{src.license}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
