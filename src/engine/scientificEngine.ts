import {
  CalculationStep,
  CalculationTrace,
  EvidenceGrade,
  IndicatorDefinition,
  VariableRuntimeValue,
} from "../types/gowl";

const GRADE_UNCERTAINTY: Record<EvidenceGrade, number> = {
  A: 1.5,
  B: 3.5,
  C: 8.0,
  D: 15.0,
  E: 30.0,
};

const GRADE_RANK: Record<EvidenceGrade, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
};

export const EVIDENCE_GRADE_INFO: Record<
  EvidenceGrade,
  { label: string; description: string; uncertaintyPct: number }
> = {
  A: {
    label: "Nivel A · Medición primaria verificada",
    description: "Medición directa calibrada con verificación independiente de tercera parte.",
    uncertaintyPct: 1.5,
  },
  B: {
    label: "Nivel B · Medición primaria documentada",
    description: "Lectura directa de medidores, facturas o registros internos auditables.",
    uncertaintyPct: 3.5,
  },
  C: {
    label: "Nivel C · Factores específicos",
    description: "Estimación mediante factores de emisión o conversión específicos del proceso o país.",
    uncertaintyPct: 8.0,
  },
  D: {
    label: "Nivel D · Factores genéricos",
    description: "Estimación con factores globales o promedios sectoriales (IPCC/DEFRA por defecto).",
    uncertaintyPct: 15.0,
  },
  E: {
    label: "Nivel E · Supuesto sin evidencia suficiente",
    description: "Valor preliminar sin respaldo documental. No apto para divulgación externa.",
    uncertaintyPct: 30.0,
  },
};

function fmtNum(val: number, decimals = 2): string {
  return new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

function fmtRaw(val: number): string {
  if (Number.isInteger(val)) return String(val);
  return String(Number(val.toFixed(4)));
}

function deterministicHash(str: string): string {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

/**
 * Motor matemático determinista sin caja negra.
 * No ejecuta código arbitrario ni eval(); aplica únicamente operadores verificados.
 * Política estricta: un dato desconocido o nulo jamás se registra automáticamente como cero.
 */
export function evaluateIndicator(
  indicator: IndicatorDefinition,
  runtimeInputs: Record<string, VariableRuntimeValue>
): CalculationTrace {
  const missingVariables: string[] = [];
  const values: number[] = [];
  const gradeBreakdown: Record<EvidenceGrade, number> = {
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    E: 0,
  };

  let worstGrade: EvidenceGrade = "A";
  let sumSquaredUncertainty = 0;

  for (const spec of indicator.variables) {
    const rt = runtimeInputs[spec.id];
    const val = rt?.value ?? null;
    const grade = rt?.grade ?? spec.defaultGrade;

    gradeBreakdown[grade] += 1;
    if (GRADE_RANK[grade] > GRADE_RANK[worstGrade]) {
      worstGrade = grade;
    }
    sumSquaredUncertainty += Math.pow(GRADE_UNCERTAINTY[grade], 2);

    if (val === null || Number.isNaN(val) || !Number.isFinite(val)) {
      missingVariables.push(`${spec.label} (${spec.symbol})`);
      values.push(NaN);
      continue;
    }

    if (spec.min !== undefined && val < spec.min) {
      return buildErrorTrace(
        indicator,
        `Restricción física violada: "${spec.label}" (${val} ${spec.unit}) no puede ser menor que ${spec.min}.`,
        missingVariables,
        worstGrade,
        gradeBreakdown
      );
    }

    if (spec.exclusiveMin !== undefined && val <= spec.exclusiveMin) {
      return buildErrorTrace(
        indicator,
        `Indeterminación matemática evitada: "${spec.label}" debe ser estrictamente mayor que ${spec.exclusiveMin} ${spec.unit}.`,
        missingVariables,
        worstGrade,
        gradeBreakdown
      );
    }

    values.push(val);
  }

  if (missingVariables.length > 0) {
    return buildErrorTrace(
      indicator,
      `Datos faltantes (${missingVariables.join(", ")}). Política GOWL: un dato desconocido jamás se asigna como cero.`,
      missingVariables,
      worstGrade,
      gradeBreakdown
    );
  }

  const [v0 = 0, v1 = 0, v2 = 0] = values;
  let result = 0;
  let substitutionExpr = "";

  switch (indicator.formulaKind) {
    case "ratio":
      result = v0 / v1;
      substitutionExpr = `${fmtRaw(v0)} ${indicator.variables[0].unit} / ${fmtRaw(v1)} ${indicator.variables[1].unit}`;
      break;
    case "ratio_pct":
      result = (v0 / v1) * 100;
      substitutionExpr = `(${fmtRaw(v0)} / ${fmtRaw(v1)}) × 100`;
      break;
    case "ratio_1000":
      result = (v0 * 1000) / v1;
      substitutionExpr = `(${fmtRaw(v0)} × 1000) / ${fmtRaw(v1)}`;
      break;
    case "product":
      result = v0 * v1;
      substitutionExpr = `${fmtRaw(v0)} × ${fmtRaw(v1)}`;
      break;
    case "product_div_1000":
      result = (v0 * v1) / 1000;
      substitutionExpr = `(${fmtRaw(v0)} × ${fmtRaw(v1)}) / 1000`;
      break;
    case "sum_2":
      result = v0 + v1;
      substitutionExpr = `${fmtRaw(v0)} + ${fmtRaw(v1)}`;
      break;
    case "sum_3":
      result = v0 + v1 + v2;
      substitutionExpr = `${fmtRaw(v0)} + ${fmtRaw(v1)} + ${fmtRaw(v2)}`;
      break;
    case "diff_pct":
      result = ((v0 - v1) / v0) * 100;
      substitutionExpr = `((${fmtRaw(v0)} - ${fmtRaw(v1)}) / ${fmtRaw(v0)}) × 100`;
      break;
    case "water_balance":
      result = v0 - v1 - v2;
      substitutionExpr = `${fmtRaw(v0)} - ${fmtRaw(v1)} - ${fmtRaw(v2)}`;
      break;
    case "ltifr":
      result = (v0 * 1_000_000) / v1;
      substitutionExpr = `(${fmtRaw(v0)} × 1 000 000) / ${fmtRaw(v1)}`;
      break;
    case "pollutant_load":
      result = v0 * v1 * 0.001;
      substitutionExpr = `${fmtRaw(v0)} × ${fmtRaw(v1)} × 0.001`;
      break;
    case "roi_pct":
      result = ((v0 - v1) / v1) * 100;
      substitutionExpr = `((${fmtRaw(v0)} - ${fmtRaw(v1)}) / ${fmtRaw(v1)}) × 100`;
      break;
    case "salary_gap":
      result = ((v0 - v1) / v0) * 100;
      substitutionExpr = `((${fmtRaw(v0)} - ${fmtRaw(v1)}) / ${fmtRaw(v0)}) × 100`;
      break;
  }

  if (!Number.isFinite(result)) {
    return buildErrorTrace(
      indicator,
      "El resultado numérico excede el rango finito válido.",
      missingVariables,
      worstGrade,
      gradeBreakdown
    );
  }

  const uncertaintyPct = Number(
    Math.min(45, Math.sqrt(sumSquaredUncertainty)).toFixed(1)
  );
  const resultFormatted = fmtNum(result, indicator.decimals);

  const benchVal = indicator.benchmark.value;
  let benchmarkDeltaPct: number | null = null;
  if (benchVal !== 0) {
    benchmarkDeltaPct = ((result - benchVal) / benchVal) * 100;
  }

  let statusLabel: CalculationTrace["statusLabel"] = "Nominal";
  let statusGlyph: CalculationTrace["statusGlyph"] = "●";

  if (indicator.direction === "lower_is_better") {
    if (result > benchVal * 1.25) {
      statusLabel = "Crítico";
      statusGlyph = "■";
    } else if (result > benchVal) {
      statusLabel = "Atención";
      statusGlyph = "▲";
    }
  } else if (indicator.direction === "higher_is_better") {
    if (result < benchVal * 0.75) {
      statusLabel = "Crítico";
      statusGlyph = "■";
    } else if (result < benchVal) {
      statusLabel = "Atención";
      statusGlyph = "▲";
    }
  } else if (worstGrade === "D" || worstGrade === "E") {
    statusLabel = "Atención";
    statusGlyph = "▲";
  }

  const interpretation = buildTechnicalInterpretation(
    indicator,
    result,
    resultFormatted,
    worstGrade,
    uncertaintyPct
  );

  const signature = `${indicator.id}:${indicator.version}:${values.join("|")}:${worstGrade}`;
  const calculationId = `GOWL-${deterministicHash(signature)}`;

  const steps: CalculationStep[] = [
    {
      stepNumber: "01",
      title: "Ecuación original",
      expression: indicator.formulaDisplay,
      detail: `Referencia: ${indicator.standardRef} (${indicator.standardVersion})`,
    },
    {
      stepNumber: "02",
      title: "Sustitución de variables",
      expression: substitutionExpr,
      detail: indicator.variables
        .map((s, idx) => `${s.symbol} = ${fmtRaw(values[idx])} ${s.unit} [Grado ${runtimeInputs[s.id]?.grade ?? s.defaultGrade}]`)
        .join(" · "),
    },
    {
      stepNumber: "03",
      title: "Resultado calculado",
      expression: `${resultFormatted} ${indicator.outputUnit}`,
      detail: `Incertidumbre combinada ±${uncertaintyPct}% · Evidencia limitante Grado ${worstGrade}`,
    },
  ];

  return {
    calculationId,
    indicatorId: indicator.id,
    version: indicator.version,
    valid: true,
    missingVariables,
    result,
    resultFormatted,
    unit: indicator.outputUnit,
    uncertaintyPct,
    dominantGrade: worstGrade,
    gradeBreakdown,
    steps,
    benchmarkDeltaPct,
    statusLabel,
    statusGlyph,
    interpretation,
    timestampIso: new Date().toISOString(),
  };
}

function buildErrorTrace(
  indicator: IndicatorDefinition,
  errorMessage: string,
  missingVariables: string[],
  worstGrade: EvidenceGrade,
  gradeBreakdown: Record<EvidenceGrade, number>
): CalculationTrace {
  return {
    calculationId: `GOWL-ERR-${indicator.id}`,
    indicatorId: indicator.id,
    version: indicator.version,
    valid: false,
    errorMessage,
    missingVariables,
    result: null,
    resultFormatted: "—",
    unit: indicator.outputUnit,
    uncertaintyPct: 0,
    dominantGrade: worstGrade,
    gradeBreakdown,
    steps: [
      {
        stepNumber: "01",
        title: "Ecuación original",
        expression: indicator.formulaDisplay,
      },
      {
        stepNumber: "02",
        title: "Validación dimensional y de integridad",
        expression: "Cálculo detenido por control de integridad",
        detail: errorMessage,
      },
    ],
    benchmarkDeltaPct: null,
    statusLabel: "Inválido",
    statusGlyph: "✕",
    interpretation: errorMessage,
    timestampIso: new Date().toISOString(),
  };
}

function buildTechnicalInterpretation(
  indicator: IndicatorDefinition,
  result: number,
  resultFormatted: string,
  worstGrade: EvidenceGrade,
  uncertaintyPct: number
): string {
  if (indicator.id === "GOWL-WAT-001") {
    return `Se extraen ${resultFormatted} m³ de agua por cada unidad producida (referencia sectorial: ${fmtNum(indicator.benchmark.value, 2)} ${indicator.outputUnit}). Evidencia limitante Nivel ${worstGrade} (±${uncertaintyPct}%).`;
  }
  const cmp =
    indicator.direction === "lower_is_better"
      ? result <= indicator.benchmark.value
        ? "dentro de la referencia sectorial objetivo"
        : "por encima de la referencia sectorial objetivo"
      : indicator.direction === "higher_is_better"
      ? result >= indicator.benchmark.value
        ? "igual o superior a la meta de referencia"
        : "por debajo de la meta de referencia"
      : "sujeto a contexto operacional y límites declarados";

  return `Resultado determinista de ${resultFormatted} ${indicator.outputUnit}, ubicado ${cmp} (${fmtNum(indicator.benchmark.value, indicator.decimals)} ${indicator.outputUnit}). La banda de incertidumbre estimada (±${uncertaintyPct}%) responde a la procedencia de evidencia Nivel ${worstGrade}.`;
}

export function buildExportBundle(
  indicator: IndicatorDefinition,
  trace: CalculationTrace,
  runtimeInputs: Record<string, VariableRuntimeValue>,
  contextMeta: { level: string; sector: string; materiality: string }
) {
  return {
    platform: "GOWL Sustainability Lab — Green Owl Labs",
    calculationId: trace.calculationId,
    generatedAt: trace.timestampIso,
    context: contextMeta,
    indicator: {
      id: indicator.id,
      name: indicator.name,
      version: indicator.version,
      standard: `${indicator.standardRef} (${indicator.standardVersion})`,
      formula: indicator.formulaDisplay,
    },
    variables: indicator.variables.map((v) => ({
      id: v.id,
      symbol: v.symbol,
      label: v.label,
      value: runtimeInputs[v.id]?.value ?? null,
      unit: v.unit,
      evidenceGrade: runtimeInputs[v.id]?.grade ?? v.defaultGrade,
      source: runtimeInputs[v.id]?.source ?? v.defaultSource,
    })),
    output: {
      valid: trace.valid,
      value: trace.result,
      formatted: trace.resultFormatted,
      unit: trace.unit,
      uncertaintyPct: trace.uncertaintyPct,
      dominantEvidenceGrade: trace.dominantGrade,
      status: trace.statusLabel,
      interpretation: trace.interpretation,
    },
    verificationDisclaimer:
      "Este expediente garantiza trazabilidad matemática del motor GOWL. No constituye certificación regulatoria ni verificación independiente de tercera parte.",
  };
}

export function generateExportCsv(
  indicator: IndicatorDefinition,
  trace: CalculationTrace,
  runtimeInputs: Record<string, VariableRuntimeValue>
): string {
  const rows = [
    ["CalculationID", "IndicatorID", "Version", "Standard", "Variable", "Value", "Unit", "EvidenceGrade", "Source", "Result", "OutputUnit", "UncertaintyPct"],
    ...indicator.variables.map((v) => [
      trace.calculationId,
      indicator.id,
      indicator.version,
      `${indicator.standardRef} ${indicator.standardVersion}`,
      v.label,
      String(runtimeInputs[v.id]?.value ?? "MISSING"),
      v.unit,
      runtimeInputs[v.id]?.grade ?? v.defaultGrade,
      runtimeInputs[v.id]?.source ?? v.defaultSource,
      trace.resultFormatted,
      trace.unit,
      String(trace.uncertaintyPct),
    ]),
  ];
  return rows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function generateTechnicalHtmlReport(
  indicator: IndicatorDefinition,
  trace: CalculationTrace,
  runtimeInputs: Record<string, VariableRuntimeValue>,
  contextMeta: { level: string; sector: string; materiality: string }
): string {
  const varsRows = indicator.variables
    .map((v) => {
      const rt = runtimeInputs[v.id];
      return `<tr>
        <td>${v.symbol} — ${v.label}</td>
        <td>${rt?.value ?? "DATO FALTANTE"} ${v.unit}</td>
        <td>Grado ${rt?.grade ?? v.defaultGrade}</td>
        <td>${rt?.source ?? v.defaultSource}</td>
      </tr>`;
    })
    .join("");

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Expediente Científico ${trace.calculationId} — GOWL Sustainability Lab</title>
<style>
  body { font-family: system-ui, sans-serif; background: #081710; color: #e6f2ec; margin: 40px; line-height: 1.5; }
  .box { border: 1px solid #1d3b2c; padding: 24px; border-radius: 6px; background: #0d2016; margin-bottom: 20px; }
  h1, h2 { margin-top: 0; color: #72e6a2; }
  code { font-family: monospace; background: #12291d; padding: 2px 6px; border-radius: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #1d3b2c; font-size: 14px; }
  .muted { color: #8ba899; font-size: 13px; }
</style>
</head>
<body>
  <div class="box">
    <div class="muted">GOWL SUSTAINABILITY LAB · EXPEDIENTE TÉCNICO VERIFICABLE</div>
    <h1>${indicator.id} — ${indicator.name}</h1>
    <p class="muted">ID de cálculo: <code>${trace.calculationId}</code> · Fecha: ${trace.timestampIso} · Nivel: ${contextMeta.level} · Sector: ${contextMeta.sector} · Materialidad: ${contextMeta.materiality}</p>
  </div>
  <div class="box">
    <h2>Desarrollo Matemático Sin Caja Negra</h2>
    <p><strong>01 / Ecuación original:</strong> <code>${indicator.formulaDisplay}</code></p>
    <p><strong>02 / Sustitución:</strong> <code>${trace.steps[1]?.expression ?? ""}</code></p>
    <p><strong>03 / Resultado:</strong> <strong>${trace.resultFormatted} ${trace.unit}</strong> (±${trace.uncertaintyPct}% · Evidencia limitante Nivel ${trace.dominantGrade})</p>
    <p>${trace.interpretation}</p>
  </div>
  <div class="box">
    <h2>Variables de Entrada y Procedencia</h2>
    <table>
      <thead><tr><th>Variable</th><th>Valor</th><th>Calidad</th><th>Fuente</th></tr></thead>
      <tbody>${varsRows}</tbody>
    </table>
  </div>
  <p class="muted">Nota metodológica: ${indicator.standardRef} (${indicator.standardVersion}). La integración de marcos metodológicos garantiza trazabilidad técnica, no certificación automática.</p>
</body>
</html>`;
}
