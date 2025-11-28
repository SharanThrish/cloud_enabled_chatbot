import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  messages: defineTable({
    content: v.string(),
    isBot: v.boolean(),
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
  }).index("by_session", ["sessionId"]),
  
  chatSessions: defineTable({
    userId: v.optional(v.id("users")),
    sessionId: v.string(),
    title: v.string(),
  }).index("by_user", ["userId"])
    .index("by_session_id", ["sessionId"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
