export interface MemoFlaggedNumber {
  token: string;
  context: string;
  reason: string;
}

export interface MemoNumericAudit {
  totalNumbersChecked: number;
  verifiedCount: number;
  flaggedNumbers: MemoFlaggedNumber[];
}

export interface MemoScenarioInput {
  id: number;
  name: string;
  description: string;
  metrics: Record<string, unknown>;
  heavyUsers: Array<Record<string, unknown>>;
  assumptions: Record<string, unknown>;
}

/**
 * Recursively collects every finite numeric value from an arbitrary JSON object,
 * including numbers embedded in scenario names (e.g. "20%", "25%", "40%", "50%").
 */
function collectNumbers(value: unknown, out: Set<number>): void {
  if (typeof value === "number" && Number.isFinite(value)) {
    const abs = Math.abs(value);
    out.add(abs);
    // Also allow percentage form for ratios in [0, 1] and decimal form for percentages
    if (abs > 0 && abs <= 1) {
      out.add(abs * 100);
    }
    return;
  }
  if (typeof value === "string") {
    const matches = value.match(/\d[\d,]*(?:\.\d+)?/g);
    if (matches) {
      for (const m of matches) {
        const n = Number(m.replace(/,/g, ""));
        if (Number.isFinite(n)) out.add(Math.abs(n));
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectNumbers(item, out);
    return;
  }
  if (value && typeof value === "object") {
    for (const v of Object.values(value as Record<string, unknown>)) {
      collectNumbers(v, out);
    }
  }
}

/**
 * Builds the complete set of allowed numeric values derived solely from the
 * model outputs passed to the AI (including pairwise deltas between scenarios
 * on top-level metrics and heavy-user margins, plus structural prompt constants
 * like 30 days and 5x heavy user).
 */
export function buildAllowedNumberSet(
  scenarios: MemoScenarioInput[],
  priceSensitivity: number,
): number[] {
  const allowed = new Set<number>([
    0,
    1,
    2,
    3,
    4,
    5, // 5x heavy-user multiplier
    30, // first 30 days after launch
    100, // 100% reference
    Math.abs(priceSensitivity),
  ]);

  for (const s of scenarios) {
    collectNumbers(s.name, allowed);
    collectNumbers(s.description, allowed);
    collectNumbers(s.metrics, allowed);
    collectNumbers(s.heavyUsers, allowed);
    collectNumbers(s.assumptions, allowed);
  }

  // Add pairwise deltas across compared scenarios for top-level numeric metrics
  const metricKeys = new Set<string>();
  for (const s of scenarios) {
    for (const [k, v] of Object.entries(s.metrics)) {
      if (typeof v === "number" && Number.isFinite(v)) metricKeys.add(k);
    }
  }
  for (const key of metricKeys) {
    for (let i = 0; i < scenarios.length; i++) {
      for (let j = i + 1; j < scenarios.length; j++) {
        const a = scenarios[i].metrics[key];
        const b = scenarios[j].metrics[key];
        if (typeof a === "number" && typeof b === "number") {
          const diff = Math.abs(a - b);
          allowed.add(diff);
          if (diff <= 1) allowed.add(diff * 100);
          if (Math.abs(a) > 0) allowed.add((diff / Math.abs(a)) * 100);
          if (Math.abs(b) > 0) allowed.add((diff / Math.abs(b)) * 100);
        }
      }
    }
  }

  // Add pairwise deltas across heavy-user margins per plan
  for (let i = 0; i < scenarios.length; i++) {
    for (let j = i + 1; j < scenarios.length; j++) {
      for (const ha of scenarios[i].heavyUsers) {
        const hb = scenarios[j].heavyUsers.find((u) => u.planId === ha.planId);
        if (!hb) continue;
        for (const field of ["grossMargin", "contributionMargin", "revenue", "cogs"]) {
          const a = ha[field];
          const b = hb[field];
          if (typeof a === "number" && typeof b === "number") {
            allowed.add(Math.abs(a - b));
          }
        }
      }
    }
  }

  return Array.from(allowed);
}

/**
 * Parses a numeric token like "$14.32M", "-$0.31", "42.5%", "2,340", "5x" into
 * its absolute numeric value.
 */
function parseTokenValue(rawToken: string): { value: number; isPercent: boolean } | null {
  const cleaned = rawToken.trim();
  const isPercent = cleaned.endsWith("%");
  const m = cleaned.match(/([+-]?)\s*\$?\s*(\d[\d,]*(?:\.\d+)?)\s*([KMBkmb])?%?[xX]?$/);
  if (!m) return null;

  const base = Number(m[2].replace(/,/g, ""));
  if (!Number.isFinite(base)) return null;

  const suffix = (m[3] ?? "").toUpperCase();
  const mult = suffix === "B" ? 1e9 : suffix === "M" ? 1e6 : suffix === "K" ? 1e3 : 1;
  return { value: Math.abs(base * mult), isPercent };
}

function matchesAllowed(value: number, allowed: number[]): boolean {
  for (const candidate of allowed) {
    if (candidate === 0 && value === 0) return true;
    const absDiff = Math.abs(value - candidate);
    // Allow minor display rounding (e.g. 13.60M vs 13,600,000 or 39.5% vs 39.48%)
    const relTol = Math.max(Math.abs(candidate), 1) * 0.008;
    const absTol = value < 10 ? 0.025 : value < 100 ? 0.15 : 1.0;
    if (absDiff <= Math.max(relTol, absTol)) {
      return true;
    }
  }
  return false;
}

/**
 * Audits every numeric figure in a drafted decision memo against the allowed
 * numbers computed by the pricing model. Flags any number that does not match.
 */
export function verifyMemoNumbers(
  memoText: string,
  scenarios: MemoScenarioInput[],
  priceSensitivity: number,
): MemoNumericAudit {
  const allowed = buildAllowedNumberSet(scenarios, priceSensitivity);

  // Match currency figures, percentages, multipliers, and standalone numbers
  const tokenRegex = /(?:[+-]?\$\d[\d,]*(?:\.\d+)?[KMBkmb]?|[+-]?\d[\d,]*(?:\.\d+)?(?:[KMBkmb]|%|x\b)?)/g;

  let totalNumbersChecked = 0;
  let verifiedCount = 0;
  const flaggedNumbers: MemoFlaggedNumber[] = [];

  const lines = memoText.split("\n");
  for (const line of lines) {
    // Strip leading markdown numbered list prefix ("1. ", "2) ") so section/list indices aren't audited
    const trimmedStart = line.replace(/^\s*(?:#+\s*)?\d+[.)]\s+/, "");
    let match: RegExpExecArray | null;
    tokenRegex.lastIndex = 0;

    while ((match = tokenRegex.exec(trimmedStart)) !== null) {
      const token = match[0];
      const idx = match.index;

      // Skip tokens embedded inside words/identifiers like "v1" or "gpt-6.1"
      const charBefore = idx > 0 ? trimmedStart[idx - 1] : " ";
      if (/[a-zA-Z]/.test(charBefore)) continue;

      const parsed = parseTokenValue(token);
      if (!parsed) continue;

      totalNumbersChecked += 1;

      const isMatch =
        matchesAllowed(parsed.value, allowed) ||
        (parsed.isPercent && matchesAllowed(parsed.value / 100, allowed));

      if (isMatch) {
        verifiedCount += 1;
      } else {
        const start = Math.max(0, idx - 32);
        const end = Math.min(trimmedStart.length, idx + token.length + 32);
        const context = `${start > 0 ? "..." : ""}${trimmedStart.slice(start, end).trim()}${end < trimmedStart.length ? "..." : ""}`;
        flaggedNumbers.push({
          token,
          context,
          reason: "Does not match any figure computed by the pricing model.",
        });
      }
    }
  }

  return {
    totalNumbersChecked,
    verifiedCount,
    flaggedNumbers,
  };
}
