import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Check, Info, Layers, Sparkles, Trash2 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListScenarios,
  useDeleteScenario,
  getListScenariosQueryKey,
  type Scenario,
} from "@workspace/api-client-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PLAN_COLORS } from "@/components/assumptions-panel";
import { DecisionMemoPanel } from "@/components/decision-memo-panel";
import { usePricing } from "@/hooks/use-pricing-inputs";
import { useToast } from "@/hooks/use-toast";
import {
  DEFAULT_INPUTS,
  DEFAULT_PRICE_SENSITIVITY,
  PLAN_ORDER,
  calculateTornadoSensitivity,
  estimateUsersAtRiskOfChurn,
  hydratePricingInputs,
  simulatePricing,
  type ChurnRiskEstimate,
  type PricingInputs,
  type SimulationResult,
} from "@/lib/pricingModel";
import { fmtInt, fmtMoney, fmtPct } from "@/lib/format";
import { cn } from "@/lib/utils";

const MAX_COMPARE = 4;

interface EvaluatedScenario {
  scenario: Scenario;
  inputs: PricingInputs;
  sim: SimulationResult;
  churn: ChurnRiskEstimate;
}

function getBestWorst(
  values: (number | null)[],
  higherIsBetter: boolean,
): { bestIdx: Set<number>; worstIdx: Set<number> } {
  const valid = values
    .map((v, i) => ({ v, i }))
    .filter((x): x is { v: number; i: number } => x.v !== null && Number.isFinite(x.v));

  const bestIdx = new Set<number>();
  const worstIdx = new Set<number>();

  if (valid.length < 2) return { bestIdx, worstIdx };

  const minVal = Math.min(...valid.map((x) => x.v));
  const maxVal = Math.max(...valid.map((x) => x.v));

  // If all scenarios tie on this metric, do not highlight best/worst
  if (Math.abs(maxVal - minVal) < 1e-6) return { bestIdx, worstIdx };

  const bestTarget = higherIsBetter ? maxVal : minVal;
  const worstTarget = higherIsBetter ? minVal : maxVal;

  for (const x of valid) {
    if (Math.abs(x.v - bestTarget) < 1e-6) bestIdx.add(x.i);
    if (Math.abs(x.v - worstTarget) < 1e-6) worstIdx.add(x.i);
  }

  return { bestIdx, worstIdx };
}

function fmtSignedMoney(n: number): string {
  const sign = n > 0 ? "+" : n < 0 ? "-" : "";
  return `${sign}${fmtMoney(Math.abs(n))}`;
}

export default function CompareScenarios() {
  const { data: scenarios = [], isLoading } = useListScenarios();
  const deleteScenario = useDeleteScenario();
  const queryClient = useQueryClient();
  const { loadInputs } = usePricing();
  const { toast } = useToast();

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [tornadoScenarioId, setTornadoScenarioId] = useState<number | null>(null);
  const [priceSensitivity, setPriceSensitivity] = useState<number>(DEFAULT_PRICE_SENSITIVITY);
  const [sensitivityDraft, setSensitivityDraft] = useState<string>(String(DEFAULT_PRICE_SENSITIVITY));
  const memoTriggerRef = useRef<(() => void) | null>(null);

  // Pre-select the first 4 scenarios once loaded
  useEffect(() => {
    if (scenarios.length === 0) return;
    setSelectedIds((prev) => {
      const stillValid = prev.filter((id) => scenarios.some((s) => s.id === id));
      if (stillValid.length > 0) return stillValid;
      return scenarios.slice(0, MAX_COMPARE).map((s) => s.id);
    });
    setTornadoScenarioId((prev) => {
      if (prev !== null && scenarios.some((s) => s.id === prev)) return prev;
      return scenarios[0].id;
    });
  }, [scenarios]);

  const baselineInputs = useMemo(() => {
    const base = scenarios.find((s) => s.name.toLowerCase() === "baseline");
    return base ? hydratePricingInputs(base.inputs) : DEFAULT_INPUTS;
  }, [scenarios]);

  const evaluated: EvaluatedScenario[] = useMemo(() => {
    return selectedIds
      .map((id) => scenarios.find((s) => s.id === id))
      .filter((s): s is Scenario => Boolean(s))
      .map((scenario) => {
        const inputs = hydratePricingInputs(scenario.inputs);
        const sim = simulatePricing(inputs);
        const churn = estimateUsersAtRiskOfChurn(inputs, baselineInputs, priceSensitivity);
        return { scenario, inputs, sim, churn };
      });
  }, [selectedIds, scenarios, baselineInputs, priceSensitivity]);

  const tornadoScenario = useMemo(() => {
    return scenarios.find((s) => s.id === tornadoScenarioId) ?? evaluated[0]?.scenario ?? null;
  }, [scenarios, tornadoScenarioId, evaluated]);

  const tornadoData = useMemo(() => {
    if (!tornadoScenario) return [];
    const inputs = hydratePricingInputs(tornadoScenario.inputs);
    return calculateTornadoSensitivity(inputs, 0.2);
  }, [tornadoScenario]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev; // Keep at least 1 selected
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= MAX_COMPARE) {
        toast({
          title: "Maximum of 4 scenarios",
          description: "Deselect one scenario before adding another to the comparison.",
        });
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleDelete = (scenario: Scenario) => {
    deleteScenario.mutate(
      { id: scenario.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListScenariosQueryKey() });
          toast({ title: "Scenario deleted", description: `Removed "${scenario.name}".` });
        },
        onError: () => {
          toast({
            title: "Could not delete scenario",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  // Precompute best/worst per row
  const revBW = getBestWorst(evaluated.map((e) => e.sim.summary.monthlyRevenue), true);
  const gmPctBW = getBestWorst(evaluated.map((e) => e.sim.summary.grossMarginPct), true);
  const cmBW = getBestWorst(evaluated.map((e) => e.sim.summary.contributionMargin), true);
  const churnRiskBW = getBestWorst(evaluated.map((e) => e.churn.additionalUsersAtRisk), false);

  const heavyBWByPlan = useMemo(() => {
    return Object.fromEntries(
      PLAN_ORDER.map((planId) => [
        planId,
        getBestWorst(
          evaluated.map((e) => {
            const h = e.sim.heavyUsers.find((u) => u.planId === planId);
            return h ? h.grossMargin : null;
          }),
          true,
        ),
      ]),
    );
  }, [evaluated]);

  const tornadoMaxAbs = useMemo(() => {
    if (tornadoData.length === 0) return 1_000_000;
    const maxVal = Math.max(
      ...tornadoData.map((d) => Math.max(Math.abs(d.lowDelta), Math.abs(d.highDelta))),
    );
    if (maxVal <= 0) return 1_000_000;
    const step = maxVal >= 1_000_000 ? 500_000 : 100_000;
    return Math.ceil((maxVal * 1.1) / step) * step;
  }, [tornadoData]);

  const tornadoTicks = useMemo(
    () => [-tornadoMaxAbs, -tornadoMaxAbs / 2, 0, tornadoMaxAbs / 2, tornadoMaxAbs],
    [tornadoMaxAbs],
  );

  return (
    <div className="mx-auto max-w-[1480px] px-4 md:px-8 py-6 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rise">
        <div>
          <Link
            href="/"
            data-testid="link-back-simulator-from-compare"
            className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground hover:text-accent mb-3"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to simulator
          </Link>
          <p className="eyebrow">Scenario planning / Side-by-side</p>
          <h1 className="display text-[34px] md:text-[44px] leading-[1.02] mt-2">
            Compare scenarios.
          </h1>
          <p className="mt-2.5 text-[14.5px] text-muted-foreground max-w-[64ch]">
            Select up to four saved scenarios to compare revenue, margins, price-driven churn risk, and 5x heavy-user exposure. Best values are highlighted in teal and worst in red.
          </p>
        </div>

        {/* Action + Editable price sensitivity control */}
        <div className="flex flex-wrap items-stretch gap-3">
          <button
            type="button"
            data-testid="button-header-write-memo"
            disabled={evaluated.length === 0}
            onClick={() => {
              document
                .getElementById("decision-memo-section")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
              memoTriggerRef.current?.();
            }}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-primary text-primary-foreground text-[13px] font-medium hover:opacity-90 disabled:opacity-50 transition-opacity shadow-[0_1px_0_hsl(40_18%_86%)]"
          >
            <Sparkles className="h-4 w-4" /> Write decision memo
          </button>

          <div className="rounded-xl border border-card-border bg-card px-4 py-3.5 shadow-[0_1px_0_hsl(40_18%_86%)] min-w-[260px]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="eyebrow flex items-center gap-1.5">
              Price sensitivity
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label="Explain price sensitivity"
                    className="text-muted-foreground/70 hover:text-accent transition-colors"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="left" className="max-w-[260px] text-xs leading-snug">
                  Elasticity multiplier for churn when effective price per task rises above Baseline. At 1.0, a 20% higher effective price lifts monthly churn by 20% relative.
                </TooltipContent>
              </Tooltip>
            </span>
            <span className="num text-[11px] text-muted-foreground">elasticity</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              data-testid="input-price-sensitivity-range"
              type="range"
              min={0}
              max={3}
              step={0.1}
              value={Math.min(3, Math.max(0, priceSensitivity))}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setPriceSensitivity(v);
                setSensitivityDraft(String(v));
              }}
              className="flex-1 accent-[hsl(var(--primary))]"
            />
            <span className="flex items-center h-8 w-20 rounded-md border border-input bg-background px-2 focus-within:border-accent">
              <input
                data-testid="input-price-sensitivity"
                type="number"
                inputMode="decimal"
                min={0}
                max={5}
                step={0.1}
                value={sensitivityDraft}
                onChange={(e) => {
                  setSensitivityDraft(e.target.value);
                  const n = parseFloat(e.target.value);
                  setPriceSensitivity(Number.isFinite(n) && n >= 0 ? n : 0);
                }}
                className="num w-full bg-transparent text-[13px] outline-none text-right"
              />
              <span className="num text-[11px] text-muted-foreground ml-1">x</span>
            </span>
          </div>
          </div>
        </div>
      </div>

      {/* Scenario picker */}
      <section className="rise rounded-xl border border-card-border bg-card p-5 shadow-[0_1px_0_hsl(40_18%_86%)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-accent" />
            <p className="eyebrow">Saved scenarios ({selectedIds.length} of {MAX_COMPARE} selected)</p>
          </div>
          <p className="text-[12px] text-muted-foreground">
            Click a scenario to toggle it in the comparison table below.
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-16 rounded-lg bg-muted/60 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
            {scenarios.map((scenario) => {
              const selected = selectedIds.includes(scenario.id);
              return (
                <div
                  key={scenario.id}
                  data-testid={`card-scenario-select-${scenario.id}`}
                  className={cn(
                    "group relative rounded-lg border p-3 transition-all cursor-pointer select-none",
                    selected
                      ? "border-primary bg-primary/[0.04] shadow-[0_1px_2px_hsl(222_47%_13%/.08)]"
                      : "border-border bg-background/60 hover:border-muted-foreground/40",
                  )}
                  onClick={() => toggleSelect(scenario.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "h-4 w-4 rounded flex items-center justify-center shrink-0 border transition-colors",
                          selected
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-input bg-card",
                        )}
                      >
                        {selected && <Check className="h-3 w-3" />}
                      </span>
                      <p className="text-[13px] font-medium leading-snug truncate" title={scenario.name}>
                        {scenario.name}
                      </p>
                    </div>
                    {!scenario.isPreset && (
                      <button
                        type="button"
                        aria-label={`Delete ${scenario.name}`}
                        data-testid={`button-delete-scenario-${scenario.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(scenario);
                        }}
                        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all p-0.5"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {scenario.description && (
                    <p className="mt-1.5 text-[11.5px] text-muted-foreground line-clamp-2 pl-6">
                      {scenario.description}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Side-by-side comparison table */}
      <section className="rise rounded-xl border border-card-border bg-card shadow-[0_1px_0_hsl(40_18%_86%),0_12px_32px_-24px_hsl(222_47%_13%/.25)] overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 px-5 md:px-6 pt-5 pb-4 border-b border-border">
          <div>
            <p className="eyebrow">Side-by-side ledger</p>
            <h2 className="display text-[22px] leading-tight mt-1">Scenario comparison</h2>
          </div>
          <div className="flex items-center gap-3 text-[11.5px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[hsl(166_62%_30%/0.18)] border border-[hsl(166_62%_30%/0.5)]" />
              Best in row
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[hsl(4_72%_47%/0.14)] border border-[hsl(4_72%_47%/0.45)]" />
              Worst in row
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px]" data-testid="table-compare-scenarios">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="px-5 py-3.5 text-left text-[10.5px] uppercase tracking-[0.12em] font-semibold text-muted-foreground w-[240px]">
                  Metric
                </th>
                {evaluated.map((item) => (
                  <th
                    key={item.scenario.id}
                    className="px-5 py-3.5 text-right align-bottom min-w-[165px]"
                  >
                    <p className="text-[13.5px] font-semibold text-foreground leading-snug">
                      {item.scenario.name}
                    </p>
                    <Link
                      href="/"
                      onClick={() => loadInputs(item.inputs, item.scenario.name)}
                      className="inline-block mt-1 text-[11px] font-normal text-accent hover:underline"
                    >
                      Open in simulator
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Monthly Revenue */}
              <CompareRow
                label="Monthly revenue"
                sub="Subscriptions + overage"
                bw={revBW}
                cells={evaluated.map((e) => ({
                  primary: fmtMoney(e.sim.summary.monthlyRevenue),
                  secondary:
                    e.sim.summary.overageRevenue > 0
                      ? `${fmtMoney(e.sim.summary.overageRevenue)} overage`
                      : "All subscriptions",
                }))}
              />

              {/* Gross Margin % */}
              <CompareRow
                label="Gross margin %"
                sub="Revenue minus COGS"
                bw={gmPctBW}
                cells={evaluated.map((e) => ({
                  primary: fmtPct(e.sim.summary.grossMarginPct),
                  secondary: fmtMoney(e.sim.summary.grossMargin),
                  isNeg: e.sim.summary.grossMargin < 0,
                }))}
              />

              {/* Contribution Margin */}
              <CompareRow
                label="Contribution margin"
                sub="After payment fees & support"
                bw={cmBW}
                cells={evaluated.map((e) => ({
                  primary: fmtMoney(e.sim.summary.contributionMargin),
                  secondary: fmtPct(e.sim.summary.contributionMarginPct),
                  isNeg: e.sim.summary.contributionMargin < 0,
                }))}
              />

              {/* Users at risk of churn */}
              <CompareRow
                label="Users at risk of churn"
                sub={`Price-driven lift (${priceSensitivity.toFixed(1)}x sensitivity)`}
                bw={churnRiskBW}
                cells={evaluated.map((e) => ({
                  primary:
                    e.churn.additionalUsersAtRisk > 0
                      ? `+${fmtInt(e.churn.additionalUsersAtRisk)} / mo`
                      : "0 / mo",
                  secondary: `${fmtInt(e.churn.totalEstimatedChurnUsers)} total paid churn`,
                  isNeg: e.churn.additionalUsersAtRisk > 0,
                }))}
              />

              {/* Divider for Heavy User Margin by Plan */}
              <tr className="bg-muted/35 border-y border-border">
                <td
                  colSpan={evaluated.length + 1}
                  className="px-5 py-2 text-[10.5px] uppercase tracking-[0.14em] font-semibold text-muted-foreground"
                >
                  5x Heavy-user gross margin by plan (per user / mo)
                </td>
              </tr>

              {PLAN_ORDER.map((planId) => {
                const planName = DEFAULT_INPUTS.plans[planId].name;
                return (
                  <CompareRow
                    key={planId}
                    label={
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: PLAN_COLORS[planId] }}
                        />
                        {planName} heavy user (5x)
                      </span>
                    }
                    sub="Gross margin · Contribution"
                    bw={heavyBWByPlan[planId]}
                    cells={evaluated.map((e) => {
                      const h = e.sim.heavyUsers.find((u) => u.planId === planId)!;
                      return {
                        primary: fmtMoney(h.grossMargin, false),
                        secondary: `CM ${fmtMoney(h.contributionMargin, false)}`,
                        isNeg: h.isNegativeGrossMargin || h.isNegativeContributionMargin,
                      };
                    })}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Executive Decision Memo */}
      <DecisionMemoPanel
        evaluated={evaluated}
        priceSensitivity={priceSensitivity}
        triggerRef={memoTriggerRef}
      />

      {/* Sensitivity (Tornado) Chart */}
      <section className="rise rounded-xl border border-card-border bg-card shadow-[0_1px_0_hsl(40_18%_86%),0_12px_32px_-24px_hsl(222_47%_13%/.25)]">
        <div className="flex flex-wrap items-end justify-between gap-4 px-5 md:px-6 pt-5 pb-4 border-b border-border">
          <div>
            <p className="eyebrow">One-at-a-time sensitivity (±20%)</p>
            <h2 className="display text-[22px] leading-tight mt-1">
              Gross margin tornado chart
            </h2>
            <p className="text-[12.5px] text-muted-foreground mt-1">
              Each key input is moved by −20% and +20% around the selected scenario, ranked from largest gross-margin swing at the top.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <label htmlFor="tornado-scenario-select" className="eyebrow">
              Scenario
            </label>
            <select
              id="tornado-scenario-select"
              data-testid="select-tornado-scenario"
              value={tornadoScenario?.id ?? ""}
              onChange={(e) => setTornadoScenarioId(Number(e.target.value))}
              className="h-9 rounded-md border border-input bg-background px-3 text-[13px] font-medium text-foreground outline-none focus:border-accent"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-5 md:p-6">
          {tornadoScenario && tornadoData.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-[12px]">
                <p className="num text-muted-foreground">
                  Base gross margin for{" "}
                  <span className="font-semibold text-foreground">{tornadoScenario.name}</span>:{" "}
                  <span className="font-semibold text-foreground">
                    {fmtMoney(tornadoData[0].baseGrossMargin)}
                  </span>{" "}
                  / mo
                </p>
                <div className="flex items-center gap-4 text-[11.5px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[hsl(222_52%_22%)]" />
                    Input +20%
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[hsl(24_72%_52%)]" />
                    Input −20%
                  </span>
                </div>
              </div>

              <div className="h-[380px] w-full" data-testid="chart-tornado-sensitivity">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={tornadoData}
                    layout="vertical"
                    margin={{ top: 8, right: 28, left: 16, bottom: 8 }}
                    barGap={-14}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      horizontal={false}
                      stroke="hsl(40 16% 88%)"
                    />
                    <XAxis
                      type="number"
                      domain={[-tornadoMaxAbs, tornadoMaxAbs]}
                      ticks={tornadoTicks}
                      tickFormatter={(v: number) => (v === 0 ? "$0" : fmtSignedMoney(v))}
                      tick={{ fontSize: 11, fill: "hsl(222 14% 44%)", fontFamily: "Geist Mono, monospace" }}
                      axisLine={{ stroke: "hsl(40 16% 84%)" }}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={175}
                      tick={{ fontSize: 12, fill: "hsl(222 47% 13%)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine x={0} stroke="hsl(222 47% 13%)" strokeWidth={1.25} />
                    <RTooltip
                      cursor={{ fill: "hsl(40 24% 94% / 0.7)" }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="rounded-lg border border-border bg-card px-3.5 py-2.5 shadow-md text-[12px] space-y-1">
                            <p className="font-semibold text-foreground">{d.label}</p>
                            <p className="num text-muted-foreground">
                              Total swing: <span className="text-foreground font-medium">{fmtMoney(d.spread)}</span>
                            </p>
                            <p className="num">
                              <span className="text-[hsl(222_52%_22%)] font-medium">+20% input:</span>{" "}
                              {fmtSignedMoney(d.highDelta)} ({fmtMoney(d.highGrossMargin)})
                            </p>
                            <p className="num">
                              <span className="text-[hsl(24_72%_44%)] font-medium">−20% input:</span>{" "}
                              {fmtSignedMoney(d.lowDelta)} ({fmtMoney(d.lowGrossMargin)})
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="lowDelta"
                      name="Input −20%"
                      fill="hsl(24 72% 52%)"
                      barSize={14}
                      radius={[3, 3, 3, 3]}
                    />
                    <Bar
                      dataKey="highDelta"
                      name="Input +20%"
                      fill="hsl(222 52% 22%)"
                      barSize={14}
                      radius={[3, 3, 3, 3]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}

function CompareRow({
  label,
  sub,
  cells,
  bw,
}: {
  label: React.ReactNode;
  sub: string;
  cells: Array<{ primary: string; secondary?: string; isNeg?: boolean }>;
  bw: { bestIdx: Set<number>; worstIdx: Set<number> };
}) {
  return (
    <tr className="border-b border-border last:border-0 hover:bg-muted/25 transition-colors">
      <td className="px-5 py-3.5 text-left">
        <p className="text-[13.5px] font-medium text-foreground">{label}</p>
        <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>
      </td>
      {cells.map((cell, idx) => {
        const isBest = bw.bestIdx.has(idx);
        const isWorst = bw.worstIdx.has(idx);
        return (
          <td
            key={idx}
            className={cn(
              "px-5 py-3.5 text-right num align-middle transition-colors",
              isBest && "bg-[hsl(166_62%_30%/0.08)]",
              isWorst && "bg-[hsl(4_72%_47%/0.08)]",
            )}
          >
            <div className="inline-flex flex-col items-end">
              <div className="flex items-center gap-1.5">
                {isBest && (
                  <span className="text-[9.5px] uppercase tracking-[0.1em] font-semibold px-1.5 py-0.5 rounded bg-[hsl(166_62%_30%/0.16)] text-[hsl(166_62%_24%)]">
                    Best
                  </span>
                )}
                {isWorst && (
                  <span className="text-[9.5px] uppercase tracking-[0.1em] font-semibold px-1.5 py-0.5 rounded bg-[hsl(4_72%_47%/0.14)] text-destructive">
                    Worst
                  </span>
                )}
                <span
                  className={cn(
                    "text-[13.5px] font-medium",
                    cell.isNeg ? "text-destructive" : "text-foreground",
                  )}
                >
                  {cell.primary}
                </span>
              </div>
              {cell.secondary && (
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  {cell.secondary}
                </span>
              )}
            </div>
          </td>
        );
      })}
    </tr>
  );
}
