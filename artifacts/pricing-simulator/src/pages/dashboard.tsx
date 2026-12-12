import { type ReactNode } from "react";
import { SlidersHorizontal, ArrowDownRight, ArrowUpRight, AlertOctagon } from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, ReferenceLine, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis,
} from "recharts";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AssumptionsPanel, PLAN_COLORS } from "@/components/assumptions-panel";
import { usePricing } from "@/hooks/use-pricing-inputs";
import { fmtBreakEven, fmtCompactInt, fmtInt, fmtMoney, fmtPct } from "@/lib/format";
import { cn } from "@/lib/utils";

function Num({ children, className }: { children: string; className?: string }) {
  return <span key={children} className={cn("num tick", className)}>{children}</span>;
}

function Metric({ label, value, sub, tone, testId, hero }: { label: string; value: string; sub: ReactNode; tone?: "neg" | "pos"; testId: string; hero?: boolean }) {
  return (
    <div className={cn("p-5 md:p-6 flex flex-col justify-between min-h-[132px]", hero && "bg-primary text-primary-foreground rounded-xl")}>
      <p className={cn("eyebrow", hero && "text-primary-foreground/60")}>{label}</p>
      <p data-testid={testId} className={cn("mt-3 text-[28px] md:text-[32px] font-medium leading-none tracking-tight", tone === "neg" && "text-destructive")}>
        <Num>{value}</Num>
      </p>
      <div className={cn("mt-2.5 text-[12px]", hero ? "text-primary-foreground/70" : "text-muted-foreground")}>{sub}</div>
    </div>
  );
}

function Section({ title, kicker, children, right }: { title: string; kicker: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rise rounded-xl border border-card-border bg-card shadow-[0_1px_0_hsl(40_18%_86%),0_12px_32px_-24px_hsl(222_47%_13%/.25)]">
      <div className="flex flex-wrap items-end justify-between gap-2 px-5 md:px-6 pt-5 pb-4 border-b border-border">
        <div>
          <p className="eyebrow">{kicker}</p>
          <h2 className="display text-[22px] leading-tight mt-1">{title}</h2>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

const th = "px-4 md:px-5 py-2.5 text-[10.5px] uppercase tracking-[0.12em] font-semibold text-muted-foreground text-right whitespace-nowrap";
const td = "px-4 md:px-5 py-3 text-right num text-[13px] whitespace-nowrap";

export default function Dashboard() {
  const { result, inputs } = usePricing();
  const s = result.summary;
  const net = s.netMonthlyPaidUserChange;

  const chartData = result.plans.map((p) => ({
    name: p.name,
    id: p.id,
    Revenue: Math.round(p.totalRevenue),
    COGS: Math.round(p.totalCogs),
    gm: p.grossMarginPct === null ? (p.totalCogs > 0 ? -100 : 0) : +(p.grossMarginPct * 100).toFixed(1),
    noRevenue: p.grossMarginPct === null,
  }));

  return (
    <div className="mx-auto max-w-[1480px] px-4 md:px-8 lg:grid lg:grid-cols-[1fr_380px] lg:gap-8">
      <div className="min-w-0 py-6 md:py-10 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 rise">
          <div>
            <p className="eyebrow">Monthly run-rate / {fmtCompactInt(s.totalUsers)} users</p>
            <h1 className="display text-[34px] md:text-[44px] leading-[1.02] mt-2 max-w-[18ch]">What this price sheet earns, and where it bleeds.</h1>
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <button data-testid="button-open-assumptions" className="lg:hidden inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-[13px] font-medium">
                <SlidersHorizontal className="h-4 w-4" /> Edit assumptions
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="w-full sm:max-w-[420px] p-0 overflow-y-auto bg-background">
              <SheetTitle className="sr-only">Assumptions</SheetTitle>
              <AssumptionsPanel />
            </SheetContent>
          </Sheet>
        </div>

        {/* Summary */}
        <div className="rise grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px rounded-xl overflow-hidden border border-card-border bg-border">
          <div className="bg-card p-1.5"><Metric hero testId="text-monthly-revenue" label="Monthly revenue" value={fmtMoney(s.monthlyRevenue)}
            sub={<span className="num">{fmtMoney(s.subscriptionRevenue)} subs + {fmtMoney(s.overageRevenue)} overage</span>} /></div>
          <div className="bg-card"><Metric testId="text-cogs" label="Cost of goods sold" value={fmtMoney(s.totalCogs)}
            sub={<span className="num">{fmtPct(s.monthlyRevenue > 0 ? s.totalCogs / s.monthlyRevenue : 0)} of revenue</span>} /></div>
          <div className="bg-card"><Metric testId="text-gross-margin" label="Gross margin" value={fmtMoney(s.grossMargin)} tone={s.grossMargin < 0 ? "neg" : undefined}
            sub={<MarginBar pct={s.grossMarginPct} />} /></div>
          <div className="bg-card"><Metric testId="text-contribution-margin" label="Contribution margin" value={fmtMoney(s.contributionMargin)} tone={s.contributionMargin < 0 ? "neg" : undefined}
            sub={<div><MarginBar pct={s.contributionMarginPct} /><p className="num mt-1 text-[11px]">after {fmtMoney(s.paymentProcessingFees)} fees, {fmtMoney(s.supportCosts)} support</p></div>} /></div>
        </div>

        {/* Net movement */}
        <div className="rise grid grid-cols-1 md:grid-cols-[1.2fr_1fr_1fr_1fr] gap-px rounded-xl overflow-hidden border border-card-border bg-border">
          <div className="bg-card p-5">
            <p className="eyebrow">Paid base, net monthly movement</p>
            <p data-testid="text-net-paid-change" className={cn("mt-2 text-[28px] font-medium flex items-center gap-2", net < 0 ? "text-destructive" : "text-[hsl(var(--chart-3))]")}>
              {net < 0 ? <ArrowDownRight className="h-6 w-6" /> : <ArrowUpRight className="h-6 w-6" />}
              <Num>{`${net >= 0 ? "+" : ""}${fmtInt(net)}`}</Num>
            </p>
          </div>
          <Mini label="Free-to-paid conversions" value={`+${fmtInt(s.monthlyNewPaidUsers)}`} testId="text-conversions" />
          <Mini label="Paid churn" value={`-${fmtInt(s.monthlyChurnedPaidUsers)}`} testId="text-churn" />
          <Mini label="Blended paid churn" value={fmtPct(s.blendedPaidChurnRate, 2)} testId="text-blended-churn" sub={`${fmtCompactInt(s.paidUsers)} paid users`} />
        </div>

        {/* Plan table */}
        <Section kicker="By plan" title="Plan breakdown">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead><tr className="border-b border-border">
                <th className={cn(th, "text-left")}>Plan</th><th className={th}>Users</th><th className={th}>Revenue</th><th className={th}>Cost (COGS)</th><th className={th}>Gross margin</th><th className={th}>Break-even usage</th>
              </tr></thead>
              <tbody>
                {result.plans.map((p) => {
                  const neg = p.grossMargin < 0;
                  return (
                    <tr key={p.id} data-testid={`row-plan-${p.id}`} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                      <td className="px-4 md:px-5 py-3 text-left">
                        <span className="flex items-center gap-2 text-[13.5px] font-medium"><span className="h-2 w-2 rounded-full" style={{ background: PLAN_COLORS[p.id] }} />{p.name}</span>
                        <span className="num text-[11px] text-muted-foreground">{fmtPct(p.normalizedUserShare)} of base</span>
                      </td>
                      <td className={td}><Num>{fmtCompactInt(p.users)}</Num></td>
                      <td className={td}><Num>{fmtMoney(p.totalRevenue)}</Num></td>
                      <td className={td}><Num>{fmtMoney(p.totalCogs)}</Num></td>
                      <td className={cn(td, neg && "text-destructive font-semibold")}>
                        <Num>{p.grossMarginPct === null ? (p.totalCogs > 0 ? "Loss" : "n/a") : fmtPct(p.grossMarginPct)}</Num>
                        <span className="block text-[11px] text-muted-foreground font-normal">{fmtMoney(p.grossMargin)}</span>
                      </td>
                      <td className={cn(td, p.breakEvenTasks === null ? "text-[hsl(var(--chart-3))]" : "")}>
                        <Num>{fmtBreakEven(p.breakEvenTasks)}</Num>
                        {p.breakEvenTasks !== null && p.breakEvenTasks > 0 && <span className="block text-[11px] text-muted-foreground">avg {inputs.plans[p.id].avgTasksPerUser} today</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>

        {/* Heavy user */}
        <Section kicker="Stress test" title="Heavy user check, 5x average usage"
          right={<p className="text-[12px] text-muted-foreground max-w-[34ch]">One user, no breakage, buying overage at the global rate. Red means the plan loses money on them.</p>}>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px bg-border">
            {result.heavyUsers.map((h) => {
              const flagged = h.isNegativeGrossMargin || h.isNegativeContributionMargin;
              return (
                <div key={h.planId} data-testid={`card-heavy-${h.planId}`} className={cn("bg-card p-5 relative", flagged && "bg-[hsl(2_66%_46%/.045)]")}>
                  {flagged && <span className="absolute inset-x-0 top-0 h-[3px] bg-destructive" />}
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-[14px]">{h.planName}</p>
                    {flagged ? (
                      <span data-testid={`status-heavy-${h.planId}`} className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wider text-destructive">
                        <AlertOctagon className="h-3.5 w-3.5" /> {h.isNegativeGrossMargin ? "Gross loss" : "CM loss"}
                      </span>
                    ) : <span data-testid={`status-heavy-${h.planId}`} className="text-[10.5px] font-semibold uppercase tracking-wider text-[hsl(var(--chart-3))]">Covered</span>}
                  </div>
                  <p className="num text-[12px] text-muted-foreground mt-0.5">{fmtInt(h.heavyTasks)} tasks / mo</p>
                  <dl className="mt-4 space-y-1.5 text-[12.5px]">
                    <Row k="Revenue" v={fmtMoney(h.revenue, false)} />
                    <Row k="Cost" v={fmtMoney(h.cogs, false)} />
                    <Row k="Gross margin" v={fmtMoney(h.grossMargin, false)} pct={fmtPct(h.grossMarginPct)} neg={h.isNegativeGrossMargin} />
                    <Row k="Contribution" v={fmtMoney(h.contributionMargin, false)} pct={fmtPct(h.contributionMarginPct)} neg={h.isNegativeContributionMargin} />
                  </dl>
                </div>
              );
            })}
          </div>
        </Section>

        {/* Charts */}
        <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_1fr] gap-6">
          <Section kicker="Monthly totals" title="Revenue and cost by plan">
            <div className="h-[280px] px-2 py-4">
              <ResponsiveContainer>
                <BarChart data={chartData} barGap={3} margin={{ left: 4, right: 12 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v) => fmtMoney(v)} tick={{ fontSize: 11, fontFamily: "Geist Mono", fill: "hsl(var(--muted-foreground))" }} />
                  <RTooltip cursor={{ fill: "hsl(var(--muted))" }} formatter={(v: number) => fmtMoney(v)} contentStyle={tipStyle} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Revenue" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} animationDuration={500} />
                  <Bar dataKey="COGS" fill="hsl(var(--chart-2))" radius={[3, 3, 0, 0]} animationDuration={500} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
          <Section kicker="Average user" title="Gross margin % by plan">
            <div className="h-[280px] px-2 py-4">
              <ResponsiveContainer>
                <BarChart data={chartData} margin={{ left: 4, right: 12 }}>
                  <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis tickLine={false} axisLine={false} width={44} domain={[(min: number) => Math.min(0, Math.floor(min / 20) * 20), 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fontFamily: "Geist Mono", fill: "hsl(var(--muted-foreground))" }} />
                  <ReferenceLine y={0} stroke="hsl(var(--foreground))" strokeOpacity={0.4} />
                  <RTooltip cursor={{ fill: "hsl(var(--muted))" }} contentStyle={tipStyle}
                    formatter={(v: number, _n, item) => [item?.payload?.noRevenue ? "No revenue, cost only" : `${v}%`, "Gross margin"]} />
                  <Bar dataKey="gm" radius={[3, 3, 3, 3]} animationDuration={500}>
                    {chartData.map((d) => <Cell key={d.id} fill={d.gm < 0 ? "hsl(var(--destructive))" : PLAN_COLORS[d.id]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="px-6 pb-5 -mt-2 text-[11.5px] text-muted-foreground">Free has no revenue, so its margin is shown as a full loss (-100%).</p>
          </Section>
        </div>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-14 h-[calc(100dvh-3.5rem)] overflow-y-auto border-l border-border bg-sidebar/60 -mr-8">
          <AssumptionsPanel />
        </div>
      </aside>
    </div>
  );
}

const tipStyle = { background: "hsl(222 47% 13%)", border: "none", borderRadius: 8, color: "hsl(40 40% 96%)", fontSize: 12, fontFamily: "Geist Mono" };

function Mini({ label, value, testId, sub }: { label: string; value: string; testId: string; sub?: string }) {
  return (
    <div className="bg-card p-5">
      <p className="eyebrow">{label}</p>
      <p data-testid={testId} className="mt-2 text-[22px] font-medium"><Num>{value}</Num></p>
      {sub && <p className="num text-[11px] text-muted-foreground mt-1">{sub}</p>}
    </div>
  );
}

function Row({ k, v, pct, neg }: { k: string; v: string; pct?: string; neg?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className={cn("num", neg && "text-destructive font-semibold")}>
        <Num>{v}</Num>{pct && <span className={cn("ml-1.5 text-[11px]", neg ? "text-destructive" : "text-muted-foreground")}>{pct}</span>}
      </dd>
    </div>
  );
}

function MarginBar({ pct }: { pct: number }) {
  const w = Math.max(0, Math.min(100, pct * 100));
  return (
    <div className="flex items-center gap-2">
      <span className={cn("num font-medium", pct < 0 ? "text-destructive" : "text-foreground")}>{fmtPct(pct)}</span>
      <span className="flex-1 h-1 rounded-full bg-muted overflow-hidden">
        <span className="block h-full bg-[hsl(var(--chart-3))] origin-left transition-transform duration-500" style={{ transform: `scaleX(${w / 100})` }} />
      </span>
    </div>
  );
}
