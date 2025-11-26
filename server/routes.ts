import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { responseOrchestrator } from "./response-orchestrator";
import { twitchManager } from "./twitch-manager";
import { aiEngine } from "./ai-engine";
import { twitchApi } from "./twitch-api";
import { insertBotSchema, insertPersonalitySchema, insertSettingsSchema, insertMemorySchema, type Bot } from "@shared/schema";
import { z } from "zod";

const TWITCH_CLIENT_ID = process.env.TWITCH_CLIENT_ID;
const TWITCH_CLIENT_SECRET = process.env.TWITCH_CLIENT_SECRET;

if (TWITCH_CLIENT_ID && TWITCH_CLIENT_SECRET) {
  twitchApi.initialize(TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET);
  console.log("[TwitchAPI] Initialized with client credentials");
} else {
  console.log("[TwitchAPI] Not configured - set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET");
}

let wss: WebSocketServer;

function sanitizeBot(bot: Bot): Omit<Bot, 'oauthToken'> & { hasToken: boolean } {
  const { oauthToken, ...rest } = bot;
  return { ...rest, hasToken: !!oauthToken };
}

function broadcast(data: any) {
  if (!wss) return;
  const message = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/api/bots", async (_req: Request, res: Response) => {
    try {
      const bots = await storage.getAllBots();
      const botsWithPersonalities = await Promise.all(
        bots.map(async (bot) => {
          const personality = await storage.getPersonality(bot.id);
          return { ...sanitizeBot(bot), personality };
        })
      );
      res.json(botsWithPersonalities);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch bots" });
    }
  });

  app.get("/api/bots/:id", async (req: Request, res: Response) => {
    try {
      const bot = await storage.getBot(req.params.id);
      if (!bot) {
        return res.status(404).json({ error: "Bot not found" });
      }
      const personality = await storage.getPersonality(bot.id);
      res.json({ ...sanitizeBot(bot), personality });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch bot" });
    }
  });

  app.post("/api/bots", async (req: Request, res: Response) => {
    try {
      const parsed = insertBotSchema.parse(req.body);
      const bot = await storage.createBot(parsed);
      
      const defaultPersonality = {
        botId: bot.id,
        description: `${bot.name} is a friendly Twitch chatter who enjoys hanging out in streams.`,
        backstory: `${bot.name} is a regular viewer who loves to chat and make friends.`,
        personalityProfile: "Friendly and approachable, enjoys casual conversation.",
        responseStyle: "Natural and conversational, matches the energy of the chat.",
        emotionalRange: "Generally positive and supportive, can be playful.",
        writingStyle: "casual lowercase, occasional abbreviations",
        vocabularyLevel: "everyday gamer speak, relatable and chill",
        emoteUsage: "uses emotes naturally when appropriate",
        triggers: [],
        quirks: [],
        catchphrases: [],
        topics: [],
        expertise: [],
        avoidTopics: [],
        exampleDialogues: [],
      };
      await storage.createPersonality(defaultPersonality);
      
      broadcast({ type: "bot:created", bot });
      res.status(201).json(bot);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create bot" });
    }
  });

  app.patch("/api/bots/:id", async (req: Request, res: Response) => {
    try {
      const bot = await storage.updateBot(req.params.id, req.body);
      if (!bot) {
        return res.status(404).json({ error: "Bot not found" });
      }
      broadcast({ type: "bot:updated", bot });
      res.json(bot);
    } catch (error) {
      res.status(500).json({ error: "Failed to update bot" });
    }
  });

  app.delete("/api/bots/:id", async (req: Request, res: Response) => {
    try {
      await storage.deleteBot(req.params.id);
      broadcast({ type: "bot:deleted", id: req.params.id });
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete bot" });
    }
  });

  app.post("/api/bots/:id/connect", async (req: Request, res: Response) => {
    try {
      const success = await responseOrchestrator.connectBot(req.params.id);
      if (success) {
        const bot = await storage.getBot(req.params.id);
        broadcast({ type: "bot:connected", botId: req.params.id, bot });
        res.json({ success: true });
      } else {
        res.status(400).json({ error: "Failed to connect bot" });
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to connect bot" });
    }
  });

  app.post("/api/bots/:id/disconnect", async (req: Request, res: Response) => {
    try {
      await responseOrchestrator.disconnectBot(req.params.id);
      const bot = await storage.getBot(req.params.id);
      broadcast({ type: "bot:disconnected", botId: req.params.id, bot });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to disconnect bot" });
    }
  });

  app.post("/api/bots/:id/message", async (req: Request, res: Response) => {
    try {
      const { message, skipValidation } = req.body;
      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }
      const result = await responseOrchestrator.sendManualMessage(req.params.id, message, skipValidation);
      if (result.success) {
        res.json({ success: true });
      } else {
        res.status(400).json({ error: "Message rejected", reason: result.reason });
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to send message" });
    }
  });

  app.get("/api/validator/stats", async (_req: Request, res: Response) => {
    try {
      const stats = responseOrchestrator.getValidatorStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch validator stats" });
    }
  });

  app.get("/api/bots/:id/personality", async (req: Request, res: Response) => {
    try {
      const personality = await storage.getPersonality(req.params.id);
      if (!personality) {
        return res.status(404).json({ error: "Personality not found" });
      }
      res.json(personality);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch personality" });
    }
  });

  app.patch("/api/bots/:id/personality", async (req: Request, res: Response) => {
    try {
      let personality = await storage.getPersonality(req.params.id);
      if (!personality) {
        const bot = await storage.getBot(req.params.id);
        if (!bot) {
          return res.status(404).json({ error: "Bot not found" });
        }
        personality = await storage.createPersonality({
          botId: req.params.id,
          description: req.body.description || `${bot.name} is a friendly Twitch chatter.`,
          ...req.body,
        });
      } else {
        personality = await storage.updatePersonality(req.params.id, req.body);
      }
      broadcast({ type: "personality:updated", botId: req.params.id, personality });
      res.json(personality);
    } catch (error) {
      res.status(500).json({ error: "Failed to update personality" });
    }
  });

  app.get("/api/bots/:id/memories", async (req: Request, res: Response) => {
    try {
      const type = req.query.type as string | undefined;
      const memories = await storage.getMemories(req.params.id, type);
      res.json(memories);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch memories" });
    }
  });

  app.post("/api/bots/:id/memories", async (req: Request, res: Response) => {
    try {
      const parsed = insertMemorySchema.parse({
        ...req.body,
        botId: req.params.id,
      });
      const memory = await storage.createMemory(parsed);
      broadcast({ type: "memory:created", botId: req.params.id, memory });
      res.status(201).json(memory);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      res.status(500).json({ error: "Failed to create memory" });
    }
  });

  app.get("/api/chat/:channel", async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const messages = await storage.getChatMessages(req.params.channel, limit);
      res.json(messages.reverse());
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch messages" });
    }
  });

  app.get("/api/chat/:channel/recent", async (req: Request, res: Response) => {
    try {
      const minutes = parseInt(req.query.minutes as string) || 30;
      const messages = await storage.getRecentMessages(req.params.channel, minutes);
      res.json(messages.reverse());
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recent messages" });
    }
  });

  app.get("/api/chatters", async (_req: Request, res: Response) => {
    try {
      const chatters = await storage.getAllChatters();
      res.json(chatters);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch chatters" });
    }
  });

  app.get("/api/chatters/:username", async (req: Request, res: Response) => {
    try {
      const chatter = await storage.getChatter(req.params.username);
      if (!chatter) {
        return res.status(404).json({ error: "Chatter not found" });
      }
      res.json(chatter);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch chatter" });
    }
  });

  app.post("/api/chatters/:username/facts", async (req: Request, res: Response) => {
    try {
      const { fact } = req.body;
      if (!fact) {
        return res.status(400).json({ error: "Fact is required" });
      }
      await storage.addChatterFact(req.params.username, fact);
      const chatter = await storage.getChatter(req.params.username);
      res.json(chatter);
    } catch (error) {
      res.status(500).json({ error: "Failed to add fact" });
    }
  });

  app.get("/api/stream/:channel", async (req: Request, res: Response) => {
    try {
      const context = await storage.getStreamContext(req.params.channel);
      res.json(context || { channel: req.params.channel, isLive: false });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch stream context" });
    }
  });

  app.post("/api/stream/:channel/refresh", async (req: Request, res: Response) => {
    try {
      if (!twitchApi.isConfigured()) {
        return res.status(400).json({ 
          error: "Twitch API not configured", 
          message: "Set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET to enable stream metadata" 
        });
      }
      
      const metadata = await twitchApi.getStreamMetadata(req.params.channel);
      
      const context = await storage.updateStreamContext(req.params.channel, {
        channel: metadata.channelName,
        title: metadata.streamTitle,
        category: metadata.gameName,
        gameId: metadata.gameId,
        isLive: metadata.isLive,
        viewerCount: metadata.viewerCount,
        startedAt: metadata.startedAt ? new Date(metadata.startedAt) : null,
        language: metadata.language,
        tags: metadata.tags || [],
        isMature: metadata.isMature,
        broadcasterId: metadata.broadcasterId,
        broadcasterDescription: metadata.broadcasterDescription,
        profileImageUrl: metadata.profileImageUrl,
      });
      
      broadcast({ type: "stream:updated", context });
      res.json({ ...context, metadata });
    } catch (error: any) {
      console.error("[API] Stream refresh error:", error);
      const message = error?.message || "Failed to refresh stream metadata";
      
      if (message.includes("not found")) {
        return res.status(404).json({ error: "Channel not found", message });
      }
      if (message.includes("not configured")) {
        return res.status(400).json({ error: "API not configured", message });
      }
      res.status(500).json({ error: "Failed to refresh stream metadata", message });
    }
  });

  app.get("/api/twitch/status", async (_req: Request, res: Response) => {
    res.json({ 
      configured: twitchApi.isConfigured(),
      message: twitchApi.isConfigured() 
        ? "Twitch API is ready" 
        : "Set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET to enable stream metadata"
    });
  });

  app.patch("/api/stream/:channel", async (req: Request, res: Response) => {
    try {
      const context = await storage.updateStreamContext(req.params.channel, req.body);
      broadcast({ type: "stream:updated", context });
      res.json(context);
    } catch (error) {
      res.status(500).json({ error: "Failed to update stream context" });
    }
  });

  app.get("/api/settings", async (_req: Request, res: Response) => {
    try {
      const settings = await storage.getSettings();
      res.json(settings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch settings" });
    }
  });

  app.patch("/api/settings", async (req: Request, res: Response) => {
    try {
      const settings = await storage.updateSettings(req.body);
      await twitchManager.refreshSettings();
      broadcast({ type: "settings:updated", settings });
      res.json(settings);
    } catch (error) {
      res.status(500).json({ error: "Failed to update settings" });
    }
  });

  app.post("/api/channel/join", async (req: Request, res: Response) => {
    try {
      const { channel } = req.body;
      if (!channel) {
        return res.status(400).json({ error: "Channel is required" });
      }
      await responseOrchestrator.joinChannel(channel);
      broadcast({ type: "channel:joined", channel });
      res.json({ success: true, channel });
    } catch (error) {
      res.status(500).json({ error: "Failed to join channel" });
    }
  });

  app.post("/api/channel/leave", async (req: Request, res: Response) => {
    try {
      const { channel } = req.body;
      if (!channel) {
        return res.status(400).json({ error: "Channel is required" });
      }
      await responseOrchestrator.leaveChannel(channel);
      broadcast({ type: "channel:left", channel });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to leave channel" });
    }
  });

  app.get("/api/status", async (_req: Request, res: Response) => {
    try {
      const status = responseOrchestrator.getStatus();
      const pendingResponses = responseOrchestrator.getPendingResponseCount();
      res.json({ ...status, pendingResponses });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch status" });
    }
  });

  app.post("/api/orchestrator/start", async (_req: Request, res: Response) => {
    try {
      await responseOrchestrator.start();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to start orchestrator" });
    }
  });

  app.post("/api/orchestrator/stop", async (_req: Request, res: Response) => {
    try {
      await responseOrchestrator.stop();
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to stop orchestrator" });
    }
  });

  const httpServer = createServer(app);

  wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    console.log("[WebSocket] Client connected");
    
    ws.send(JSON.stringify({ type: "connected" }));

    ws.on("close", () => {
      console.log("[WebSocket] Client disconnected");
    });
  });

  twitchManager.on("message", (message) => {
    broadcast({ type: "chat:message", message });
  });

  twitchManager.on("botMessage", (data) => {
    broadcast({ type: "chat:botMessage", ...data });
  });

  responseOrchestrator.on("responseQueued", (data) => {
    broadcast({ type: "response:queued", ...data });
  });

  responseOrchestrator.on("responseSent", (data) => {
    broadcast({ type: "response:sent", ...data });
  });

  return httpServer;
}
