

https://github.com/user-attachments/assets/1a8ab4d2-e858-4323-88c6-6755cf3fdfcc

# AI Agent Pricing Simulator (Vector Build)

An executive pricing decision tool built for the President and Chief of Staff of **Vector Build** (a fictional company selling an AI app-building agent). It models subscription plans, included credit allowances, task effort tiers, overage, breakage, churn, and unit economics in real time, and supports scenario comparison, sensitivity analysis, and AI-drafted decision memos with automated numeric verification.

> *Illustrative model with fictional data. Not any company's actual financials.*

## Key Capabilities

- **Executive Dashboard**: Real-time monthly run-rate KPIs (Monthly Revenue, COGS, Gross Margin in $ and %, Contribution Margin after payment processing fees and support costs, plus Free-to-Paid Conversions vs. Paid Churn), plan breakdown with break-even usage per plan, 5x heavy-user stress tests with negative-margin red flags, and interactive bar charts.
- **Editable Assumptions Panel**: Every global, task-effort (Simple, Standard, Complex), and per-plan (Free, Core, Pro, Enterprise) input is editable with one-line explanatory tooltips and one-click Reset to sample data.
- **Scenario Planning & PostgreSQL Persistence**: Pre-loaded with five executive scenarios (*Baseline*, *Raise Core price 20%*, *Cut Core included credits 25%*, *Route Simple tasks to a cheaper model (cost -40%)*, and *Usage grows 50% with no price change*), plus custom scenario saving, loading, and deletion.
- **Compare Scenarios Page**: Side-by-side comparison of up to four scenarios across Revenue, Gross Margin %, Contribution Margin, Users at Risk of Churn (driven by an editable price-sensitivity elasticity control), and 5x Heavy-User Margin by plan, highlighting the best and worst values in each row.
- **Gross Margin Tornado Chart**: One-at-a-time ±20% sensitivity analysis on any selected scenario, ranking key pricing, unit cost, and usage levers by total gross-margin dollar swing.
- **AI Decision Memo & Numeric Fact-Checker**: Drafts a structured one-page executive decision memo comparing selected scenarios strictly from model outputs, automatically audits every number in the draft against computed model figures, and supports on-screen editing, saving with a scenario, and PDF export.
- **How It's Calculated Page**: Plain-English walkthrough of every formula traced live through the currently loaded assumptions.
- **Animated Product Showcase Video**: A 30-second, 16:9 looping motion-graphics film (`artifacts/pricing-simulator-video/`) built with React and Framer Motion using the simulator's live model figures and a custom instrumental soundtrack.

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Recharts, Radix UI, jsPDF, Wouter
- **Backend**: Node.js, Express 5, PostgreSQL, Drizzle ORM, OpenAPI 3.1 + Orval codegen, Zod
- **AI Integration**: OpenAI (`gpt-6.1-sol`) via Replit AI Integrations with deterministic post-generation numeric verification
- **Testing**: Vitest (20 unit tests covering revenue, COGS, breakage, overage, break-even usage, 5x heavy-user checks, scenario hydration, price-sensitivity churn estimation, ±20% tornado sensitivity, and memo numeric auditing)

## Project Structure

```text
├── artifacts/
│   ├── pricing-simulator/        # React + Vite frontend & pricing calculation engine
│   ├── pricing-simulator-video/  # 30-second 16:9 React/Framer Motion showcase video
│   └── api-server/               # Express 5 API server (scenarios CRUD + AI decision memo)
└── lib/
    ├── api-spec/            # OpenAPI 3.1 contract & Orval codegen config
    ├── api-client-react/    # Generated React Query hooks
    ├── api-zod/             # Generated Zod validation schemas
    └── db/                  # PostgreSQL Drizzle schema & connection
```

## Running Tests & Typecheck

```bash
pnpm run typecheck
pnpm --filter @workspace/pricing-simulator run test
```
