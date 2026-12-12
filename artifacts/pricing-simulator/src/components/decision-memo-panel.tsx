import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Pencil,
  Save,
  Sparkles,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGenerateDecisionMemo,
  useUpdateScenario,
  getListScenariosQueryKey,
  type Scenario,
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import {
  verifyMemoNumbers,
  type MemoNumericAudit,
  type MemoScenarioInput,
} from "@/lib/memoAudit";
import { exportDecisionMemoPdf } from "@/lib/exportMemoPdf";
import type { ChurnRiskEstimate, PricingInputs, SimulationResult } from "@/lib/pricingModel";
import { cn } from "@/lib/utils";

export interface ComparableScenarioForMemo {
  scenario: Scenario;
  inputs: PricingInputs;
  sim: SimulationResult;
  churn: ChurnRiskEstimate;
}

function toMemoPayload(items: ComparableScenarioForMemo[]): MemoScenarioInput[] {
  return items.map(({ scenario, inputs, sim, churn }) => ({
    id: scenario.id,
    name: scenario.name,
    description: scenario.description,
    metrics: {
      totalUsers: Math.round(sim.summary.totalUsers),
      paidUsers: Math.round(sim.summary.paidUsers),
      freeUsers: Math.round(sim.summary.freeUsers),
      monthlyRevenue: Number(sim.summary.monthlyRevenue.toFixed(2)),
      subscriptionRevenue: Number(sim.summary.subscriptionRevenue.toFixed(2)),
      overageRevenue: Number(sim.summary.overageRevenue.toFixed(2)),
      totalCogs: Number(sim.summary.totalCogs.toFixed(2)),
      grossMargin: Number(sim.summary.grossMargin.toFixed(2)),
      grossMarginPct: Number((sim.summary.grossMarginPct * 100).toFixed(1)),
      paymentProcessingFees: Number(sim.summary.paymentProcessingFees.toFixed(2)),
      supportCosts: Number(sim.summary.supportCosts.toFixed(2)),
      contributionMargin: Number(sim.summary.contributionMargin.toFixed(2)),
      contributionMarginPct: Number((sim.summary.contributionMarginPct * 100).toFixed(1)),
      additionalUsersAtRiskOfChurn: Math.round(churn.additionalUsersAtRisk),
      totalEstimatedMonthlyPaidChurn: Math.round(churn.totalEstimatedChurnUsers),
      monthlyNewPaidUsers: Math.round(sim.summary.monthlyNewPaidUsers),
      netMonthlyPaidUserChange: Math.round(sim.summary.netMonthlyPaidUserChange),
    },
    heavyUsers: sim.heavyUsers.map((h) => ({
      planId: h.planId,
      planName: h.planName,
      heavyTasksPerMonth: Number(h.heavyTasks.toFixed(1)),
      revenue: Number(h.revenue.toFixed(2)),
      cogs: Number(h.cogs.toFixed(2)),
      grossMargin: Number(h.grossMargin.toFixed(2)),
      grossMarginPct:
        h.grossMarginPct !== null ? Number((h.grossMarginPct * 100).toFixed(1)) : null,
      contributionMargin: Number(h.contributionMargin.toFixed(2)),
      contributionMarginPct:
        h.contributionMarginPct !== null
          ? Number((h.contributionMarginPct * 100).toFixed(1))
          : null,
    })),
    assumptions: {
      totalUsers: inputs.global.totalUsers,
      overageBuyRatePct: inputs.global.overageBuyRate,
      breakageRatePct: inputs.global.breakageRate,
      freeToPaidConversionRatePct: inputs.global.freeToPaidConversionRate,
      paymentProcessingFeeRatePct: inputs.global.paymentProcessingFeeRate,
      supportCostPerPaidUser: inputs.global.supportCostPerPaidUser,
      taskEfforts: {
        simple: {
          creditPrice: inputs.taskEfforts.simple.creditPrice,
          unitCost: inputs.taskEfforts.simple.unitCost,
        },
        standard: {
          creditPrice: inputs.taskEfforts.standard.creditPrice,
          unitCost: inputs.taskEfforts.standard.unitCost,
        },
        complex: {
          creditPrice: inputs.taskEfforts.complex.creditPrice,
          unitCost: inputs.taskEfforts.complex.unitCost,
        },
      },
      plans: Object.fromEntries(
        Object.entries(inputs.plans).map(([id, p]) => [
          id,
          {
            monthlyPrice: p.monthlyPrice,
            includedCredits: p.includedCredits,
            userSharePct: p.userShare,
            avgTasksPerUser: p.avgTasksPerUser,
            monthlyChurnRatePct: p.monthlyChurnRate,
          },
        ]),
      ),
    },
  }));
}

export function DecisionMemoPanel({
  evaluated,
  priceSensitivity,
  triggerRef,
}: {
  evaluated: ComparableScenarioForMemo[];
  priceSensitivity: number;
  triggerRef?: React.MutableRefObject<(() => void) | null>;
}) {
  const generateMemo = useGenerateDecisionMemo();
  const updateScenario = useUpdateScenario();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [memoText, setMemoText] = useState("");
  const [mode, setMode] = useState<"edit" | "preview">("preview");
  const [targetScenarioId, setTargetScenarioId] = useState<number | null>(null);
  const [lastModel, setLastModel] = useState<string | null>(null);
  const [serverAudit, setServerAudit] = useState<MemoNumericAudit | null>(null);

  const payloadScenarios = useMemo(() => toMemoPayload(evaluated), [evaluated]);

  // Keep targetScenarioId pointing to one of the currently selected scenarios
  useEffect(() => {
    if (evaluated.length === 0) return;
    setTargetScenarioId((prev) => {
      if (prev !== null && evaluated.some((e) => e.scenario.id === prev)) return prev;
      const nonBaseline = evaluated.find(
        (e) => e.scenario.name.toLowerCase() !== "baseline",
      );
      return (nonBaseline ?? evaluated[0]).scenario.id;
    });
  }, [evaluated]);

  // Live audit recomputed whenever memoText or selected scenarios change
  const liveAudit: MemoNumericAudit | null = useMemo(() => {
    if (!memoText.trim()) return serverAudit;
    return verifyMemoNumbers(memoText, payloadScenarios, priceSensitivity);
  }, [memoText, payloadScenarios, priceSensitivity, serverAudit]);

  const savedMemos = useMemo(
    () => evaluated.filter((e) => e.scenario.decisionMemo?.trim().length > 0),
    [evaluated],
  );

  const handleGenerate = () => {
    if (evaluated.length === 0 || generateMemo.isPending) return;
    generateMemo.mutate(
      {
        data: {
          priceSensitivity,
          scenarios: payloadScenarios,
        },
      },
      {
        onSuccess: (res) => {
          setMemoText(res.memo);
          setServerAudit(res.audit);
          setLastModel(res.model);
          setMode("preview");
          toast({
            title: "Decision memo drafted",
            description:
              res.audit.flaggedNumbers.length === 0
                ? `All ${res.audit.totalNumbersChecked} numbers verified against model outputs.`
                : `${res.audit.flaggedNumbers.length} number(s) flagged for review against model outputs.`,
          });
        },
        onError: () => {
          toast({
            title: "Could not draft decision memo",
            description: "Please try again in a moment.",
            variant: "destructive",
          });
        },
      },
    );
  };

  useEffect(() => {
    if (triggerRef) {
      triggerRef.current = handleGenerate;
    }
  });

  const handleSaveToScenario = () => {
    if (!targetScenarioId || !memoText.trim()) return;
    const target = evaluated.find((e) => e.scenario.id === targetScenarioId)?.scenario;
    updateScenario.mutate(
      {
        id: targetScenarioId,
        data: { decisionMemo: memoText },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListScenariosQueryKey() });
          toast({
            title: "Memo saved with scenario",
            description: target
              ? `Saved to "${target.name}" in the database.`
              : "Saved to the database.",
          });
        },
        onError: () => {
          toast({
            title: "Could not save memo",
            description: "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  const handleExportPdf = () => {
    if (!memoText.trim()) return;
    const target = evaluated.find((e) => e.scenario.id === targetScenarioId)?.scenario;
    exportDecisionMemoPdf({
      memoText,
      scenarioNames: evaluated.map((e) => e.scenario.name),
      savedToName: target?.name,
    });
  };

  return (
    <section
      id="decision-memo-section"
      className="rise rounded-xl border border-card-border bg-card shadow-[0_1px_0_hsl(40_18%_86%),0_12px_32px_-24px_hsl(222_47%_13%/.25)] overflow-hidden"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 px-5 md:px-6 pt-5 pb-4 border-b border-border">
        <div>
          <p className="eyebrow">Executive brief / Replit AI Integrations</p>
          <h2 className="display text-[22px] leading-tight mt-1">Decision memo</h2>
          <p className="text-[12.5px] text-muted-foreground mt-1">
            Drafts a one-page boardroom memo strictly grounded in the model outputs above, checks every figure automatically, and lets you edit, save, and export to PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="button-write-decision-memo"
            onClick={handleGenerate}
            disabled={generateMemo.isPending || evaluated.length === 0}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-primary text-primary-foreground text-[13px] font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {generateMemo.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Drafting memo...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />{" "}
                {memoText ? "Redraft decision memo" : "Write decision memo"}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Saved memos quick-load strip */}
      {savedMemos.length > 0 && (
        <div className="px-5 md:px-6 py-2.5 bg-muted/30 border-b border-border flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-muted-foreground font-medium">Saved memos:</span>
          {savedMemos.map(({ scenario }) => (
            <button
              key={scenario.id}
              type="button"
              data-testid={`button-load-saved-memo-${scenario.id}`}
              onClick={() => {
                setMemoText(scenario.decisionMemo);
                setTargetScenarioId(scenario.id);
                setMode("preview");
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-border bg-card hover:border-accent text-foreground transition-colors"
            >
              <FileText className="h-3 w-3 text-accent" />
              {scenario.name}
            </button>
          ))}
        </div>
      )}

      <div className="p-5 md:p-6">
        {!memoText && !generateMemo.isPending ? (
          <div className="rounded-lg border border-dashed border-input bg-background/50 px-6 py-10 text-center">
            <FileText className="h-7 w-7 mx-auto text-muted-foreground/60 mb-2.5" />
            <p className="text-[14px] font-medium text-foreground">
              No decision memo drafted yet
            </p>
            <p className="text-[12.5px] text-muted-foreground mt-1 max-w-[54ch] mx-auto">
              Click{" "}
              <span className="font-medium text-foreground">Write decision memo</span> to
              compare the {evaluated.length} selected scenario
              {evaluated.length === 1 ? "" : "s"} in a one-page executive brief with
              automated number verification.
            </p>
          </div>
        ) : generateMemo.isPending && !memoText ? (
          <div className="rounded-lg border border-border bg-background/60 px-6 py-12 text-center space-y-2.5">
            <Loader2 className="h-6 w-6 mx-auto animate-spin text-primary" />
            <p className="text-[13.5px] font-medium text-foreground">
              Drafting one-page memo and auditing every number...
            </p>
            <p className="text-[12px] text-muted-foreground">
              Comparing {evaluated.map((e) => e.scenario.name).join(", ")}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Numeric Fact-Check Audit Banner */}
            {liveAudit && (
              <div
                data-testid="memo-numeric-audit"
                className={cn(
                  "rounded-lg border px-4 py-3 text-[12.5px]",
                  liveAudit.flaggedNumbers.length === 0
                    ? "border-[hsl(166_62%_30%/0.35)] bg-[hsl(166_62%_30%/0.06)]"
                    : "border-destructive/40 bg-destructive/[0.06]",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-medium">
                    {liveAudit.flaggedNumbers.length === 0 ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-[hsl(166_62%_28%)] shrink-0" />
                        <span className="text-[hsl(166_62%_22%)]">
                          All {liveAudit.totalNumbersChecked} numbers verified against model outputs
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                        <span className="text-destructive">
                          {liveAudit.flaggedNumbers.length} of {liveAudit.totalNumbersChecked} number
                          {liveAudit.flaggedNumbers.length === 1 ? "" : "s"} did not match model outputs
                        </span>
                      </>
                    )}
                  </div>
                  {lastModel && (
                    <span className="num text-[11px] text-muted-foreground">
                      Model: {lastModel}
                    </span>
                  )}
                </div>

                {liveAudit.flaggedNumbers.length > 0 && (
                  <ul className="mt-2.5 space-y-1.5 border-t border-destructive/20 pt-2.5">
                    {liveAudit.flaggedNumbers.map((flag, i) => (
                      <li
                        key={`${flag.token}-${i}`}
                        data-testid={`flagged-number-${i}`}
                        className="flex flex-wrap items-baseline gap-2 text-[12px]"
                      >
                        <span className="num font-semibold px-1.5 py-0.5 rounded bg-destructive/15 text-destructive">
                          {flag.token}
                        </span>
                        <span className="text-muted-foreground">{flag.context}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Toolbar: Edit/Preview toggle, Save with scenario, Export PDF */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center rounded-lg bg-muted p-0.5">
                <button
                  type="button"
                  data-testid="button-memo-mode-preview"
                  onClick={() => setMode("preview")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 h-8 rounded-md text-[12px] font-medium transition-all",
                    mode === "preview"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Eye className="h-3.5 w-3.5" /> Preview
                </button>
                <button
                  type="button"
                  data-testid="button-memo-mode-edit"
                  onClick={() => setMode("edit")}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 h-8 rounded-md text-[12px] font-medium transition-all",
                    mode === "edit"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit memo
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Save memo to scenario"
                  data-testid="select-memo-target-scenario"
                  value={targetScenarioId ?? ""}
                  onChange={(e) => setTargetScenarioId(Number(e.target.value))}
                  className="h-8 rounded-md border border-input bg-background px-2.5 text-[12px] text-foreground outline-none focus:border-accent max-w-[220px]"
                >
                  {evaluated.map(({ scenario }) => (
                    <option key={scenario.id} value={scenario.id}>
                      Save to: {scenario.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  data-testid="button-save-memo"
                  onClick={handleSaveToScenario}
                  disabled={updateScenario.isPending || !targetScenarioId}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card hover:border-accent hover:text-accent text-[12px] font-medium disabled:opacity-50 transition-colors"
                >
                  <Save className="h-3.5 w-3.5" />
                  {updateScenario.isPending ? "Saving..." : "Save with scenario"}
                </button>

                <button
                  type="button"
                  data-testid="button-export-memo-pdf"
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-primary-foreground text-[12px] font-medium hover:opacity-90 transition-opacity"
                >
                  <Download className="h-3.5 w-3.5" /> Export PDF
                </button>
              </div>
            </div>

            {/* Memo Editor / Formatted Executive Preview */}
            {mode === "edit" ? (
              <textarea
                data-testid="textarea-decision-memo"
                value={memoText}
                onChange={(e) => setMemoText(e.target.value)}
                rows={22}
                className="w-full rounded-lg border border-input bg-background p-4 text-[13.5px] leading-relaxed text-foreground font-mono outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 resize-y"
              />
            ) : (
              <div
                data-testid="preview-decision-memo"
                className="rounded-lg border border-border bg-background/70 px-6 md:px-8 py-6 space-y-3"
              >
                <div className="border-b border-border pb-3 mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="eyebrow">Vector Build · Executive Decision Memo</p>
                    <p className="text-[12px] text-muted-foreground mt-0.5">
                      Comparing: {evaluated.map((e) => e.scenario.name).join(" · ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode("edit")}
                    className="text-[11.5px] text-accent hover:underline"
                  >
                    Click to edit text
                  </button>
                </div>

                <MemoMarkdownRenderer text={memoText} />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function MemoMarkdownRenderer({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let bulletBuffer: string[] = [];

  const flushBullets = (keyPrefix: string) => {
    if (bulletBuffer.length === 0) return;
    blocks.push(
      <ul key={keyPrefix} className="list-disc pl-5 space-y-1.5 text-[14px] leading-relaxed text-foreground/90">
        {bulletBuffer.map((item, i) => (
          <li key={i}>{renderInlineBold(item)}</li>
        ))}
      </ul>,
    );
    bulletBuffer = [];
  };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      flushBullets(`b-${idx}`);
      return;
    }

    if (/^#{1,3}\s+/.test(line)) {
      flushBullets(`b-${idx}`);
      const heading = line.replace(/^#{1,3}\s+/, "").replace(/\*\*/g, "");
      blocks.push(
        <h3
          key={`h-${idx}`}
          className="display text-[19px] text-foreground pt-3 first:pt-0 leading-snug"
        >
          {heading}
        </h3>,
      );
      return;
    }

    if (/^[-*•]\s+/.test(line)) {
      bulletBuffer.push(line.replace(/^[-*•]\s+/, ""));
      return;
    }

    flushBullets(`b-${idx}`);
    blocks.push(
      <p key={`p-${idx}`} className="text-[14px] leading-relaxed text-foreground/90">
        {renderInlineBold(line)}
      </p>,
    );
  });

  flushBullets("b-end");
  return <div className="space-y-2.5">{blocks}</div>;
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}
