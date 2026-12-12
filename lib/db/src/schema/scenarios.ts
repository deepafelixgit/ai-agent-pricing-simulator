import {
  pgTable,
  serial,
  text,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";

export const scenariosTable = pgTable("scenarios", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  isPreset: boolean("is_preset").notNull().default(false),
  inputs: jsonb("inputs").$type<Record<string, unknown>>().notNull(),
  decisionMemo: text("decision_memo").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type ScenarioRow = typeof scenariosTable.$inferSelect;
export type InsertScenarioRow = typeof scenariosTable.$inferInsert;
