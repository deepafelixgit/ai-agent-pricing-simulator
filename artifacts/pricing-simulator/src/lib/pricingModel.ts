/**
 * Vector Build — AI Agent Pricing Simulator
 * Core financial calculation engine.
 *
 * All formulas are pure, deterministic, and side-effect free so the UI updates
 * instantaneously on every input change and every formula can be unit-tested
 * independently of React.
 */

export type PlanId = "free" | "core" | "pro" | "enterprise";
export type TaskEffortId = "simple" | "standard" | "complex";

export interface TaskEffortConfig {
  id: TaskEffortId;
  label: string;
  /** Dollars of credit drawn from a user's allowance (or billed as overage) per task */
  creditPrice: number;
  /** Direct COGS per task: model inference + sandbox compute */
  unitCost: number;
}

/** Percentage mix across the three task effort levels (expressed as 0–100 percentages) */
export interface TaskMix {
  simple: number;
  standard: number;
  complex: number;
}

export interface PlanConfig {
  id: PlanId;
  name: string;
  /** Fixed monthly subscription fee per user ($/user/mo) */
  monthlyPrice: number;
  /** Monthly credit allowance included with the subscription ($/user/mo) */
  includedCredits: number;
  /** Share of total users on this plan (0–100 percentage) */
  userShare: number;
  /** Average agent tasks attempted per user per month */
  avgTasksPerUser: number;
  /** Distribution of tasks across Simple, Standard, and Complex (0–100 percentages) */
  taskMix: TaskMix;
  /** Monthly logo/user churn rate for this plan (0–100 percentage) */
  monthlyChurnRate: number;
}

export interface GlobalAssumptions {
  /** Total active user base across all plans */
  totalUsers: number;
  /** Share of over-limit paid users who purchase extra credits rather than stopping (0–100%) */
  overageBuyRate: number;
  /** Share of included credit allowance that expires unused across the cohort (0–100%) */
  breakageRate: number;
  /** Monthly conversion rate from Free users to paid plans (0–100%) */
  freeToPaidConversionRate: number;
  /** Payment processing fee as a percentage of total revenue (0–100%) */
  paymentProcessingFeeRate: number;
  /** Monthly customer support cost allocated per paid user ($/paid user/mo) */
  supportCostPerPaidUser: number;
}

export interface PricingInputs {
  global: GlobalAssumptions;
  taskEfforts: Record<TaskEffortId, TaskEffortConfig>;
  plans: Record<PlanId, PlanConfig>;
}

export interface PlanSimulationResult {
  id: PlanId;
  name: string;
  isPaid: boolean;
  users: number;
  normalizedUserShare: number;
  avgCreditPerTask: number;
  avgCostPerTask: number;
  costToCreditRatio: number;
  desiredCreditsPerUser: number;
  deliveredIncludedCreditsPerUser: number;
  paidOverageCreditsPerUser: number;
  deliveredCreditsPerUser: number;
  deliveredTasksPerUser: number;
  subscriptionRevenuePerUser: number;
  overageRevenuePerUser: number;
  revenuePerUser: number;
  cogsPerUser: number;
  grossMarginPerUser: number;
  grossMarginPct: number | null;
  subscriptionRevenue: number;
  overageRevenue: number;
  totalRevenue: number;
  totalCogs: number;
  grossMargin: number;
  paymentFees: number;
  supportCosts: number;
  contributionMargin: number;
  contributionMarginPct: number | null;
  /**
   * Monthly tasks per user at which an individual user's gross margin reaches $0.
   * - `0` for Free plan ($0 subscription; first task turns margin negative)
   * - positive number if COGS overtakes revenue at that task volume
   * - `null` if the plan remains profitable at every usage level
   */
  breakEvenTasks: number | null;
  /** Tasks required to fully exhaust the plan's included credit allowance */
  includedCreditCapTasks: number;
  churnedUsers: number;
}

export interface HeavyUserCheckResult {
  planId: PlanId;
  planName: string;
  isPaid: boolean;
  multiplier: number;
  heavyTasks: number;
  desiredCredits: number;
  usedIncludedCredits: number;
  paidOverageCredits: number;
  revenue: number;
  cogs: number;
  grossMargin: number;
  grossMarginPct: number | null;
  paymentFee: number;
  supportCost: number;
  contributionMargin: number;
  contributionMarginPct: number | null;
  /** True when gross margin is below zero */
  isNegativeGrossMargin: boolean;
  /** True when contribution margin (after payment fees & support) is below zero */
  isNegativeContributionMargin: boolean;
}

export interface SimulationSummary {
  totalUsers: number;
  freeUsers: number;
  paidUsers: number;
  userShareTotal: number;
  subscriptionRevenue: number;
  overageRevenue: number;
  monthlyRevenue: number;
  totalCogs: number;
  grossMargin: number;
  grossMarginPct: number;
  paymentProcessingFees: number;
  supportCosts: number;
  contributionMargin: number;
  contributionMarginPct: number;
  monthlyNewPaidUsers: number;
  monthlyChurnedPaidUsers: number;
  netMonthlyPaidUserChange: number;
  blendedPaidChurnRate: number;
}

export interface SimulationResult {
  plans: PlanSimulationResult[];
  heavyUsers: HeavyUserCheckResult[];
  summary: SimulationSummary;
}

export interface PresetScenarioDefinition {
  name: string;
  description: string;
  inputs: PricingInputs;
}

export interface PlanChurnRiskResult {
  planId: PlanId;
  planName: string;
  users: number;
  baselineEffectivePricePerTask: number;
  scenarioEffectivePricePerTask: number;
  effectivePriceIncreasePct: number;
  baseMonthlyChurnRate: number;
  estimatedMonthlyChurnRate: number;
  additionalUsersAtRisk: number;
  totalEstimatedChurnUsers: number;
}

export interface ChurnRiskEstimate {
  priceSensitivity: number;
  /** Incremental paid users at risk of churning per month due to effective price increases vs. Baseline */
  additionalUsersAtRisk: number;
  /** Baseline monthly churned paid users plus price-driven incremental churn */
  totalEstimatedChurnUsers: number;
  plans: PlanChurnRiskResult[];
}

export interface TornadoDriverResult {
  id: string;
  label: string;
  category: "Pricing" | "Unit Cost" | "Usage & Mix";
  swingPct: number;
  baseGrossMargin: number;
  lowGrossMargin: number;
  highGrossMargin: number;
  /** Gross margin change when the input is reduced by swingPct (-20%) */
  lowDelta: number;
  /** Gross margin change when the input is increased by swingPct (+20%) */
  highDelta: number;
  /** Total gross margin swing between the -20% and +20% cases */
  spread: number;
}

export const DEFAULT_PRICE_SENSITIVITY = 1.0;

export const PLAN_ORDER: PlanId[] = ["free", "core", "pro", "enterprise"];
export const TASK_EFFORT_ORDER: TaskEffortId[] = ["simple", "standard", "complex"];

export const STORAGE_KEY = "vector-build-pricing-simulator-v1";

/**
 * Realistic illustrative defaults for Vector Build.
 * Calibrated so Pro is clearly profitable on average & heavy users,
 * while Core is profitable on average but razor-thin / near break-even on 5x heavy users.
 */
export const DEFAULT_INPUTS: PricingInputs = {
  global: {
    totalUsers: 1_000_000,
    overageBuyRate: 30,
    breakageRate: 20,
    freeToPaidConversionRate: 2.5,
    paymentProcessingFeeRate: 2.9,
    supportCostPerPaidUser: 2.0,
  },
  taskEfforts: {
    simple: {
      id: "simple",
      label: "Simple",
      creditPrice: 0.25,
      unitCost: 0.14,
    },
    standard: {
      id: "standard",
      label: "Standard",
      creditPrice: 1.0,
      unitCost: 0.72,
    },
    complex: {
      id: "complex",
      label: "Complex",
      creditPrice: 3.0,
      unitCost: 2.8,
    },
  },
  plans: {
    free: {
      id: "free",
      name: "Free",
      monthlyPrice: 0,
      includedCredits: 5,
      userShare: 75,
      avgTasksPerUser: 4,
      taskMix: { simple: 70, standard: 25, complex: 5 },
      monthlyChurnRate: 12.0,
    },
    core: {
      id: "core",
      name: "Core",
      monthlyPrice: 20,
      includedCredits: 25,
      userShare: 18,
      avgTasksPerUser: 16,
      taskMix: { simple: 40, standard: 40, complex: 20 },
      monthlyChurnRate: 6.5,
    },
    pro: {
      id: "pro",
      name: "Pro",
      monthlyPrice: 100,
      includedCredits: 100,
      userShare: 6,
      avgTasksPerUser: 65,
      taskMix: { simple: 30, standard: 45, complex: 25 },
      monthlyChurnRate: 3.5,
    },
    enterprise: {
      id: "enterprise",
      name: "Enterprise",
      monthlyPrice: 400,
      includedCredits: 350,
      userShare: 1,
      avgTasksPerUser: 190,
      taskMix: { simple: 25, standard: 45, complex: 30 },
      monthlyChurnRate: 1.5,
    },
  },
};

/** One-line plain-English tooltips for every editable input in the Assumptions Panel */
export const INPUT_TOOLTIPS = {
  totalUsers: "Total monthly active users across Free, Core, Pro, and Enterprise plans.",
  overageBuyRate: "Percent of over-limit paid users who buy extra credits instead of stopping for the month.",
  breakageRate: "Percent of included monthly credits that expires unused across the user cohort.",
  freeToPaidConversionRate: "Percent of Free users who upgrade to a paid plan each month.",
  paymentProcessingFeeRate: "Card and billing processor fee taken as a percentage of total revenue.",
  supportCostPerPaidUser: "Average monthly customer support cost allocated to each paid subscriber.",
  creditPrice: "Dollar value of credits deducted from a user's balance for one task at this effort level.",
  unitCost: "Direct model inference and compute cost to Vector Build for running one task.",
  monthlyPrice: "Fixed monthly subscription price charged per user on this plan.",
  includedCredits: "Monthly dollar credit allowance bundled into this plan before overage begins.",
  userShare: "Percentage of total users who are on this plan (normalized if total differs from 100%).",
  avgTasksPerUser: "Average number of AI agent tasks a user on this plan attempts per month.",
  taskMix: "Share of this plan's tasks that fall into Simple, Standard, and Complex effort levels.",
  monthlyChurnRate: "Percentage of users on this plan who cancel or become inactive each month.",
} as const;

/** Clamp a numeric value safely to avoid NaN or negative drift */
function clampNonNegative(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return value;
}

/** Clamp a 0–100 percentage and convert to a 0–1 decimal ratio */
function pctToRatio(pct: number): number {
  if (!Number.isFinite(pct)) return 0;
  return Math.min(100, Math.max(0, pct)) / 100;
}

/**
 * Normalizes a task mix so its three weights always sum to 1.0.
 * If all three inputs are 0, falls back to an equal 1/3 split.
 */
export function normalizeTaskMixWeights(mix: TaskMix): Record<TaskEffortId, number> {
  const s = clampNonNegative(mix.simple);
  const m = clampNonNegative(mix.standard);
  const c = clampNonNegative(mix.complex);
  const sum = s + m + c;
  if (sum <= 0) {
    return { simple: 1 / 3, standard: 1 / 3, complex: 1 / 3 };
  }
  return {
    simple: s / sum,
    standard: m / sum,
    complex: c / sum,
  };
}

/**
 * Computes weighted average credit price and direct unit cost per task for a plan.
 */
export function getWeightedTaskEconomics(
  taskMix: TaskMix,
  taskEfforts: Record<TaskEffortId, TaskEffortConfig>,
): { avgCreditPerTask: number; avgCostPerTask: number; costToCreditRatio: number } {
  const weights = normalizeTaskMixWeights(taskMix);

  const avgCreditPerTask =
    weights.simple * clampNonNegative(taskEfforts.simple.creditPrice) +
    weights.standard * clampNonNegative(taskEfforts.standard.creditPrice) +
    weights.complex * clampNonNegative(taskEfforts.complex.creditPrice);

  const avgCostPerTask =
    weights.simple * clampNonNegative(taskEfforts.simple.unitCost) +
    weights.standard * clampNonNegative(taskEfforts.standard.unitCost) +
    weights.complex * clampNonNegative(taskEfforts.complex.unitCost);

  const costToCreditRatio = avgCreditPerTask > 0 ? avgCostPerTask / avgCreditPerTask : 0;

  return { avgCreditPerTask, avgCostPerTask, costToCreditRatio };
}

/**
 * Calculates the monthly tasks per user at which an individual user's gross margin
 * on this plan reaches exactly $0 (assuming 0% breakage for that individual user).
 *
 * Cases:
 * 1. Free plan ($0 monthly price): margin is <= 0 as soon as any task runs -> returns 0.
 * 2. Margin reaches $0 before included credits run out:
 *      tasks = monthlyPrice / avgCostPerTask
 * 3. Margin is still positive at the included-credit cap:
 *    - If unit cost exceeds credit price (negative unit margin on overage) AND
 *      overageBuyRate > 0, margin continues falling above the cap until it hits $0.
 *    - Otherwise, margin never reaches $0 -> returns null ("Always profitable").
 */
export function calculateBreakEvenTasks(
  plan: PlanConfig,
  inputs: PricingInputs,
): number | null {
  const monthlyPrice = clampNonNegative(plan.monthlyPrice);
  const includedCredits = clampNonNegative(plan.includedCredits);
  const { avgCreditPerTask, avgCostPerTask } = getWeightedTaskEconomics(
    plan.taskMix,
    inputs.taskEfforts,
  );

  if (avgCostPerTask <= 0) {
    return null;
  }

  // Free tier (or $0 plan) has zero subscription revenue; any task creates negative margin.
  if (monthlyPrice <= 0) {
    return 0;
  }

  // Tasks needed to exhaust the plan's included credit allowance.
  const includedCapTasks =
    avgCreditPerTask > 0 ? includedCredits / avgCreditPerTask : Infinity;

  // Within the included allowance, revenue is flat at monthlyPrice while COGS grows linearly.
  const tasksWithinCap = monthlyPrice / avgCostPerTask;
  if (tasksWithinCap <= includedCapTasks) {
    return tasksWithinCap;
  }

  // At the cap, gross margin is still positive. Check whether overage loses money per task.
  const marginAtCap = monthlyPrice - includedCapTasks * avgCostPerTask;
  const overageBuyRatio = plan.id === "free" ? 0 : pctToRatio(inputs.global.overageBuyRate);

  if (overageBuyRatio > 0 && avgCostPerTask > avgCreditPerTask) {
    const netLossPerOverageTask = (avgCostPerTask - avgCreditPerTask) * overageBuyRatio;
    return includedCapTasks + marginAtCap / netLossPerOverageTask;
  }

  // Overage has positive (or zero) unit margin, or users stop at cap -> never reaches $0.
  return null;
}

/**
 * Evaluates cohort-level monthly revenue, COGS, gross margin, and contribution margin
 * for a single plan.
 */
export function calculatePlanMetrics(
  plan: PlanConfig,
  inputs: PricingInputs,
  totalUserShareSum: number,
): PlanSimulationResult {
  const isPaid = plan.id !== "free" && clampNonNegative(plan.monthlyPrice) > 0;
  const normalizedUserShare =
    totalUserShareSum > 0 ? clampNonNegative(plan.userShare) / totalUserShareSum : 0;
  const users = clampNonNegative(inputs.global.totalUsers) * normalizedUserShare;

  const monthlyPrice = clampNonNegative(plan.monthlyPrice);
  const includedCredits = clampNonNegative(plan.includedCredits);
  const avgTasks = clampNonNegative(plan.avgTasksPerUser);

  const breakageRatio = pctToRatio(inputs.global.breakageRate);
  const overageBuyRatio = isPaid ? pctToRatio(inputs.global.overageBuyRate) : 0;
  const paymentFeeRatio = pctToRatio(inputs.global.paymentProcessingFeeRate);
  const supportCostPerPaid = clampNonNegative(inputs.global.supportCostPerPaidUser);

  const { avgCreditPerTask, avgCostPerTask, costToCreditRatio } =
    getWeightedTaskEconomics(plan.taskMix, inputs.taskEfforts);

  // Unconstrained monthly credit demand per user at average task volume
  const desiredCreditsPerUser = avgTasks * avgCreditPerTask;

  // Included credits actually consumed after cohort breakage
  const rawIncludedDraw = Math.min(desiredCreditsPerUser, includedCredits);
  const deliveredIncludedCreditsPerUser = rawIncludedDraw * (1 - breakageRatio);

  // Paid overage credits when demand exceeds the included credit allowance
  const excessCreditsPerUser = Math.max(0, desiredCreditsPerUser - includedCredits);
  const paidOverageCreditsPerUser = excessCreditsPerUser * overageBuyRatio;

  // Total credits delivered and corresponding tasks & COGS
  const deliveredCreditsPerUser =
    deliveredIncludedCreditsPerUser + paidOverageCreditsPerUser;
  const deliveredTasksPerUser =
    avgCreditPerTask > 0 ? deliveredCreditsPerUser / avgCreditPerTask : 0;
  const cogsPerUser = deliveredTasksPerUser * avgCostPerTask;

  // Revenue per user = fixed monthly price + 1:1 overage credit purchases
  const subscriptionRevenuePerUser = monthlyPrice;
  const overageRevenuePerUser = paidOverageCreditsPerUser;
  const revenuePerUser = subscriptionRevenuePerUser + overageRevenuePerUser;

  const grossMarginPerUser = revenuePerUser - cogsPerUser;
  const grossMarginPct = revenuePerUser > 0 ? grossMarginPerUser / revenuePerUser : null;

  // Plan-level totals
  const subscriptionRevenue = users * subscriptionRevenuePerUser;
  const overageRevenue = users * overageRevenuePerUser;
  const totalRevenue = users * revenuePerUser;
  const totalCogs = users * cogsPerUser;
  const grossMargin = totalRevenue - totalCogs;

  const paymentFees = totalRevenue * paymentFeeRatio;
  const supportCosts = isPaid ? users * supportCostPerPaid : 0;
  const contributionMargin = grossMargin - paymentFees - supportCosts;
  const contributionMarginPct =
    totalRevenue > 0 ? contributionMargin / totalRevenue : null;

  const breakEvenTasks = calculateBreakEvenTasks(plan, inputs);
  const includedCreditCapTasks =
    avgCreditPerTask > 0 ? includedCredits / avgCreditPerTask : 0;

  const churnedUsers = users * pctToRatio(plan.monthlyChurnRate);

  return {
    id: plan.id,
    name: plan.name,
    isPaid,
    users,
    normalizedUserShare,
    avgCreditPerTask,
    avgCostPerTask,
    costToCreditRatio,
    desiredCreditsPerUser,
    deliveredIncludedCreditsPerUser,
    paidOverageCreditsPerUser,
    deliveredCreditsPerUser,
    deliveredTasksPerUser,
    subscriptionRevenuePerUser,
    overageRevenuePerUser,
    revenuePerUser,
    cogsPerUser,
    grossMarginPerUser,
    grossMarginPct,
    subscriptionRevenue,
    overageRevenue,
    totalRevenue,
    totalCogs,
    grossMargin,
    paymentFees,
    supportCosts,
    contributionMargin,
    contributionMarginPct,
    breakEvenTasks,
    includedCreditCapTasks,
    churnedUsers,
  };
}

/**
 * Stress-tests unit economics for a single heavy user operating at `multiplier`x
 * (default 5x) the plan's average monthly task volume.
 *
 * A heavy user exhausts their included credits without breakage (up to 100% of
 * includedCredits), and on paid plans buys expected overage at `overageBuyRate`.
 */
export function calculateHeavyUserCheck(
  plan: PlanConfig,
  inputs: PricingInputs,
  multiplier = 5,
): HeavyUserCheckResult {
  const isPaid = plan.id !== "free" && clampNonNegative(plan.monthlyPrice) > 0;
  const monthlyPrice = clampNonNegative(plan.monthlyPrice);
  const includedCredits = clampNonNegative(plan.includedCredits);
  const heavyTasks = clampNonNegative(plan.avgTasksPerUser) * multiplier;

  const overageBuyRatio = isPaid ? pctToRatio(inputs.global.overageBuyRate) : 0;
  const paymentFeeRatio = pctToRatio(inputs.global.paymentProcessingFeeRate);
  const supportCost = isPaid ? clampNonNegative(inputs.global.supportCostPerPaidUser) : 0;

  const { avgCreditPerTask, avgCostPerTask } = getWeightedTaskEconomics(
    plan.taskMix,
    inputs.taskEfforts,
  );

  const desiredCredits = heavyTasks * avgCreditPerTask;
  const usedIncludedCredits = Math.min(desiredCredits, includedCredits);
  const excessCredits = Math.max(0, desiredCredits - includedCredits);
  const paidOverageCredits = excessCredits * overageBuyRatio;

  const deliveredCredits = usedIncludedCredits + paidOverageCredits;
  const deliveredTasks = avgCreditPerTask > 0 ? deliveredCredits / avgCreditPerTask : 0;

  const revenue = monthlyPrice + paidOverageCredits;
  const cogs = deliveredTasks * avgCostPerTask;
  const grossMargin = revenue - cogs;
  const grossMarginPct = revenue > 0 ? grossMargin / revenue : null;

  const paymentFee = revenue * paymentFeeRatio;
  const contributionMargin = grossMargin - paymentFee - supportCost;
  const contributionMarginPct = revenue > 0 ? contributionMargin / revenue : null;

  return {
    planId: plan.id,
    planName: plan.name,
    isPaid,
    multiplier,
    heavyTasks,
    desiredCredits,
    usedIncludedCredits,
    paidOverageCredits,
    revenue,
    cogs,
    grossMargin,
    grossMarginPct,
    paymentFee,
    supportCost,
    contributionMargin,
    contributionMarginPct,
    isNegativeGrossMargin: grossMargin < 0,
    isNegativeContributionMargin: contributionMargin < 0,
  };
}

/**
 * Runs the complete Vector Build pricing simulation across all plans and
 * aggregates company-wide financials, unit economics, and growth/churn movement.
 */
export function simulatePricing(inputs: PricingInputs): SimulationResult {
  const userShareTotal = PLAN_ORDER.reduce(
    (sum, id) => sum + clampNonNegative(inputs.plans[id].userShare),
    0,
  );

  const plans = PLAN_ORDER.map((id) =>
    calculatePlanMetrics(inputs.plans[id], inputs, userShareTotal),
  );

  const heavyUsers = PLAN_ORDER.map((id) =>
    calculateHeavyUserCheck(inputs.plans[id], inputs, 5),
  );

  const totalUsers = plans.reduce((sum, p) => sum + p.users, 0);
  const freePlan = plans.find((p) => p.id === "free");
  const freeUsers = freePlan ? freePlan.users : 0;
  const paidUsers = plans
    .filter((p) => p.isPaid)
    .reduce((sum, p) => sum + p.users, 0);

  const subscriptionRevenue = plans.reduce((sum, p) => sum + p.subscriptionRevenue, 0);
  const overageRevenue = plans.reduce((sum, p) => sum + p.overageRevenue, 0);
  const monthlyRevenue = subscriptionRevenue + overageRevenue;
  const totalCogs = plans.reduce((sum, p) => sum + p.totalCogs, 0);
  const grossMargin = monthlyRevenue - totalCogs;
  const grossMarginPct = monthlyRevenue > 0 ? grossMargin / monthlyRevenue : 0;

  const paymentProcessingFees = plans.reduce((sum, p) => sum + p.paymentFees, 0);
  const supportCosts = plans.reduce((sum, p) => sum + p.supportCosts, 0);
  const contributionMargin = grossMargin - paymentProcessingFees - supportCosts;
  const contributionMarginPct =
    monthlyRevenue > 0 ? contributionMargin / monthlyRevenue : 0;

  const monthlyNewPaidUsers =
    freeUsers * pctToRatio(inputs.global.freeToPaidConversionRate);
  const monthlyChurnedPaidUsers = plans
    .filter((p) => p.isPaid)
    .reduce((sum, p) => sum + p.churnedUsers, 0);
  const netMonthlyPaidUserChange = monthlyNewPaidUsers - monthlyChurnedPaidUsers;
  const blendedPaidChurnRate =
    paidUsers > 0 ? monthlyChurnedPaidUsers / paidUsers : 0;

  return {
    plans,
    heavyUsers,
    summary: {
      totalUsers,
      freeUsers,
      paidUsers,
      userShareTotal,
      subscriptionRevenue,
      overageRevenue,
      monthlyRevenue,
      totalCogs,
      grossMargin,
      grossMarginPct,
      paymentProcessingFees,
      supportCosts,
      contributionMargin,
      contributionMarginPct,
      monthlyNewPaidUsers,
      monthlyChurnedPaidUsers,
      netMonthlyPaidUserChange,
      blendedPaidChurnRate,
    },
  };
}

function cloneInputsDeep(inputs: PricingInputs): PricingInputs {
  return JSON.parse(JSON.stringify(inputs));
}

/**
 * Safely merges a partial/persisted JSON payload with DEFAULT_INPUTS so older
 * or partially specified scenarios never break calculations.
 */
export function hydratePricingInputs(raw: unknown): PricingInputs {
  const base = cloneInputsDeep(DEFAULT_INPUTS);
  if (!raw || typeof raw !== "object") return base;
  const p = raw as Partial<PricingInputs>;
  return {
    global: { ...base.global, ...(p.global ?? {}) },
    taskEfforts: {
      simple: { ...base.taskEfforts.simple, ...(p.taskEfforts?.simple ?? {}) },
      standard: { ...base.taskEfforts.standard, ...(p.taskEfforts?.standard ?? {}) },
      complex: { ...base.taskEfforts.complex, ...(p.taskEfforts?.complex ?? {}) },
    },
    plans: {
      free: {
        ...base.plans.free,
        ...(p.plans?.free ?? {}),
        taskMix: { ...base.plans.free.taskMix, ...(p.plans?.free?.taskMix ?? {}) },
      },
      core: {
        ...base.plans.core,
        ...(p.plans?.core ?? {}),
        taskMix: { ...base.plans.core.taskMix, ...(p.plans?.core?.taskMix ?? {}) },
      },
      pro: {
        ...base.plans.pro,
        ...(p.plans?.pro ?? {}),
        taskMix: { ...base.plans.pro.taskMix, ...(p.plans?.pro?.taskMix ?? {}) },
      },
      enterprise: {
        ...base.plans.enterprise,
        ...(p.plans?.enterprise ?? {}),
        taskMix: {
          ...base.plans.enterprise.taskMix,
          ...(p.plans?.enterprise?.taskMix ?? {}),
        },
      },
    },
  };
}

/**
 * Five executive preset scenarios pre-loaded into the database.
 */
export function buildPresetScenarios(): PresetScenarioDefinition[] {
  const baseline = cloneInputsDeep(DEFAULT_INPUTS);

  const raiseCore20 = cloneInputsDeep(DEFAULT_INPUTS);
  raiseCore20.plans.core.monthlyPrice = 24;

  const cutCoreCredits25 = cloneInputsDeep(DEFAULT_INPUTS);
  cutCoreCredits25.plans.core.includedCredits = 18.75;

  const cheaperSimpleModel = cloneInputsDeep(DEFAULT_INPUTS);
  cheaperSimpleModel.taskEfforts.simple.unitCost = 0.084;

  const usageGrows50 = cloneInputsDeep(DEFAULT_INPUTS);
  for (const id of PLAN_ORDER) {
    usageGrows50.plans[id].avgTasksPerUser = Number(
      (usageGrows50.plans[id].avgTasksPerUser * 1.5).toFixed(2),
    );
  }

  return [
    {
      name: "Baseline",
      description: "Current Vector Build sample pricing sheet and usage assumptions.",
      inputs: baseline,
    },
    {
      name: "Raise Core price 20%",
      description: "Increase Core subscription from $20 to $24/mo while keeping credits unchanged.",
      inputs: raiseCore20,
    },
    {
      name: "Cut Core included credits 25%",
      description: "Reduce Core included credit allowance from $25 to $18.75/mo.",
      inputs: cutCoreCredits25,
    },
    {
      name: "Route Simple tasks to a cheaper model (cost -40%)",
      description: "Lower Simple task inference and compute cost from $0.14 to $0.084 per task.",
      inputs: cheaperSimpleModel,
    },
    {
      name: "Usage grows 50% with no price change",
      description: "Average monthly tasks per user increase 50% across all four plans.",
      inputs: usageGrows50,
    },
  ];
}

/**
 * Computes both:
 * 1. Actual effective price per delivered task (`revenuePerUser / deliveredTasksPerUser`)
 * 2. Implied effective price per included-credit task (`monthlyPrice / includedCreditCapTasks`)
 */
export function getEffectivePricePerTask(planResult: PlanSimulationResult, planConfig: PlanConfig): {
  actualPricePerTask: number;
  impliedPricePerIncludedTask: number;
} {
  if (!planResult.isPaid) {
    return { actualPricePerTask: 0, impliedPricePerIncludedTask: 0 };
  }
  const actualPricePerTask =
    planResult.deliveredTasksPerUser > 0
      ? planResult.revenuePerUser / planResult.deliveredTasksPerUser
      : 0;
  const impliedPricePerIncludedTask =
    planResult.includedCreditCapTasks > 0
      ? clampNonNegative(planConfig.monthlyPrice) / planResult.includedCreditCapTasks
      : 0;
  return { actualPricePerTask, impliedPricePerIncludedTask };
}

/**
 * Estimates monthly paid users at risk of churning when a scenario raises the
 * effective price per task relative to a baseline scenario.
 *
 * For each paid plan, we compare both actual effective price per delivered task
 * and implied price per included-credit task against Baseline, taking the higher
 * percentage increase so both subscription price hikes and included-credit cuts
 * register realistic customer churn risk:
 *
 *   effectivePriceIncreasePct = max(actualIncreasePct, allowanceIncreasePct, 0)
 *   incrementalChurnRate      = min(1 - baseChurnRate, baseChurnRate * effectivePriceIncreasePct * priceSensitivity)
 *   additionalUsersAtRisk     = planUsers * incrementalChurnRate
 *
 * `priceSensitivity` acts as a churn elasticity multiplier (default 1.0: a 20%
 * effective price increase lifts a plan's monthly churn rate by 20% relative).
 */
export function estimateUsersAtRiskOfChurn(
  scenarioInputs: PricingInputs,
  baselineInputs: PricingInputs = DEFAULT_INPUTS,
  priceSensitivity = DEFAULT_PRICE_SENSITIVITY,
): ChurnRiskEstimate {
  const sensitivity = clampNonNegative(priceSensitivity);
  const baseSim = simulatePricing(baselineInputs);
  const scenSim = simulatePricing(scenarioInputs);

  const plans: PlanChurnRiskResult[] = [];
  let additionalUsersAtRisk = 0;
  let totalEstimatedChurnUsers = 0;

  for (const id of PLAN_ORDER) {
    const scenPlan = scenSim.plans.find((p) => p.id === id);
    const basePlan = baseSim.plans.find((p) => p.id === id);
    if (!scenPlan || !basePlan || !scenPlan.isPaid) continue;

    const basePrices = getEffectivePricePerTask(basePlan, baselineInputs.plans[id]);
    const scenPrices = getEffectivePricePerTask(scenPlan, scenarioInputs.plans[id]);

    const actualIncreasePct =
      basePrices.actualPricePerTask > 0
        ? Math.max(
            0,
            (scenPrices.actualPricePerTask - basePrices.actualPricePerTask) /
              basePrices.actualPricePerTask,
          )
        : 0;

    const allowanceIncreasePct =
      basePrices.impliedPricePerIncludedTask > 0
        ? Math.max(
            0,
            (scenPrices.impliedPricePerIncludedTask -
              basePrices.impliedPricePerIncludedTask) /
              basePrices.impliedPricePerIncludedTask,
          )
        : 0;

    const effectivePriceIncreasePct = Math.max(actualIncreasePct, allowanceIncreasePct);

    const baseChurnRatio = pctToRatio(scenarioInputs.plans[id].monthlyChurnRate);
    const incrementalChurnRatio = Math.min(
      Math.max(0, 1 - baseChurnRatio),
      baseChurnRatio * effectivePriceIncreasePct * sensitivity,
    );
    const estimatedChurnRatio = baseChurnRatio + incrementalChurnRatio;

    const planAdditionalRisk = scenPlan.users * incrementalChurnRatio;
    const planTotalChurn = scenPlan.users * estimatedChurnRatio;

    additionalUsersAtRisk += planAdditionalRisk;
    totalEstimatedChurnUsers += planTotalChurn;

    plans.push({
      planId: id,
      planName: scenPlan.name,
      users: scenPlan.users,
      baselineEffectivePricePerTask: basePrices.actualPricePerTask,
      scenarioEffectivePricePerTask: scenPrices.actualPricePerTask,
      effectivePriceIncreasePct,
      baseMonthlyChurnRate: baseChurnRatio,
      estimatedMonthlyChurnRate: estimatedChurnRatio,
      additionalUsersAtRisk: planAdditionalRisk,
      totalEstimatedChurnUsers: planTotalChurn,
    });
  }

  return {
    priceSensitivity: sensitivity,
    additionalUsersAtRisk,
    totalEstimatedChurnUsers,
    plans,
  };
}

/**
 * Runs a one-at-a-time sensitivity analysis (tornado chart) on the selected scenario.
 * Each key input is varied by -swingPct and +swingPct (default ±20%), and drivers
 * are ranked descending by total gross margin dollar swing.
 */
export function calculateTornadoSensitivity(
  inputs: PricingInputs,
  swingPct = 0.2,
): TornadoDriverResult[] {
  const baseGrossMargin = simulatePricing(inputs).summary.grossMargin;
  const lowMult = Math.max(0, 1 - swingPct);
  const highMult = 1 + swingPct;

  const drivers: Array<{
    id: string;
    label: string;
    category: TornadoDriverResult["category"];
    apply: (draft: PricingInputs, mult: number) => void;
  }> = [
    {
      id: "pro-price",
      label: "Pro monthly price",
      category: "Pricing",
      apply: (d, m) => {
        d.plans.pro.monthlyPrice = d.plans.pro.monthlyPrice * m;
      },
    },
    {
      id: "core-price",
      label: "Core monthly price",
      category: "Pricing",
      apply: (d, m) => {
        d.plans.core.monthlyPrice = d.plans.core.monthlyPrice * m;
      },
    },
    {
      id: "enterprise-price",
      label: "Enterprise monthly price",
      category: "Pricing",
      apply: (d, m) => {
        d.plans.enterprise.monthlyPrice = d.plans.enterprise.monthlyPrice * m;
      },
    },
    {
      id: "standard-cost",
      label: "Standard task unit cost",
      category: "Unit Cost",
      apply: (d, m) => {
        d.taskEfforts.standard.unitCost = d.taskEfforts.standard.unitCost * m;
      },
    },
    {
      id: "complex-cost",
      label: "Complex task unit cost",
      category: "Unit Cost",
      apply: (d, m) => {
        d.taskEfforts.complex.unitCost = d.taskEfforts.complex.unitCost * m;
      },
    },
    {
      id: "simple-cost",
      label: "Simple task unit cost",
      category: "Unit Cost",
      apply: (d, m) => {
        d.taskEfforts.simple.unitCost = d.taskEfforts.simple.unitCost * m;
      },
    },
    {
      id: "avg-tasks",
      label: "Average tasks per user",
      category: "Usage & Mix",
      apply: (d, m) => {
        for (const id of PLAN_ORDER) {
          d.plans[id].avgTasksPerUser = d.plans[id].avgTasksPerUser * m;
        }
      },
    },
    {
      id: "breakage-rate",
      label: "Credit breakage rate",
      category: "Usage & Mix",
      apply: (d, m) => {
        d.global.breakageRate = Math.min(100, Math.max(0, d.global.breakageRate * m));
      },
    },
    {
      id: "overage-buy-rate",
      label: "Overage buy rate",
      category: "Usage & Mix",
      apply: (d, m) => {
        d.global.overageBuyRate = Math.min(100, Math.max(0, d.global.overageBuyRate * m));
      },
    },
    {
      id: "total-users",
      label: "Total active users",
      category: "Usage & Mix",
      apply: (d, m) => {
        d.global.totalUsers = d.global.totalUsers * m;
      },
    },
  ];

  const results: TornadoDriverResult[] = drivers.map((driver) => {
    const lowInputs = cloneInputsDeep(inputs);
    driver.apply(lowInputs, lowMult);
    const lowGrossMargin = simulatePricing(lowInputs).summary.grossMargin;

    const highInputs = cloneInputsDeep(inputs);
    driver.apply(highInputs, highMult);
    const highGrossMargin = simulatePricing(highInputs).summary.grossMargin;

    const lowDelta = lowGrossMargin - baseGrossMargin;
    const highDelta = highGrossMargin - baseGrossMargin;
    const spread = Math.abs(highGrossMargin - lowGrossMargin);

    return {
      id: driver.id,
      label: driver.label,
      category: driver.category,
      swingPct,
      baseGrossMargin,
      lowGrossMargin,
      highGrossMargin,
      lowDelta,
      highDelta,
      spread,
    };
  });

  return results.sort((a, b) => b.spread - a.spread);
}

