export type EvaluationLevelId =
  | "01-org"
  | "02-facility"
  | "03-product"
  | "04-territory";

export type MaterialityMode = "impact" | "financial" | "double";

export type EvidenceGrade = "A" | "B" | "C" | "D" | "E";

export type DomainId =
  | "climate"
  | "energy"
  | "water"
  | "waste"
  | "pollution"
  | "biodiversity"
  | "social"
  | "governance"
  | "economy"
  | "supply_chain";

export type Direction = "lower_is_better" | "higher_is_better" | "contextual";

export type FormulaKind =
  | "ratio" // a / b
  | "ratio_pct" // (a / b) * 100
  | "ratio_1000" // (a * 1000) / b  (e.g. tCO2e -> kgCO2e/unit)
  | "product" // a * b
  | "product_div_1000" // (a * b) / 1000 (e.g. kg -> tCO2e)
  | "sum_2" // a + b
  | "sum_3" // a + b + c
  | "diff_pct" // ((a - b) / a) * 100
  | "water_balance" // a - b - c
  | "ltifr" // (a * 1_000_000) / b
  | "pollutant_load" // (a * b * 0.001)  flow m3 * mg/L -> kg
  | "roi_pct" // ((a - b) / b) * 100
  | "salary_gap"; // ((a - b) / a) * 100

export interface VariableSpec {
  id: string;
  symbol: string;
  label: string;
  unit: string;
  defaultValue: number;
  min?: number;
  max?: number;
  step?: number;
  exclusiveMin?: number;
  defaultGrade: EvidenceGrade;
  defaultSource: string;
}

export interface IndicatorDefinition {
  id: string;
  version: string;
  name: string;
  domain: DomainId;
  formulaKind: FormulaKind;
  formulaDisplay: string;
  outputUnit: string;
  decimals: number;
  direction: Direction;
  standardRef: string;
  standardVersion: string;
  definition: string;
  restrictions: string;
  limitations: string;
  recommendation: string;
  benchmark: {
    value: number;
    label: string;
  };
  applicableLevels: EvaluationLevelId[];
  sectorTags?: string[];
  variables: VariableSpec[];
}

export interface VariableRuntimeValue {
  value: number | null;
  grade: EvidenceGrade;
  source: string;
}

export type IndicatorInputsMap = Record<string, Record<string, VariableRuntimeValue>>;

export interface CalculationStep {
  stepNumber: string;
  title: string;
  expression: string;
  detail?: string;
}

export interface CalculationTrace {
  calculationId: string;
  indicatorId: string;
  version: string;
  valid: boolean;
  errorMessage?: string;
  missingVariables: string[];
  result: number | null;
  resultFormatted: string;
  unit: string;
  uncertaintyPct: number;
  dominantGrade: EvidenceGrade;
  gradeBreakdown: Record<EvidenceGrade, number>;
  steps: CalculationStep[];
  benchmarkDeltaPct: number | null;
  statusLabel: "Nominal" | "Atención" | "Crítico" | "Inválido";
  statusGlyph: "●" | "▲" | "■" | "✕";
  interpretation: string;
  timestampIso: string;
}

export interface DomainMeta {
  id: DomainId;
  name: string;
  shortName: string;
  proposedCatalogCount: number;
  accentHex: string;
}

export interface SectorProfile {
  id: string;
  name: string;
  denominatorName: string;
  denominatorUnit: string;
  operationalBoundary: string;
  specificIndicators: string[];
  referenceNotes: string;
  baselineKpis: {
    carbonKt: number;
    renewablePct: number;
    waterIntensity: number;
    circularityPct: number;
    waterWithdrawalM3: number;
    productionUnits: number;
    waterCostPerM3: number;
  };
}

export interface StandardFramework {
  id: string;
  name: string;
  scope: string;
  materialityType: string;
  version: string;
  disclaimer: string;
}

export interface ExternalDataSource {
  id: string;
  name: string;
  information: string;
  region: string;
  year: string;
  version: string;
  license: string;
  uncertainty: string;
  scope: string;
}

export interface GeospatialZone {
  id: string;
  name: string;
  region: string;
  basin: string;
  lat: number;
  lon: number;
  xPct: number;
  yPct: number;
  waterStressIndex: number; // 0-5 WRI Aqueduct scale
  waterStressLabel: string;
  climateRiskIndex: number; // 0-100
  biodiversitySensitivity: string;
  protectedAreaDistKm: number;
  localSources: string[];
  recommendedActions: string[];
}

export interface MissionItem {
  id: string;
  code: string;
  title: string;
  description: string;
  domain: DomainId;
  metricLabel: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  requiredGrade: EvidenceGrade;
  linkedIndicatorId: string;
  xpReward: number;
  verifiedCondition: string;
}
