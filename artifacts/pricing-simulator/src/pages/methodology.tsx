import { type ReactNode } from "react";
import { Link } from "wouter";
import { ArrowLeft } from "lucide-react";
import { usePricing } from "@/hooks/use-pricing-inputs";
import { fmtBreakEven, fmtInt, fmtMoney, fmtPct } from "@/lib/format";

function Block({ n, title, children, formula, worked }: { n: string; title: string; children: ReactNode; formula: string; worked: ReactNode }) {
  return (
    <section className="rise grid md:grid-cols-[64px_1fr] gap-2 md:gap-6 py-8 border-b border-border">
      <p className="num text-[13px] text-accent pt-1">{n}</p>
      <div>
        <h2 className="display text-[26px] leading-tight">{title}</h2>
        <div className="mt-3 text-[14.5px] leading-relaxed text-foreground/80 max-w-[62ch] space-y-2">{children}</div>
        <pre className="num mt-4 text-[12.5px] whitespace-pre-wrap rounded-lg bg-primary text-primary-foreground px-4 py-3">{formula}</pre>
        <div className="mt-3 rounded-lg border border-dashed border-input bg-card px-4 py-3 text-[13px]">
          <p className="eyebrow mb-1.5">With your current inputs</p>
          <div className="num text-[12.5px] leading-relaxed">{worked}</div>
        </div>
      </div>
    </section>
  );
}

export default function Methodology() {
  const { inputs, result } = usePricing();
  const g = inputs.global;
  const core = result.plans.find((p) => p.id === "core")!;
  const coreIn = inputs.plans.core;
  const free = result.plans.find((p) => p.id === "free")!;
  const pro = result.plans.find((p) => p.id === "pro")!;
  const hCore = result.heavyUsers.find((h) => h.planId === "core")!;
  const s = result.summary;

  return (
    <div className="mx-auto max-w-[980px] px-4 md:px-8 py-10 md:py-14">
      <Link href="/" data-testid="link-back-simulator" className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground hover:text-accent">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to simulator
      </Link>
      <p className="eyebrow mt-8">Methodology</p>
      <h1 className="display text-[40px] md:text-[54px] leading-[1.02] mt-2">How it's calculated.</h1>
      <p className="mt-4 text-[15px] text-muted-foreground max-w-[58ch]">Every number on the dashboard comes from ten formulas. Each one below is traced through the Core plan (or the whole company) using the assumptions currently loaded.</p>

      <Block n="01" title="Weighted task economics"
        formula={"avg credit per task = Σ mix% × credit price\navg cost per task   = Σ mix% × unit cost"}
        worked={<>Core mix {coreIn.taskMix.simple}/{coreIn.taskMix.standard}/{coreIn.taskMix.complex} gives {fmtMoney(core.avgCreditPerTask, false)} credit and {fmtMoney(core.avgCostPerTask, false)} cost per task, a cost-to-credit ratio of {fmtPct(core.costToCreditRatio)}.</>}>
        <p>Each plan's task mix is normalized to 100%, then used to blend the three effort levels into one average price and one average cost per task.</p>
      </Block>

      <Block n="02" title="Included credits and breakage"
        formula={"desired credits = avg tasks × avg credit per task\nincluded used    = min(desired, included) × (1 − breakage)"}
        worked={<>Core users want {fmtMoney(core.desiredCreditsPerUser, false)} of credit against a {fmtMoney(coreIn.includedCredits, false)} allowance. After {g.breakageRate}% breakage, {fmtMoney(core.deliveredIncludedCreditsPerUser, false)} is actually consumed.</>}>
        <p>Breakage is the share of included credit that expires unused. It costs nothing to serve, so it protects margin.</p>
      </Block>

      <Block n="03" title="Overage behavior"
        formula={"paid overage = max(0, desired − included) × overage buy rate\nFree plan: overage buy rate = 0 (hard cap)"}
        worked={<>{g.overageBuyRate}% of over-limit paid users buy more. Core overage per user: {fmtMoney(core.paidOverageCreditsPerUser, false)}. Free users stop at {fmtMoney(inputs.plans.free.includedCredits, false)}.</>}>
        <p>Paid users who run out either buy extra credits at face value or stop for the month. Free users always stop.</p>
      </Block>

      <Block n="04" title="Revenue"
        formula={"revenue per user = monthly price + paid overage credits\nplan revenue     = users × revenue per user"}
        worked={<>Company: {fmtMoney(s.subscriptionRevenue)} subscriptions + {fmtMoney(s.overageRevenue)} overage = {fmtMoney(s.monthlyRevenue)} per month.</>}>
        <p>Users per plan are total users times the normalized user share.</p>
      </Block>

      <Block n="05" title="Cost of goods sold"
        formula={"delivered tasks = (included used + paid overage) ÷ avg credit per task\nCOGS            = delivered tasks × avg cost per task"}
        worked={<>Core delivers {core.deliveredTasksPerUser.toFixed(1)} tasks per user, costing {fmtMoney(core.cogsPerUser, false)}. Company COGS: {fmtMoney(s.totalCogs)}.</>}>
        <p>Only tasks actually run cost money: inference plus sandbox compute.</p>
      </Block>

      <Block n="06" title="Gross margin"
        formula={"gross margin   = revenue − COGS\ngross margin % = gross margin ÷ revenue"}
        worked={<>Company gross margin {fmtMoney(s.grossMargin)} ({fmtPct(s.grossMarginPct)}). Pro: {fmtPct(pro.grossMarginPct)}. Free: {fmtMoney(free.grossMargin)} (no revenue).</>}>
        <p>When a plan has no revenue, the percentage is undefined and the dashboard shows it as a full loss.</p>
      </Block>

      <Block n="07" title="Contribution margin"
        formula={"contribution = gross margin − revenue × payment fee − paid users × support cost"}
        worked={<>{fmtMoney(s.grossMargin)} − {fmtMoney(s.paymentProcessingFees)} fees ({g.paymentProcessingFeeRate}%) − {fmtMoney(s.supportCosts)} support (${g.supportCostPerPaidUser}/paid user) = {fmtMoney(s.contributionMargin)} ({fmtPct(s.contributionMarginPct)}).</>}>
        <p>Support cost applies only to paid users. Payment fees apply to all revenue.</p>
      </Block>

      <Block n="08" title="5x heavy user check"
        formula={"heavy tasks = 5 × avg tasks, no breakage\nrevenue = price + overage; same margin formulas for one user"}
        worked={<>A Core heavy user runs {fmtInt(hCore.heavyTasks)} tasks: revenue {fmtMoney(hCore.revenue, false)}, cost {fmtMoney(hCore.cogs, false)}, gross margin {fmtMoney(hCore.grossMargin, false)}, contribution {fmtMoney(hCore.contributionMargin, false)}.</>}>
        <p>Heavy users exhaust their full allowance. If either margin goes below zero, the plan is flagged red on the dashboard.</p>
      </Block>

      <Block n="09" title="Break-even usage"
        formula={"within allowance: tasks = price ÷ avg cost per task\nbeyond it: only if unit cost > credit price and users buy overage\nFree: 0 tasks · never reached: Always profitable"}
        worked={<>Core break-even: {fmtBreakEven(core.breakEvenTasks)} (allowance runs out at {core.includedCreditCapTasks.toFixed(1)} tasks). Pro: {fmtBreakEven(pro.breakEvenTasks)}.</>}>
        <p>The monthly task volume at which one user's gross margin hits exactly $0, assuming no breakage.</p>
      </Block>

      <Block n="10" title="Free-to-paid conversion vs. churn"
        formula={"new paid  = free users × conversion rate\nchurned   = Σ paid plan users × plan churn\nnet       = new paid − churned"}
        worked={<>{fmtInt(s.monthlyNewPaidUsers)} conversions − {fmtInt(s.monthlyChurnedPaidUsers)} churned = {s.netMonthlyPaidUserChange >= 0 ? "+" : ""}{fmtInt(s.netMonthlyPaidUserChange)} paid users per month.</>}>
        <p>Whether the paid base is growing or shrinking at current pricing, before any marketing.</p>
      </Block>

      <Block n="11" title="Users at risk of churn (price sensitivity)"
        formula={"effective price/task = max(revenue ÷ delivered tasks, price ÷ included cap tasks)\nprice increase %     = max(0, (scenario price − baseline price) ÷ baseline price)\nextra churn rate     = base plan churn × price increase % × price sensitivity\nusers at risk        = Σ paid plan users × extra churn rate"}
        worked={<>On the Compare scenarios page, raising Core's price 20% at 1.0x sensitivity lifts Core monthly churn from 6.5% to 7.8%, putting ~2,340 extra Core subscribers at risk each month.</>}>
        <p>When a scenario raises a paid plan's effective price per task above Baseline (either by increasing subscription price or shrinking included credits), monthly churn rises proportionally to the editable price-sensitivity multiplier.</p>
      </Block>

      <Block n="12" title="Tornado sensitivity (±20%)"
        formula={"low delta  = gross margin(input × 0.80) − base gross margin\nhigh delta = gross margin(input × 1.20) − base gross margin\nrank by    = |high gross margin − low gross margin| descending"}
        worked={<>Each key pricing, unit cost, and usage lever is varied by −20% and +20% one at a time on the Compare scenarios page so leadership can see which lever moves gross margin the most.</>}>
        <p>One-at-a-time sensitivity isolates each assumption's dollar impact on monthly gross margin while holding every other input fixed.</p>
      </Block>
    </div>
  );
}
