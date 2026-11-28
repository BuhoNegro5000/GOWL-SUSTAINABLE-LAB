import "dotenv/config";
import express, { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface CopilotRequestBody {
  question?: string;
  context?: {
    level?: string;
    sector?: string;
    materiality?: string;
    selectedIndicator?: {
      id: string;
      name: string;
      formulaLatex: string;
      resultFormatted: string;
      unit: string;
      evidenceSummary: string;
      uncertaintyPct: number;
      variables: Array<{
        label: string;
        value: number | null;
        unit: string;
        grade: string;
        source: string;
      }>;
    };
    kpis?: {
      carbonKt: number;
      renewablePct: number;
      waterIntensity: number;
      circularityPct: number;
    };
    simulator?: {
      reusePct: number;
      solarTransitionPct: number;
      productionDeltaPct: number;
      avoidedWaterM3: number;
      grossSavingsSoles: number;
      projectedCarbonKt: number;
    };
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "512kb" }));

  // Health endpoint
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", engine: "deterministic-v1" });
  });

  // GOWL Scientific Copilot endpoint (probabilistic interpretation ONLY; never invents factors or alters calculations)
  app.post("/api/copilot", async (req: Request, res: Response) => {
    try {
      const body = req.body as CopilotRequestBody;
      const question = typeof body?.question === "string" ? body.question.trim() : "";

      if (!question || question.length > 1500) {
        res.status(400).json({
          error: "La consulta debe tener entre 1 y 1500 caracteres.",
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            "GEMINI_API_KEY no está configurada en el entorno del servidor. Configúrala en Settings > Secrets para activar el GOWL Scientific Copilot.",
        });
        return;
      }

      const contextJson = JSON.stringify(body.context ?? {}, null, 2);

      const systemInstruction = `Eres GOWL Scientific Copilot de Green Owl Labs.
Tu rol es estrictamente interpretativo, educativo y de revisión metodológica en español técnico claro.

REGLAS CIENTÍFICAS INQUEBRANTABLES:
1. Separación estricta Motor vs. IA: El motor determinista de GOWL ya realizó los cálculos y validó unidades. NUNCA recalcules arbitrariamente resultados ni inventes factores de emisión, precios o normativas.
2. No certificar cumplimiento: NUNCA declares que una organización "cumple" o "está certificada" bajo GRI, ISO, IFRS S1/S2 o ESRS. Señala qué evidencia falta o qué nivel (A-E) requiere verificación independiente.
3. Transparencia de incertidumbre: Si detectas variables con grado de evidencia C, D o E, señala explícitamente que incrementan la incertidumbre del resultado y recomienda cómo pasar a medición primaria (A o B).
4. Cita exactamente los valores numéricos, unidades y fórmulas presentes en el contexto recibido. Si el contexto indica un dato faltante (null), recuerda la regla GOWL: un dato desconocido jamás se registra como cero.
5. Mantén las respuestas concisas, estructuradas en 2 o 3 bloques breves (Interpretación técnica, Calidad de evidencia y brechas, Próxima acción verificable) sin relleno comercial.`;

      const prompt = `Contexto determinista actual del laboratorio GOWL:\n${contextJson}\n\nConsulta del usuario:\n${question}`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({
          error: "El modelo no devolvió contenido interpretable.",
        });
        return;
      }

      res.json({
        answer,
        model: "gemini-4-hydrogen",
        roleBoundary: "Interpretación probabilística sobre cálculo determinista trazable",
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Error desconocido al consultar GOWL Scientific Copilot.";
      console.error("[GOWL Copilot Error]:", message);
      res.status(500).json({
        error: `No se pudo completar el análisis del Copilot: ${message}`,
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GOWL Sustainability Lab running on http://localhost:${PORT}`);
  });
}

startServer();
