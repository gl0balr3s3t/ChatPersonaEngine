import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, timestamp, jsonb, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const bots = pgTable("bots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  username: text("username").notNull().unique(),
  oauthToken: text("oauth_token"),
  status: text("status").notNull().default("offline"),
  color: text("color").notNull().default("#8b5cf6"),
  messagesSentToday: integer("messages_sent_today").notNull().default(0),
  lastActiveAt: timestamp("last_active_at"),
  isEnabled: boolean("is_enabled").notNull().default(true),
});

export const botsRelations = relations(bots, ({ one, many }) => ({
  personality: one(personalities),
  memories: many(memories),
  sentMessages: many(chatMessages),
}));

export const personalities = pgTable("personalities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  botId: varchar("bot_id").notNull().references(() => bots.id),
  
  // Core identity
  description: text("description").notNull(),
  backstory: text("backstory").notNull().default(""),
  
  // Rich personality profile (replaces numeric sliders)
  personalityProfile: text("personality_profile").notNull().default(""),
  responseStyle: text("response_style").notNull().default(""),
  emotionalRange: text("emotional_range").notNull().default(""),
  
  // Communication patterns
  writingStyle: text("writing_style").notNull().default("casual lowercase, uses abbreviations like 'lol' and 'ngl', occasional typos"),
  vocabularyLevel: text("vocabulary_level").notNull().default("everyday casual gamer speak"),
  emoteUsage: text("emote_usage").notNull().default("uses Twitch emotes naturally: LUL, KEKW, PogChamp, Sadge"),
  
  // Behavioral traits
  triggers: text("triggers").array().notNull().default(sql`'{}'::text[]`),
  quirks: text("quirks").array().notNull().default(sql`'{}'::text[]`),
  catchphrases: text("catchphrases").array().notNull().default(sql`'{}'::text[]`),
  
  // Knowledge domains
  topics: text("topics").array().notNull().default(sql`'{}'::text[]`),
  expertise: text("expertise").array().notNull().default(sql`'{}'::text[]`),
  avoidTopics: text("avoid_topics").array().notNull().default(sql`'{}'::text[]`),
  
  // Example interactions
  exampleDialogues: text("example_dialogues").array().notNull().default(sql`'{}'::text[]`),
  
  // Legacy fields for backward compatibility (deprecated)
  humor: integer("humor").notNull().default(50),
  formality: integer("formality").notNull().default(50),
  enthusiasm: integer("enthusiasm").notNull().default(50),
  technicality: integer("technicality").notNull().default(50),
  sass: integer("sass").notNull().default(50),
});

export const personalitiesRelations = relations(personalities, ({ one }) => ({
  bot: one(bots, {
    fields: [personalities.botId],
    references: [bots.id],
  }),
}));

export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull(),
  displayName: text("display_name").notNull(),
  message: text("message").notNull(),
  color: text("color").notNull().default("#ffffff"),
  isBot: boolean("is_bot").notNull().default(false),
  botId: varchar("bot_id").references(() => bots.id),
  channel: text("channel").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  bot: one(bots, {
    fields: [chatMessages.botId],
    references: [bots.id],
  }),
}));

export const memories = pgTable("memories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  botId: varchar("bot_id").notNull().references(() => bots.id),
  type: text("type").notNull(),
  content: text("content").notNull(),
  subject: text("subject"),
  importance: real("importance").notNull().default(0.5),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at"),
  metadata: jsonb("metadata"),
});

export const memoriesRelations = relations(memories, ({ one }) => ({
  bot: one(bots, {
    fields: [memories.botId],
    references: [bots.id],
  }),
}));

export const chatters = pgTable("chatters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  color: text("color").notNull().default("#ffffff"),
  interactionCount: integer("interaction_count").notNull().default(0),
  lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
  facts: text("facts").array().notNull().default(sql`'{}'::text[]`),
  sentiment: text("sentiment").notNull().default("neutral"),
  metadata: jsonb("metadata"),
});

export const streamContext = pgTable("stream_context", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  channel: text("channel").notNull().unique(),
  title: text("title"),
  category: text("category"),
  gameId: text("game_id"),
  isLive: boolean("is_live").notNull().default(false),
  viewerCount: integer("viewer_count").notNull().default(0),
  startedAt: timestamp("started_at"),
  language: text("language"),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  isMature: boolean("is_mature").notNull().default(false),
  broadcasterId: text("broadcaster_id"),
  broadcasterDescription: text("broadcaster_description"),
  profileImageUrl: text("profile_image_url"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  id: varchar("id").primaryKey().default("default"),
  targetChannel: text("target_channel").notNull().default(""),
  autoRespond: boolean("auto_respond").notNull().default(true),
  respondToMentions: boolean("respond_to_mentions").notNull().default(true),
  respondToQuestions: boolean("respond_to_questions").notNull().default(true),
  interBotChat: boolean("inter_bot_chat").notNull().default(true),
  minResponseDelay: integer("min_response_delay").notNull().default(2),
  maxResponseDelay: integer("max_response_delay").notNull().default(15),
  messageSpacing: integer("message_spacing").notNull().default(30),
  maxMessagesPerMinute: integer("max_messages_per_minute").notNull().default(5),
  memoryRetention: text("memory_retention").notNull().default("long"),
  shortTermMinutes: integer("short_term_minutes").notNull().default(30),
  midTermHours: integer("mid_term_hours").notNull().default(24),
  logMessages: boolean("log_messages").notNull().default(true),
  debugMode: boolean("debug_mode").notNull().default(false),
});

export const messageQueue = pgTable("message_queue", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  botId: varchar("bot_id").notNull().references(() => bots.id),
  message: text("message").notNull(),
  scheduledFor: timestamp("scheduled_for").notNull(),
  status: text("status").notNull().default("pending"),
  triggerMessageId: varchar("trigger_message_id"),
  responseType: text("response_type").notNull().default("auto"),
  priority: integer("priority").notNull().default(0),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  lastError: text("last_error"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  processedAt: timestamp("processed_at"),
});

// Embeddings table for semantic vector search
export const embeddings = pgTable("embeddings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sourceType: text("source_type").notNull(), // 'chat_message', 'memory', 'chatter_fact'
  sourceId: varchar("source_id").notNull(),
  content: text("content").notNull(),
  embedding: real("embedding").array().notNull(), // OpenAI embeddings are 1536 dimensions
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Tool execution logs for agent actions
export const toolExecutions = pgTable("tool_executions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  botId: varchar("bot_id").notNull().references(() => bots.id),
  triggerMessageId: varchar("trigger_message_id"),
  toolName: text("tool_name").notNull(), // 'web_search', 'db_query', 'reference_check'
  input: jsonb("input").notNull(),
  output: jsonb("output"),
  status: text("status").notNull().default("pending"), // 'pending', 'running', 'completed', 'failed'
  startedAt: timestamp("started_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
  error: text("error"),
});

// Web search cache
export const webSearchCache = pgTable("web_search_cache", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  query: text("query").notNull(),
  results: jsonb("results").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
});

export const messageQueueRelations = relations(messageQueue, ({ one }) => ({
  bot: one(bots, {
    fields: [messageQueue.botId],
    references: [bots.id],
  }),
}));

export const insertBotSchema = createInsertSchema(bots).omit({ id: true });
export const insertPersonalitySchema = createInsertSchema(personalities).omit({ id: true });
export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({ id: true });
export const insertMemorySchema = createInsertSchema(memories).omit({ id: true });
export const insertChatterSchema = createInsertSchema(chatters).omit({ id: true });
export const insertStreamContextSchema = createInsertSchema(streamContext).omit({ id: true });
export const insertSettingsSchema = createInsertSchema(settings);
export const insertMessageQueueSchema = createInsertSchema(messageQueue).omit({ id: true });
export const insertEmbeddingSchema = createInsertSchema(embeddings).omit({ id: true });
export const insertToolExecutionSchema = createInsertSchema(toolExecutions).omit({ id: true });
export const insertWebSearchCacheSchema = createInsertSchema(webSearchCache).omit({ id: true });

export type Bot = typeof bots.$inferSelect;
export type InsertBot = z.infer<typeof insertBotSchema>;
export type Personality = typeof personalities.$inferSelect;
export type InsertPersonality = z.infer<typeof insertPersonalitySchema>;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type Memory = typeof memories.$inferSelect;
export type InsertMemory = z.infer<typeof insertMemorySchema>;
export type Chatter = typeof chatters.$inferSelect;
export type InsertChatter = z.infer<typeof insertChatterSchema>;
export type StreamContext = typeof streamContext.$inferSelect;
export type InsertStreamContext = z.infer<typeof insertStreamContextSchema>;
export type Settings = typeof settings.$inferSelect;
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type QueuedMessage = typeof messageQueue.$inferSelect;
export type InsertQueuedMessage = z.infer<typeof insertMessageQueueSchema>;
export type Embedding = typeof embeddings.$inferSelect;
export type InsertEmbedding = z.infer<typeof insertEmbeddingSchema>;
export type ToolExecution = typeof toolExecutions.$inferSelect;
export type InsertToolExecution = z.infer<typeof insertToolExecutionSchema>;
export type WebSearchCache = typeof webSearchCache.$inferSelect;
export type InsertWebSearchCache = z.infer<typeof insertWebSearchCacheSchema>;

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
