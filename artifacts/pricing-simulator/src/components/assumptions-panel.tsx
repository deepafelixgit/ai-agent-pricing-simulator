import { useEffect, useState, type ReactNode } from "react";
import { Info, RotateCcw, AlertTriangle, BookmarkPlus, Trash2, Check } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListScenarios,
  useCreateScenario,
  useDeleteScenario,
  getListScenariosQueryKey,
} from "@workspace/api-client-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { usePricing } from "@/hooks/use-pricing-inputs";
import { useToast } from "@/hooks/use-toast";
import {
  INPUT_TOOLTIPS,
  PLAN_ORDER,
  TASK_EFFORT_ORDER,
  hydratePricingInputs,
  type PlanId,
} from "@/lib/pricingModel";
import { cn } from "@/lib/utils";

function Hint({ text }: { text: string }) {
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        <button type="button" aria-label="Explain input" className="text-muted-foreground/70 hover:text-accent transition-colors">
          <Info className="h-3 w-3" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="left" className="max-w-[240px] text-xs leading-snug">{text}</TooltipContent>
    </Tooltip>
  );
}

function NumField({
  label, value, onChange, tip, prefix, suffix, step = 1, testId, compact,
}: {
  label: string; value: number; onChange: (v: number) => void; tip?: string;
  prefix?: string; suffix?: string; step?: number; testId: string; compact?: boolean;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    if (Number(draft) !== value) setDraft(String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <label className={cn("block", compact ? "" : "")}>
      <span className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground mb-1">
        <span className="truncate">{label}</span>
        {tip && <Hint text={tip} />}
      </span>
      <span className="flex items-center h-8 rounded-md border border-input bg-card px-2 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 transition-all">
        {prefix && <span className="text-muted-foreground text-xs num mr-1">{prefix}</span>}
        <input
          data-testid={testId}
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = parseFloat(e.target.value);
            onChange(Number.isFinite(n) ? n : 0);
          }}
          className="num w-full min-w-0 bg-transparent text-[13px] outline-none text-foreground"
        />
        {suffix && <span className="text-muted-foreground text-xs num ml-1 shrink-0">{suffix}</span>}
      </span>
    </label>
  );
}

function Group({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="py-5 border-b border-border last:border-0">
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="eyebrow">{title}</h3>
        {note}
      </div>
      {children}
    </section>
  );
}

function Warn({ children, testId }: { children: ReactNode; testId: string }) {
  return (
    <span data-testid={testId} className="inline-flex items-center gap-1 text-[10.5px] text-[hsl(24_72%_42%)] font-medium">
      <AlertTriangle className="h-3 w-3" /> {children}
    </span>
  );
}

export function AssumptionsPanel() {
  const { inputs, update, loadInputs, reset, isDefault, result, activeScenarioName } = usePricing();
  const { data: scenarios = [] } = useListScenarios();
  const createScenario = useCreateScenario();
  const deleteScenario = useDeleteScenario();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [saveOpen, setSaveOpen] = useState(false);
  const [scenarioName, setScenarioName] = useState("");
  const [scenarioDesc, setScenarioDesc] = useState("");

  const g = inputs.global;
  const shareTotal = result.summary.userShareTotal;

  const handleSaveScenario = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = scenarioName.trim();
    if (!trimmed) return;

    createScenario.mutate(
      {
        data: {
          name: trimmed,
          description: scenarioDesc.trim(),
          inputs: inputs as unknown as Record<string, unknown>,
        },
      },
      {
        onSuccess: (created) => {
          queryClient.invalidateQueries({ queryKey: getListScenariosQueryKey() });
          loadInputs(hydratePricingInputs(created.inputs), created.name);
          setScenarioName("");
          setScenarioDesc("");
          setSaveOpen(false);
          toast({
            title: "Scenario saved",
            description: `"${created.name}" is saved to the database and available in Compare scenarios.`,
          });
        },
        onError: () => {
          toast({
            title: "Could not save scenario",
            description: "Please check the scenario name and try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="px-5 pb-6">
      <div className="flex items-center justify-between pt-5 pb-2 gap-2">
        <div className="min-w-0">
          <p className="display text-xl leading-none">Assumptions</p>
          <p className="text-[11px] text-muted-foreground mt-1 truncate">
            {activeScenarioName
              ? `Scenario: ${activeScenarioName}`
              : isDefault
                ? "Sample data"
                : "Edited, saved locally"}
          </p>
        </div>
        <button
          data-testid="button-reset"
          onClick={reset}
          disabled={isDefault}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md text-xs font-medium border border-border bg-card hover:border-accent hover:text-accent disabled:opacity-40 disabled:pointer-events-none transition-colors shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset to sample data
        </button>
      </div>

      <Group
        title="Saved scenarios"
        note={
          <button
            type="button"
            data-testid="button-toggle-save-scenario"
            onClick={() => setSaveOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            {saveOpen ? "Cancel" : "Save current"}
          </button>
        }
      >
        {saveOpen && (
          <form
            onSubmit={handleSaveScenario}
            data-testid="form-save-scenario"
            className="mb-3 rounded-lg border border-border bg-card p-3 space-y-2"
          >
            <input
              data-testid="input-scenario-name"
              type="text"
              required
              maxLength={120}
              placeholder="Scenario name (e.g. Pro $120 test)"
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-[12.5px] outline-none focus:border-accent"
            />
            <input
              data-testid="input-scenario-description"
              type="text"
              maxLength={400}
              placeholder="Optional short note"
              value={scenarioDesc}
              onChange={(e) => setScenarioDesc(e.target.value)}
              className="w-full h-8 rounded-md border border-input bg-background px-2.5 text-[12px] outline-none focus:border-accent"
            />
            <button
              type="submit"
              data-testid="button-confirm-save-scenario"
              disabled={createScenario.isPending || !scenarioName.trim()}
              className="w-full h-8 rounded-md bg-primary text-primary-foreground text-[12px] font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {createScenario.isPending ? "Saving..." : "Save scenario to database"}
            </button>
          </form>
        )}

        <div className="space-y-1.5 max-h-[190px] overflow-y-auto pr-0.5">
          {scenarios.map((scenario) => {
            const isActive = activeScenarioName === scenario.name;
            return (
              <div
                key={scenario.id}
                className={cn(
                  "group flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-[12px] transition-colors",
                  isActive
                    ? "border-primary bg-primary/[0.06] text-foreground font-medium"
                    : "border-border bg-card/70 hover:border-accent/50 text-foreground/90",
                )}
              >
                <button
                  type="button"
                  data-testid={`button-load-scenario-${scenario.id}`}
                  onClick={() => loadInputs(hydratePricingInputs(scenario.inputs), scenario.name)}
                  className="flex-1 min-w-0 text-left flex items-center gap-1.5 truncate"
                  title={scenario.description || scenario.name}
                >
                  {isActive && <Check className="h-3 w-3 text-primary shrink-0" />}
                  <span className="truncate">{scenario.name}</span>
                </button>
                {!scenario.isPreset && (
                  <button
                    type="button"
                    aria-label={`Delete ${scenario.name}`}
                    onClick={() =>
                      deleteScenario.mutate(
                        { id: scenario.id },
                        {
                          onSuccess: () => {
                            queryClient.invalidateQueries({ queryKey: getListScenariosQueryKey() });
                            toast({ title: "Scenario deleted", description: `Removed "${scenario.name}".` });
                          },
                        },
                      )
                    }
                    className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </Group>

      <Group title="Global business">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <NumField testId="input-total-users" label="Total users" value={g.totalUsers} step={10000} tip={INPUT_TOOLTIPS.totalUsers} onChange={(v) => update((d) => { d.global.totalUsers = v; })} />
          </div>
          <NumField testId="input-overage-buy-rate" label="Overage buy rate" suffix="%" value={g.overageBuyRate} tip={INPUT_TOOLTIPS.overageBuyRate} onChange={(v) => update((d) => { d.global.overageBuyRate = v; })} />
          <NumField testId="input-breakage-rate" label="Breakage" suffix="%" value={g.breakageRate} tip={INPUT_TOOLTIPS.breakageRate} onChange={(v) => update((d) => { d.global.breakageRate = v; })} />
          <NumField testId="input-conversion-rate" label="Free to paid" suffix="%/mo" step={0.1} value={g.freeToPaidConversionRate} tip={INPUT_TOOLTIPS.freeToPaidConversionRate} onChange={(v) => update((d) => { d.global.freeToPaidConversionRate = v; })} />
          <NumField testId="input-payment-fee" label="Payment fee" suffix="%" step={0.1} value={g.paymentProcessingFeeRate} tip={INPUT_TOOLTIPS.paymentProcessingFeeRate} onChange={(v) => update((d) => { d.global.paymentProcessingFeeRate = v; })} />
          <div className="col-span-2">
            <NumField testId="input-support-cost" label="Support cost per paid user" prefix="$" suffix="/mo" step={0.25} value={g.supportCostPerPaidUser} tip={INPUT_TOOLTIPS.supportCostPerPaidUser} onChange={(v) => update((d) => { d.global.supportCostPerPaidUser = v; })} />
          </div>
        </div>
      </Group>

      <Group title="Task effort levels">
        <div className="space-y-3">
          {TASK_EFFORT_ORDER.map((id) => {
            const t = inputs.taskEfforts[id];
            const margin = t.creditPrice > 0 ? (t.creditPrice - t.unitCost) / t.creditPrice : 0;
            return (
              <div key={id} className="grid grid-cols-[72px_1fr_1fr] gap-2 items-end">
                <div className="pb-1.5">
                  <p className="text-[13px] font-medium">{t.label}</p>
                  <p className={cn("num text-[10.5px]", margin < 0 ? "text-destructive" : "text-muted-foreground")}>{(margin * 100).toFixed(0)}% unit mgn</p>
                </div>
                <NumField testId={`input-credit-price-${id}`} label="Credit price" prefix="$" step={0.05} value={t.creditPrice} tip={INPUT_TOOLTIPS.creditPrice} onChange={(v) => update((d) => { d.taskEfforts[id].creditPrice = v; })} />
                <NumField testId={`input-unit-cost-${id}`} label="Unit cost" prefix="$" step={0.05} value={t.unitCost} tip={INPUT_TOOLTIPS.unitCost} onChange={(v) => update((d) => { d.taskEfforts[id].unitCost = v; })} />
              </div>
            );
          })}
        </div>
      </Group>

      <Group
        title="Plans"
        note={Math.abs(shareTotal - 100) > 0.01 ? <Warn testId="warn-user-share">Shares sum to {shareTotal.toFixed(1)}%, normalized</Warn> : <span className="num text-[10.5px] text-muted-foreground">shares 100%</span>}
      >
        <div className="space-y-3">
          {PLAN_ORDER.map((id) => <PlanEditor key={id} id={id} />)}
        </div>
      </Group>
    </div>
  );
}

function PlanEditor({ id }: { id: PlanId }) {
  const { inputs, update } = usePricing();
  const p = inputs.plans[id];
  const mixSum = p.taskMix.simple + p.taskMix.standard + p.taskMix.complex;
  const mixOff = Math.abs(mixSum - 100) > 0.01;
  return (
    <div className="rounded-lg border border-border bg-card/70 p-3.5" data-testid={`panel-plan-${id}`}>
      <div className="flex items-center justify-between mb-3">
        <p className="font-semibold text-[13.5px] flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: PLAN_COLORS[id] }} />
          {p.name}
        </p>
        <span className="num text-[11px] text-muted-foreground">${p.monthlyPrice}/mo</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <NumField testId={`input-price-${id}`} label="Monthly price" prefix="$" value={p.monthlyPrice} tip={INPUT_TOOLTIPS.monthlyPrice} onChange={(v) => update((d) => { d.plans[id].monthlyPrice = v; })} />
        <NumField testId={`input-credits-${id}`} label="Included credits" prefix="$" value={p.includedCredits} tip={INPUT_TOOLTIPS.includedCredits} onChange={(v) => update((d) => { d.plans[id].includedCredits = v; })} />
        <NumField testId={`input-share-${id}`} label="User share" suffix="%" step={0.5} value={p.userShare} tip={INPUT_TOOLTIPS.userShare} onChange={(v) => update((d) => { d.plans[id].userShare = v; })} />
        <NumField testId={`input-tasks-${id}`} label="Avg tasks / user" value={p.avgTasksPerUser} tip={INPUT_TOOLTIPS.avgTasksPerUser} onChange={(v) => update((d) => { d.plans[id].avgTasksPerUser = v; })} />
        <div className="col-span-2">
          <NumField testId={`input-churn-${id}`} label="Monthly churn" suffix="%" step={0.1} value={p.monthlyChurnRate} tip={INPUT_TOOLTIPS.monthlyChurnRate} onChange={(v) => update((d) => { d.plans[id].monthlyChurnRate = v; })} />
        </div>
      </div>
      <div className="mt-3 pt-3 border-t border-dashed border-border">
        <div className="flex items-center justify-between mb-1.5">
          <span className="flex items-center gap-1.5 text-[11.5px] text-muted-foreground">Task mix <Hint text={INPUT_TOOLTIPS.taskMix} /></span>
          {mixOff ? <Warn testId={`warn-mix-${id}`}>{mixSum.toFixed(0)}%, normalized</Warn> : <span className="num text-[10.5px] text-muted-foreground">100%</span>}
        </div>
        <div className="flex h-1.5 rounded-full overflow-hidden bg-muted mb-2">
          {TASK_EFFORT_ORDER.map((e, i) => (
            <div key={e} className="transition-all duration-300" style={{ width: `${mixSum > 0 ? (p.taskMix[e] / mixSum) * 100 : 33.3}%`, background: ["hsl(var(--chart-3))", "hsl(var(--chart-4))", "hsl(var(--chart-2))"][i] }} />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {TASK_EFFORT_ORDER.map((e) => (
            <NumField key={e} testId={`input-mix-${id}-${e}`} label={inputs.taskEfforts[e].label} suffix="%" value={p.taskMix[e]} onChange={(v) => update((d) => { d.plans[id].taskMix[e] = v; })} />
          ))}
        </div>
      </div>
    </div>
  );
}

export const PLAN_COLORS: Record<PlanId, string> = {
  free: "hsl(222 12% 62%)",
  core: "hsl(214 70% 52%)",
  pro: "hsl(222 52% 22%)",
  enterprise: "hsl(24 72% 52%)",
};
