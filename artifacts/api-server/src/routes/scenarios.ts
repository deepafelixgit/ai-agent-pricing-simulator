import { Router, type IRouter } from "express";
import { asc, desc, eq } from "drizzle-orm";
import { db, scenariosTable, type ScenarioRow } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  CreateScenarioBody,
  DeleteScenarioParams,
  GenerateDecisionMemoBody,
  GetScenarioParams,
  UpdateScenarioBody,
  UpdateScenarioParams,
} from "@workspace/api-zod";
import { verifyMemoNumbers } from "../lib/memoAudit";

const MEMO_MODEL = "gpt-6.1-sol";

const router: IRouter = Router();

/**
 * Default Vector Build inputs used to pre-load the five executive scenarios.
 */
function buildDefaultInputs() {
  return {
    global: {
      totalUsers: 1_000_000,
      overageBuyRate: 30,
      breakageRate: 20,
      freeToPaidConversionRate: 2.5,
      paymentProcessingFeeRate: 2.9,
      supportCostPerPaidUser: 2.0,
    },
    taskEfforts: {
      simple: { id: "simple", label: "Simple", creditPrice: 0.25, unitCost: 0.14 },
      standard: { id: "standard", label: "Standard", creditPrice: 1.0, unitCost: 0.72 },
      complex: { id: "complex", label: "Complex", creditPrice: 3.0, unitCost: 2.8 },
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
}

function buildPresetRows() {
  const baseline = buildDefaultInputs();

  const raiseCore20 = buildDefaultInputs();
  raiseCore20.plans.core.monthlyPrice = 24;

  const cutCoreCredits25 = buildDefaultInputs();
  cutCoreCredits25.plans.core.includedCredits = 18.75;

  const cheaperSimple = buildDefaultInputs();
  cheaperSimple.taskEfforts.simple.unitCost = 0.084;

  const usageGrows50 = buildDefaultInputs();
  usageGrows50.plans.free.avgTasksPerUser = 6;
  usageGrows50.plans.core.avgTasksPerUser = 24;
  usageGrows50.plans.pro.avgTasksPerUser = 97.5;
  usageGrows50.plans.enterprise.avgTasksPerUser = 285;

  return [
    {
      name: "Baseline",
      description: "Current Vector Build sample pricing sheet and usage assumptions.",
      isPreset: true,
      inputs: baseline as Record<string, unknown>,
    },
    {
      name: "Raise Core price 20%",
      description: "Increase Core subscription from $20 to $24/mo while keeping credits unchanged.",
      isPreset: true,
      inputs: raiseCore20 as Record<string, unknown>,
    },
    {
      name: "Cut Core included credits 25%",
      description: "Reduce Core included credit allowance from $25 to $18.75/mo.",
      isPreset: true,
      inputs: cutCoreCredits25 as Record<string, unknown>,
    },
    {
      name: "Route Simple tasks to a cheaper model (cost -40%)",
      description: "Lower Simple task inference and compute cost from $0.14 to $0.084 per task.",
      isPreset: true,
      inputs: cheaperSimple as Record<string, unknown>,
    },
    {
      name: "Usage grows 50% with no price change",
      description: "Average monthly tasks per user increase 50% across all four plans.",
      isPreset: true,
      inputs: usageGrows50 as Record<string, unknown>,
    },
  ];
}

function serializeScenario(row: ScenarioRow) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isPreset: row.isPreset,
    inputs: row.inputs,
    decisionMemo: row.decisionMemo,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

let seedPromise: Promise<void> | null = null;

async function ensurePresetScenariosSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const existing = await db.select({ id: scenariosTable.id }).from(scenariosTable).limit(1);
      if (existing.length === 0) {
        await db.insert(scenariosTable).values(buildPresetRows());
      }
    })().finally(() => {
      seedPromise = null;
    });
  }
  await seedPromise;
}

router.get("/scenarios", async (req, res) => {
  try {
    await ensurePresetScenariosSeeded();
    const rows = await db
      .select()
      .from(scenariosTable)
      .orderBy(desc(scenariosTable.isPreset), asc(scenariosTable.id));
    res.json(rows.map(serializeScenario));
  } catch (err) {
    req.log.error({ err }, "Failed to list scenarios");
    res.status(500).json({ error: "Failed to load scenarios" });
  }
});

router.post("/scenarios", async (req, res) => {
  const parsed = CreateScenarioBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid scenario payload" });
    return;
  }

  try {
    const [created] = await db
      .insert(scenariosTable)
      .values({
        name: parsed.data.name.trim(),
        description: (parsed.data.description ?? "").trim(),
        isPreset: false,
        inputs: parsed.data.inputs,
        decisionMemo: parsed.data.decisionMemo ?? "",
      })
      .returning();

    res.status(201).json(serializeScenario(created));
  } catch (err) {
    req.log.error({ err }, "Failed to create scenario");
    res.status(500).json({ error: "Failed to save scenario" });
  }
});

router.post("/scenarios/decision-memo", async (req, res) => {
  const parsed = GenerateDecisionMemoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid decision memo request" });
    return;
  }

  const { scenarios, priceSensitivity } = parsed.data;

  const systemPrompt = `You are Chief of Staff to the President of Vector Build, a company selling an AI app-building agent.
Write a crisp, one-page executive decision memo (~450 to 620 words) comparing the selected pricing scenarios.

STRICT NUMERIC INTEGRITY RULE (ZERO EXCEPTIONS):
- Use ONLY numbers explicitly present in the MODEL_DATA JSON below (or exact differences between them), plus "30 days" (for the 30-day leading indicators section) and "5x" (the heavy-user multiplier).
- NEVER invent, guess, or extrapolate any dollar figure, percentage, user count, date, or metric that is not in MODEL_DATA.
- Do not write speculative targets like "reduce churn by 10%" or "save $500K" unless that exact figure is in MODEL_DATA. Describe qualitative mitigations and leading indicators without inventing target numbers.
- Do not use emojis.

REQUIRED STRUCTURE (use these exact markdown ## headings in this exact order):
## Decision needed
## Options considered
## Trade-offs
(Cover revenue, margin, customer impact, churn risk, and competitive risk explicitly.)
## Recommendation
## Risks and mitigations
## Leading indicators to watch in the first 30 days after launch
## Key assumptions behind the recommendation
(End with a concise bullet list of the key model assumptions from MODEL_DATA behind the recommendation.)`;

  const userPrompt = `Draft the one-page executive pricing decision memo comparing these ${scenarios.length} scenario(s) for Vector Build.

MODEL_DATA (sole source of truth for all numbers):
${JSON.stringify({ priceSensitivity, scenarios }, null, 2)}`;

  try {
    const completion = await openai.chat.completions.create({
      model: MEMO_MODEL,
      max_completion_tokens: 8192,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const memo = (completion.choices[0]?.message?.content ?? "").trim();
    if (!memo) {
      res.status(500).json({ error: "AI returned an empty decision memo" });
      return;
    }

    const audit = verifyMemoNumbers(memo, scenarios, priceSensitivity);

    res.json({
      memo,
      audit,
      model: MEMO_MODEL,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to generate decision memo");
    res.status(500).json({ error: "Failed to generate decision memo" });
  }
});

router.get("/scenarios/:id", async (req, res) => {
  const parsed = GetScenarioParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid scenario ID" });
    return;
  }

  try {
    const [row] = await db
      .select()
      .from(scenariosTable)
      .where(eq(scenariosTable.id, parsed.data.id));

    if (!row) {
      res.status(404).json({ error: "Scenario not found" });
      return;
    }

    res.json(serializeScenario(row));
  } catch (err) {
    req.log.error({ err }, "Failed to fetch scenario");
    res.status(500).json({ error: "Failed to fetch scenario" });
  }
});

router.patch("/scenarios/:id", async (req, res) => {
  const paramsParsed = UpdateScenarioParams.safeParse({ id: Number(req.params.id) });
  if (!paramsParsed.success) {
    res.status(400).json({ error: "Invalid scenario ID" });
    return;
  }

  const bodyParsed = UpdateScenarioBody.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({ error: bodyParsed.error.issues[0]?.message ?? "Invalid update payload" });
    return;
  }

  try {
    const updates: Partial<typeof scenariosTable.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (bodyParsed.data.name !== undefined) updates.name = bodyParsed.data.name.trim();
    if (bodyParsed.data.description !== undefined) updates.description = bodyParsed.data.description.trim();
    if (bodyParsed.data.inputs !== undefined) updates.inputs = bodyParsed.data.inputs;
    if (bodyParsed.data.decisionMemo !== undefined) updates.decisionMemo = bodyParsed.data.decisionMemo;

    const [updated] = await db
      .update(scenariosTable)
      .set(updates)
      .where(eq(scenariosTable.id, paramsParsed.data.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Scenario not found" });
      return;
    }

    res.json(serializeScenario(updated));
  } catch (err) {
    req.log.error({ err }, "Failed to update scenario");
    res.status(500).json({ error: "Failed to update scenario" });
  }
});

router.delete("/scenarios/:id", async (req, res) => {
  const parsed = DeleteScenarioParams.safeParse({ id: Number(req.params.id) });
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid scenario ID" });
    return;
  }

  try {
    const [deleted] = await db
      .delete(scenariosTable)
      .where(eq(scenariosTable.id, parsed.data.id))
      .returning();

    if (!deleted) {
      res.status(404).json({ error: "Scenario not found" });
      return;
    }

    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete scenario");
    res.status(500).json({ error: "Failed to delete scenario" });
  }
});

export default router;
