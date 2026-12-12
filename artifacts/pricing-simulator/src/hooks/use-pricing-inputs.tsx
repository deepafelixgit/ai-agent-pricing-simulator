import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  DEFAULT_INPUTS,
  STORAGE_KEY,
  hydratePricingInputs,
  simulatePricing,
  type PricingInputs,
  type SimulationResult,
} from "@/lib/pricingModel";

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

function load(): PricingInputs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return clone(DEFAULT_INPUTS);
    return hydratePricingInputs(JSON.parse(raw));
  } catch {
    return clone(DEFAULT_INPUTS);
  }
}

interface Ctx {
  inputs: PricingInputs;
  result: SimulationResult;
  update: (fn: (draft: PricingInputs) => void) => void;
  loadInputs: (nextInputs: PricingInputs, scenarioName?: string | null) => void;
  reset: () => void;
  isDefault: boolean;
  activeScenarioName: string | null;
}

const PricingCtx = createContext<Ctx | null>(null);

export function PricingProvider({ children }: { children: ReactNode }) {
  const [inputs, setInputs] = useState<PricingInputs>(load);
  const [activeScenarioName, setActiveScenarioName] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
    } catch {
      /* storage unavailable */
    }
  }, [inputs]);

  const update = useCallback((fn: (d: PricingInputs) => void) => {
    setActiveScenarioName(null);
    setInputs((prev) => {
      const next = clone(prev);
      fn(next);
      return next;
    });
  }, []);

  const loadInputs = useCallback((nextInputs: PricingInputs, scenarioName?: string | null) => {
    setInputs(hydratePricingInputs(nextInputs));
    setActiveScenarioName(scenarioName ?? null);
  }, []);

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setActiveScenarioName("Baseline");
    setInputs(clone(DEFAULT_INPUTS));
  }, []);

  const result = useMemo(() => simulatePricing(inputs), [inputs]);
  const isDefault = useMemo(() => JSON.stringify(inputs) === JSON.stringify(DEFAULT_INPUTS), [inputs]);

  return (
    <PricingCtx.Provider
      value={{ inputs, result, update, loadInputs, reset, isDefault, activeScenarioName }}
    >
      {children}
    </PricingCtx.Provider>
  );
}

export function usePricing(): Ctx {
  const c = useContext(PricingCtx);
  if (!c) throw new Error("usePricing must be used inside PricingProvider");
  return c;
}
