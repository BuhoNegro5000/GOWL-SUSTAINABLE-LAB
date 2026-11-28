import React, { useState, useEffect } from "react";
import { X, Send, Sparkles, ShieldCheck, AlertCircle } from "lucide-react";

interface CopilotMessage {
  role: "user" | "assistant";
  content: string;
  model?: string;
}

interface CopilotDrawerProps {
  open: boolean;
  onClose: () => void;
  initialPrompt?: string | null;
  onClearInitialPrompt: () => void;
  contextPayload: Record<string, unknown>;
}

const SUGGESTED_PROMPTS = [
  "Interpreta los resultados actuales y señala brechas de evidencia Nivel C–E.",
  "Explica la ecuación activa y cómo reducir su banda de incertidumbre.",
  "Si incremento mi producción un 30%, ¿qué palanca evita que suban mis emisiones?",
];

export const CopilotDrawer: React.FC<CopilotDrawerProps> = ({
  open,
  onClose,
  initialPrompt,
  onClearInitialPrompt,
  contextPayload,
}) => {
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError(null);
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          context: contextPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Error al comunicarse con GOWL Scientific Copilot.");
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.answer, model: data.model },
        ]);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el servidor de Copilot."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && initialPrompt) {
      void sendQuestion(initialPrompt);
      onClearInitialPrompt();
    }
  }, [open, initialPrompt]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
      <div className="w-full max-w-lg bg-[#081710] border-l border-[#1D3B2C] h-full flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0D2016] border-b border-[#1D3B2C] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#E6F2EC]">
              <Sparkles className="w-4 h-4 text-[#9874D6]" />
              GOWL Scientific Copilot
            </div>
            <div className="text-[11px] font-mono text-[#7C9A8B] mt-0.5">
              IA probabilística sobre motor determinista verificable
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Copilot"
            className="p-2 text-[#8BA899] hover:text-[#E6F2EC] rounded hover:bg-[#12291D]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Boundary Notice */}
        <div className="px-5 py-3 bg-[#0D2016]/60 border-b border-[#1D3B2C] text-[11px] text-[#9AB8A8] flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-[#72E6A2] shrink-0 mt-0.5" />
          <span>
            Separación estricta: el motor GOWL calcula, valida unidades y aplica ecuaciones. El Copilot explica e interpreta resultados reales sin inventar factores ni certificar cumplimiento.
          </span>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-3">
              <div className="text-xs text-[#8BA899]">
                Consultas rápidas sincronizadas con la ficha y simulador activos:
              </div>
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => void sendQuestion(p)}
                  className="w-full text-left p-3 bg-[#0D2016] hover:bg-[#12291D] border border-[#1D3B2C] rounded text-xs text-[#E6F2EC] transition-colors"
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`rounded p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-[#12291D] border border-[#2D5942] text-[#E6F2EC] ml-8"
                  : "bg-[#0D2016] border border-[#1D3B2C] text-[#D7E8DF] mr-4"
              }`}
            >
              <div className="text-[10px] font-mono text-[#7C9A8B] mb-1.5 uppercase">
                {msg.role === "user" ? "Investigador / Operador" : "GOWL Scientific Copilot"}
              </div>
              {msg.content}
            </div>
          ))}

          {loading && (
            <div className="bg-[#0D2016] border border-[#1D3B2C] rounded p-3.5 text-xs font-mono text-[#9874D6]">
              Analizando traza determinista e incertidumbre de evidencia...
            </div>
          )}

          {error && (
            <div className="bg-[#1C1612] border border-[#E9BA5D]/50 rounded p-3 text-xs text-[#E9BA5D] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="p-4 bg-[#0D2016] border-t border-[#1D3B2C] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Consultar fórmula, evidencia o escenario..."
            className="flex-1 bg-[#081710] border border-[#1D3B2C] rounded px-3 py-2 text-xs text-[#E6F2EC] placeholder:text-[#658274] focus:outline-none focus:border-[#72E6A2]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-3.5 py-2 bg-[#72E6A2] hover:bg-[#5CD690] disabled:opacity-40 text-[#081710] rounded text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Enviar
          </button>
        </form>
      </div>
    </div>
  );
};
