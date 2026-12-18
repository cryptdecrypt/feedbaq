import { pgTable, serial, text, integer, timestamp, jsonb, real, boolean } from "drizzle-orm/pg-core";

export const feedback = pgTable("feedback", {
  id: serial("id").primaryKey(),
  text: text("text").notNull(),
  textHash: text("text_hash").notNull().unique(),
  source: text("source").notNull().default("csv"),
  rating: integer("rating"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  status: text("status").notNull().default("pending"), // pending | done | error
  category: text("category"),
  labels: jsonb("labels"),
  urgency: real("urgency"),
  sentiment: real("sentiment"),
  churnRisk: real("churn_risk"),
  needsHuman: boolean("needs_human"),
  topics: jsonb("topics"),
  workflow: text("workflow").notNull().default("new"), // new | reviewed | replied | resolved
  assigneeId: integer("assignee_id"),
  error: text("error"),
});

export const topic = pgTable("topic", {
  key: text("key").primaryKey(),
  label: text("label").notNull(),
  description: text("description").notNull(),
  position: integer("position").notNull().default(0),
});
