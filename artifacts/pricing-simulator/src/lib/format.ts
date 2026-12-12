export function fmtMoney(v: number, compact = true): string {
  const sign = v < 0 ? "-" : "";
  const a = Math.abs(v);
  if (compact && a >= 1_000_000) return `${sign}$${(a / 1_000_000).toFixed(2)}M`;
  if (compact && a >= 10_000) return `${sign}$${(a / 1_000).toFixed(1)}K`;
  return `${sign}$${a.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtPct(v: number | null, digits = 1): string {
  if (v === null || !Number.isFinite(v)) return "n/a";
  return `${(v * 100).toFixed(digits)}%`;
}

export function fmtInt(v: number): string {
  return Math.round(v).toLocaleString("en-US");
}

export function fmtCompactInt(v: number): string {
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (a >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  return fmtInt(v);
}

export function fmtBreakEven(v: number | null): string {
  if (v === null) return "Always profitable";
  if (v === 0) return "0 tasks";
  return `${v.toFixed(1)} tasks/mo`;
}
