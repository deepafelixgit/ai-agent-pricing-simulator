import { describe, it, expect } from "vitest";
import {
  DEFAULT_INPUTS,
  buildPresetScenarios,
  calculateBreakEvenTasks,
  calculateHeavyUserCheck,
  calculatePlanMetrics,
  calculateTornadoSensitivity,
  estimateUsersAtRiskOfChurn,
  getWeightedTaskEconomics,
  hydratePricingInputs,
  normalizeTaskMixWeights,
  simulatePricing,
  type PricingInputs,
} from "./pricingModel";
import { verifyMemoNumbers } from "./memoAudit";

function cloneInputs(): PricingInputs {
  return structuredClone(DEFAULT_INPUTS);
}

describe("Vector Build Pricing Model", () => {
  describe("normalizeTaskMixWeights & weighted task economics", () => {
    it("normalizes task mixes that do not sum to 100", () => {
      const weights = normalizeTaskMixWeights({ simple: 50, standard: 50, complex: 100 });
      expect(weights.simple).toBeCloseTo(0.25, 6);
      expect(weights.standard).toBeCloseTo(0.25, 6);
      expect(weights.complex).toBeCloseTo(0.5, 6);
    });

    it("falls back to equal thirds when all task mix weights are zero", () => {
      const weights = normalizeTaskMixWeights({ simple: 0, standard: 0, complex: 0 });
      expect(weights.simple).toBeCloseTo(1 / 3, 6);
      expect(weights.standard).toBeCloseTo(1 / 3, 6);
      expect(weights.complex).toBeCloseTo(1 / 3, 6);
    });

    it("computes exact weighted credit price and cost per task for Core defaults", () => {
      const econ = getWeightedTaskEconomics(
        DEFAULT_INPUTS.plans.core.taskMix,
        DEFAULT_INPUTS.taskEfforts,
      );
      // 0.40 * 0.25 + 0.40 * 1.00 + 0.20 * 3.00 = 1.10
      expect(econ.avgCreditPerTask).toBeCloseTo(1.1, 6);
      // 0.40 * 0.14 + 0.40 * 0.72 + 0.20 * 2.80 = 0.056 + 0.288 + 0.560 = 0.904
      expect(econ.avgCostPerTask).toBeCloseTo(0.904, 6);
      expect(econ.costToCreditRatio).toBeCloseTo(0.904 / 1.1, 6);
    });
  });

  describe("revenue, cost, breakage, and overage formulas", () => {
    it("calculates baseline company totals accurately for default inputs", () => {
      const result = simulatePricing(DEFAULT_INPUTS);

      expect(result.summary.totalUsers).toBeCloseTo(1_000_000, 2);
      expect(result.summary.freeUsers).toBeCloseTo(750_000, 2);
      expect(result.summary.paidUsers).toBeCloseTo(250_000, 2);

      // Subscription revenue: 180k*20 + 60k*100 + 10k*400 = 3.6M + 6.0M + 4.0M = 13.6M
      expect(result.summary.subscriptionRevenue).toBeCloseTo(13_600_000, 2);
      // At default average usage, all plans are within included credits -> 0 overage
      expect(result.summary.overageRevenue).toBeCloseTo(0, 2);
      expect(result.summary.monthlyRevenue).toBeCloseTo(13_600_000, 2);

      // Gross margin is positive and healthy
      expect(result.summary.grossMargin).toBeGreaterThan(5_000_000);
      expect(result.summary.grossMarginPct).toBeCloseTo(
        result.summary.grossMargin / result.summary.monthlyRevenue,
        6,
      );

      // Payment fees = 2.9% of revenue, Support = 250k * $2.00 = $500k
      expect(result.summary.paymentProcessingFees).toBeCloseTo(13_600_000 * 0.029, 2);
      expect(result.summary.supportCosts).toBeCloseTo(500_000, 2);
      expect(result.summary.contributionMargin).toBeCloseTo(
        result.summary.grossMargin -
          result.summary.paymentProcessingFees -
          result.summary.supportCosts,
        2,
      );
    });

    it("applies breakage to reduce included-credit COGS and raises margin", () => {
      const noBreakage = cloneInputs();
      noBreakage.global.breakageRate = 0;

      const withBreakage = cloneInputs();
      withBreakage.global.breakageRate = 25;

      const resNoBreakage = simulatePricing(noBreakage);
      const resWithBreakage = simulatePricing(withBreakage);

      expect(resWithBreakage.summary.totalCogs).toBeCloseTo(
        resNoBreakage.summary.totalCogs * 0.75,
        2,
      );
      expect(resWithBreakage.summary.grossMargin).toBeGreaterThan(
        resNoBreakage.summary.grossMargin,
      );
    });

    it("bills overage on paid plans when usage exceeds included credits, but caps Free", () => {
      const inputs = cloneInputs();
      inputs.global.breakageRate = 0;
      inputs.global.overageBuyRate = 50;
      // Push Free and Core well above included credits
      inputs.plans.free.avgTasksPerUser = 50; // desired = 50 * 0.575 = $28.75 > $5 cap
      inputs.plans.core.avgTasksPerUser = 40; // desired = 40 * 1.10 = $44 > $25 cap

      const freeRes = calculatePlanMetrics(inputs.plans.free, inputs, 100);
      const coreRes = calculatePlanMetrics(inputs.plans.core, inputs, 100);

      // Free gets zero overage revenue and is capped at $5 included credits
      expect(freeRes.overageRevenuePerUser).toBe(0);
      expect(freeRes.deliveredCreditsPerUser).toBeCloseTo(5, 6);

      // Core excess = $44 - $25 = $19; 50% buy rate = $9.50 overage revenue
      expect(coreRes.overageRevenuePerUser).toBeCloseTo(9.5, 6);
      expect(coreRes.revenuePerUser).toBeCloseTo(29.5, 6);
      expect(coreRes.deliveredCreditsPerUser).toBeCloseTo(34.5, 6);
    });

    it("computes Free-to-Paid conversions and paid churn movement", () => {
      const result = simulatePricing(DEFAULT_INPUTS);
      // 750,000 * 2.5% = 18,750 new paid users
      expect(result.summary.monthlyNewPaidUsers).toBeCloseTo(18_750, 2);
      // Churned paid users: 180k*6.5% + 60k*3.5% + 10k*1.5% = 11,700 + 2,100 + 150 = 13,950
      expect(result.summary.monthlyChurnedPaidUsers).toBeCloseTo(13_950, 2);
      expect(result.summary.netMonthlyPaidUserChange).toBeCloseTo(4_800, 2);
    });
  });

  describe("break-even usage formula", () => {
    it("returns 0 tasks for Free plan", () => {
      expect(calculateBreakEvenTasks(DEFAULT_INPUTS.plans.free, DEFAULT_INPUTS)).toBe(0);
    });

    it("finds finite break-even within included credits for Core default", () => {
      // Core: $20 price / $0.904 cost per task = 22.1239 tasks (<= 22.727 cap tasks)
      const be = calculateBreakEvenTasks(DEFAULT_INPUTS.plans.core, DEFAULT_INPUTS);
      expect(be).not.toBeNull();
      expect(be!).toBeCloseTo(20 / 0.904, 4);
    });

    it("returns null (always profitable) for Pro and Enterprise defaults", () => {
      // Pro included credits ($100) cost $83.61 < $100 price, and unit margin on overage is positive
      expect(calculateBreakEvenTasks(DEFAULT_INPUTS.plans.pro, DEFAULT_INPUTS)).toBeNull();
      expect(
        calculateBreakEvenTasks(DEFAULT_INPUTS.plans.enterprise, DEFAULT_INPUTS),
      ).toBeNull();
    });

    it("computes finite break-even above cap when task unit cost exceeds credit price", () => {
      const inputs = cloneInputs();
      // Make all tasks lose money per credit ($1.50 cost vs $1.00 credit price)
      inputs.taskEfforts.simple = { id: "simple", label: "Simple", creditPrice: 1.0, unitCost: 1.5 };
      inputs.taskEfforts.standard = { id: "standard", label: "Standard", creditPrice: 1.0, unitCost: 1.5 };
      inputs.taskEfforts.complex = { id: "complex", label: "Complex", creditPrice: 1.0, unitCost: 1.5 };
      inputs.global.overageBuyRate = 50;
      // Pro: $100 price, $50 included credits -> at cap (50 tasks), cost is $75, margin is +$25
      // Above cap, net loss per task = ($1.50 - $1.00) * 0.50 = $0.25/task -> 100 more tasks -> 150 total
      inputs.plans.pro.monthlyPrice = 100;
      inputs.plans.pro.includedCredits = 50;

      const be = calculateBreakEvenTasks(inputs.plans.pro, inputs);
      expect(be).toBeCloseTo(150, 4);
    });
  });

  describe("heavy user (5x) check", () => {
    it("flags Free as negative gross margin and keeps Pro clearly profitable", () => {
      const freeHeavy = calculateHeavyUserCheck(DEFAULT_INPUTS.plans.free, DEFAULT_INPUTS, 5);
      const coreHeavy = calculateHeavyUserCheck(DEFAULT_INPUTS.plans.core, DEFAULT_INPUTS, 5);
      const proHeavy = calculateHeavyUserCheck(DEFAULT_INPUTS.plans.pro, DEFAULT_INPUTS, 5);

      // Free 5x user hits $5 cap -> negative margin
      expect(freeHeavy.isNegativeGrossMargin).toBe(true);
      expect(freeHeavy.grossMargin).toBeLessThan(0);

      // Core 5x user is right around break-even (thin gross margin, slightly negative contribution margin)
      expect(coreHeavy.grossMarginPct!).toBeLessThan(0.1);
      expect(coreHeavy.isNegativeContributionMargin).toBe(true);

      // Pro 5x user stays comfortably profitable
      expect(proHeavy.isNegativeGrossMargin).toBe(false);
      expect(proHeavy.isNegativeContributionMargin).toBe(false);
      expect(proHeavy.grossMarginPct!).toBeGreaterThan(0.15);
    });
  });

  describe("scenario presets, saving serialization, and hydration", () => {
    it("builds all five pre-loaded scenarios with exact names and parameter changes", () => {
      const presets = buildPresetScenarios();
      expect(presets.map((p) => p.name)).toEqual([
        "Baseline",
        "Raise Core price 20%",
        "Cut Core included credits 25%",
        "Route Simple tasks to a cheaper model (cost -40%)",
        "Usage grows 50% with no price change",
      ]);

      expect(presets[1].inputs.plans.core.monthlyPrice).toBeCloseTo(24, 4);
      expect(presets[2].inputs.plans.core.includedCredits).toBeCloseTo(18.75, 4);
      expect(presets[3].inputs.taskEfforts.simple.unitCost).toBeCloseTo(0.084, 6);
      expect(presets[4].inputs.plans.pro.avgTasksPerUser).toBeCloseTo(97.5, 4);
    });

    it("round-trips saved scenario JSON and safely hydrates partial payloads", () => {
      const custom = cloneInputs();
      custom.plans.pro.monthlyPrice = 125;
      custom.global.breakageRate = 15;

      // Simulate saving to JSONB in Replit Database and reading back
      const serialized = JSON.stringify(custom);
      const restored = hydratePricingInputs(JSON.parse(serialized));

      expect(restored.plans.pro.monthlyPrice).toBe(125);
      expect(restored.global.breakageRate).toBe(15);
      expect(simulatePricing(restored).summary.monthlyRevenue).toBeCloseTo(
        simulatePricing(custom).summary.monthlyRevenue,
        2,
      );

      // Partial/legacy payload fills missing fields from defaults
      const partial = hydratePricingInputs({ plans: { core: { monthlyPrice: 28 } } });
      expect(partial.plans.core.monthlyPrice).toBe(28);
      expect(partial.plans.core.includedCredits).toBe(DEFAULT_INPUTS.plans.core.includedCredits);
      expect(partial.global.totalUsers).toBe(DEFAULT_INPUTS.global.totalUsers);
    });
  });

  describe("price-sensitivity churn risk estimate", () => {
    it("returns zero additional churn risk for Baseline and cost-reduction scenarios", () => {
      const baseRisk = estimateUsersAtRiskOfChurn(DEFAULT_INPUTS, DEFAULT_INPUTS, 1.0);
      expect(baseRisk.additionalUsersAtRisk).toBeCloseTo(0, 6);
      expect(baseRisk.totalEstimatedChurnUsers).toBeCloseTo(13_950, 2);

      const cheaper = cloneInputs();
      cheaper.taskEfforts.simple.unitCost = 0.084;
      const cheaperRisk = estimateUsersAtRiskOfChurn(cheaper, DEFAULT_INPUTS, 1.0);
      expect(cheaperRisk.additionalUsersAtRisk).toBeCloseTo(0, 6);
    });

    it("estimates incremental churn when Core price rises 20% and scales with sensitivity", () => {
      const raiseCore = cloneInputs();
      raiseCore.plans.core.monthlyPrice = 24; // +20%

      // Core: 180,000 users * 6.5% base churn * 20% price rise * 1.0 sensitivity = 2,340 extra users
      const risk1x = estimateUsersAtRiskOfChurn(raiseCore, DEFAULT_INPUTS, 1.0);
      expect(risk1x.additionalUsersAtRisk).toBeCloseTo(2_340, 2);
      expect(risk1x.totalEstimatedChurnUsers).toBeCloseTo(13_950 + 2_340, 2);

      // Sensitivity = 0 yields zero incremental churn risk
      const risk0x = estimateUsersAtRiskOfChurn(raiseCore, DEFAULT_INPUTS, 0);
      expect(risk0x.additionalUsersAtRisk).toBeCloseTo(0, 6);

      // Sensitivity = 1.5 scales linearly
      const risk15x = estimateUsersAtRiskOfChurn(raiseCore, DEFAULT_INPUTS, 1.5);
      expect(risk15x.additionalUsersAtRisk).toBeCloseTo(2_340 * 1.5, 2);
    });

    it("detects churn risk when included credits are cut by 25%", () => {
      const cutCredits = cloneInputs();
      cutCredits.plans.core.includedCredits = 18.75; // -25% included credits

      const risk = estimateUsersAtRiskOfChurn(cutCredits, DEFAULT_INPUTS, 1.0);
      expect(risk.additionalUsersAtRisk).toBeGreaterThan(0);
    });
  });

  describe("tornado sensitivity analysis (±20%)", () => {
    it("ranks key inputs descending by total gross margin swing and signs deltas accurately", () => {
      const tornado = calculateTornadoSensitivity(DEFAULT_INPUTS, 0.2);
      expect(tornado.length).toBeGreaterThanOrEqual(8);

      // Verify descending sort order by spread
      for (let i = 1; i < tornado.length; i++) {
        expect(tornado[i - 1].spread).toBeGreaterThanOrEqual(tornado[i].spread);
      }

      // Higher Pro price -> higher gross margin; lower Pro price -> lower gross margin
      const proPrice = tornado.find((d) => d.id === "pro-price")!;
      expect(proPrice.highDelta).toBeGreaterThan(0);
      expect(proPrice.lowDelta).toBeLessThan(0);
      expect(proPrice.highDelta).toBeCloseTo(1_200_000, 1); // 60k * $20

      // Higher Standard unit cost -> lower gross margin; lower unit cost -> higher gross margin
      const stdCost = tornado.find((d) => d.id === "standard-cost")!;
      expect(stdCost.highDelta).toBeLessThan(0);
      expect(stdCost.lowDelta).toBeGreaterThan(0);
    });
  });

  describe("decision memo numeric fact-checker", () => {
    const sampleScenarios = [
      {
        id: 1,
        name: "Baseline",
        description: "Baseline pricing",
        metrics: {
          monthlyRevenue: 13_600_000,
          grossMargin: 5_365_000,
          grossMarginPct: 39.5,
          contributionMargin: 4_470_600,
          additionalUsersAtRiskOfChurn: 0,
        },
        heavyUsers: [{ planId: "core", grossMargin: 2.82, contributionMargin: -0.31 }],
        assumptions: { totalUsers: 1_000_000, corePrice: 20 },
      },
      {
        id: 2,
        name: "Raise Core price 20%",
        description: "Raise Core to $24/mo",
        metrics: {
          monthlyRevenue: 14_320_000,
          grossMargin: 6_085_000,
          grossMarginPct: 42.5,
          contributionMargin: 5_169_720,
          additionalUsersAtRiskOfChurn: 2_340,
        },
        heavyUsers: [{ planId: "core", grossMargin: 6.82, contributionMargin: 3.58 }],
        assumptions: { totalUsers: 1_000_000, corePrice: 24 },
      },
    ];

    it("verifies memos whose numbers all come from model outputs or pairwise deltas", () => {
      const cleanMemo = `## Decision needed
Decide whether to raise Core from $20 to $24 (up 20%).

## Trade-offs
Monthly revenue rises from $13.60M to $14.32M (+$0.72M), lifting gross margin from 39.5% to 42.5% while putting 2,340 users at risk of churn. Core 5x heavy-user margin moves from $2.82 to $6.82. Monitor leading indicators over the first 30 days.`;

      const audit = verifyMemoNumbers(cleanMemo, sampleScenarios, 1.0);
      expect(audit.totalNumbersChecked).toBeGreaterThan(5);
      expect(audit.flaggedNumbers).toHaveLength(0);
    });

    it("flags invented figures that do not match any model output", () => {
      const hallucinatedMemo = `## Recommendation
Raise Core to $24 to generate $19.50M in revenue and reduce churn by 17% across 88,000 users.`;

      const audit = verifyMemoNumbers(hallucinatedMemo, sampleScenarios, 1.0);
      const flaggedTokens = audit.flaggedNumbers.map((f) => f.token);
      expect(flaggedTokens).toContain("$19.50M");
      expect(flaggedTokens).toContain("17%");
      expect(flaggedTokens).toContain("88,000");
    });
  });
});
