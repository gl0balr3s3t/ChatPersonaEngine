import { db } from "./db";
import { toolExecutions, chatMessages, memories, chatters } from "@shared/schema";
import { eq, desc, like, sql } from "drizzle-orm";
import { webSearchService } from "./web-search";
import { embeddingsService } from "./embeddings";
import { storage } from "./storage";
import type { ToolExecution, Bot, Personality, StreamContext } from "@shared/schema";

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, { type: string; description: string }>;
    required: string[];
  };
}

export interface ToolCall {
  name: string;
  arguments: Record<string, any>;
}

export interface ToolResult {
  success: boolean;
  data: any;
  error?: string;
}

export const AVAILABLE_TOOLS: ToolDefinition[] = [
  {
    name: "web_search",
    description: "Search the web for current information about a topic. Use this when you need up-to-date information or facts you don't know.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "The search query to look up",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "check_memory",
    description: "Search your memories for information about a specific person or topic you've discussed before.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "What to search for in memories (person name, topic, etc)",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "lookup_chatter",
    description: "Look up information about a specific chatter/user you've interacted with before.",
    parameters: {
      type: "object",
      properties: {
        username: {
          type: "string",
          description: "The username of the chatter to look up",
        },
      },
      required: ["username"],
    },
  },
  {
    name: "search_chat_history",
    description: "Search through recent chat history for specific messages or topics.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Keywords or phrase to search for in chat history",
        },
      },
      required: ["query"],
    },
  },
];

export class AgentToolExecutor {
  async executeToolCall(
    botId: string,
    tool: ToolCall,
    triggerMessageId?: string
  ): Promise<ToolResult> {
    const [execution] = await db
      .insert(toolExecutions)
      .values({
        botId,
        triggerMessageId: triggerMessageId || null,
        toolName: tool.name,
        input: tool.arguments as any,
        status: "running",
      })
      .returning();

    try {
      let result: ToolResult;

      switch (tool.name) {
        case "web_search":
          result = await this.executeWebSearch(tool.arguments.query);
          break;
        case "check_memory":
          result = await this.executeMemorySearch(botId, tool.arguments.query);
          break;
        case "lookup_chatter":
          result = await this.executeLookupChatter(tool.arguments.username);
          break;
        case "search_chat_history":
          result = await this.executeChatHistorySearch(tool.arguments.query);
          break;
        default:
          result = { success: false, data: null, error: `Unknown tool: ${tool.name}` };
      }

      await db
        .update(toolExecutions)
        .set({
          status: result.success ? "completed" : "failed",
          output: result.data as any,
          error: result.error || null,
          completedAt: new Date(),
        })
        .where(eq(toolExecutions.id, execution.id));

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      
      await db
        .update(toolExecutions)
        .set({
          status: "failed",
          error: errorMessage,
          completedAt: new Date(),
        })
        .where(eq(toolExecutions.id, execution.id));

      return { success: false, data: null, error: errorMessage };
    }
  }

  private async executeWebSearch(query: string): Promise<ToolResult> {
    try {
      const searchResult = await webSearchService.search(query);
      const summary = webSearchService.summarizeResults(searchResult.results);
      
      return {
        success: true,
        data: {
          query: searchResult.query,
          summary,
          resultCount: searchResult.results.length,
          cached: searchResult.cached,
        },
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : "Search failed",
      };
    }
  }

  private async executeMemorySearch(botId: string, query: string): Promise<ToolResult> {
    try {
      const relevantContext = await embeddingsService.findRelevantContext(query, {
        limit: 5,
        includeMemories: true,
        includeChat: false,
        includeChatterFacts: true,
      });

      const textMemories = await db
        .select()
        .from(memories)
        .where(eq(memories.botId, botId))
        .orderBy(desc(memories.createdAt))
        .limit(20);

      const queryLower = query.toLowerCase();
      const matchingMemories = textMemories.filter(
        (m) =>
          m.content.toLowerCase().includes(queryLower) ||
          (m.subject && m.subject.toLowerCase().includes(queryLower))
      );

      const allResults = [
        ...relevantContext,
        ...matchingMemories.map((m) => m.content),
      ];

      const uniqueResults = Array.from(new Set(allResults)).slice(0, 5);

      return {
        success: true,
        data: {
          memories: uniqueResults,
          count: uniqueResults.length,
        },
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : "Memory search failed",
      };
    }
  }

  private async executeLookupChatter(username: string): Promise<ToolResult> {
    try {
      const chatter = await storage.getChatter(username);
      
      if (!chatter) {
        return {
          success: true,
          data: { found: false, message: `No information found about ${username}` },
        };
      }

      return {
        success: true,
        data: {
          found: true,
          displayName: chatter.displayName,
          interactionCount: chatter.interactionCount,
          lastSeen: chatter.lastSeenAt,
          facts: chatter.facts,
          sentiment: chatter.sentiment,
        },
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : "Chatter lookup failed",
      };
    }
  }

  private async executeChatHistorySearch(query: string): Promise<ToolResult> {
    try {
      const relevantContext = await embeddingsService.findRelevantContext(query, {
        limit: 10,
        includeChat: true,
        includeMemories: false,
        includeChatterFacts: false,
      });

      const recentMessages = await db
        .select()
        .from(chatMessages)
        .orderBy(desc(chatMessages.timestamp))
        .limit(100);

      const queryLower = query.toLowerCase();
      const matchingMessages = recentMessages.filter((m) =>
        m.message.toLowerCase().includes(queryLower)
      );

      const allResults = [
        ...relevantContext,
        ...matchingMessages.map((m) => `[${m.displayName}]: ${m.message}`),
      ];

      const uniqueResults = Array.from(new Set(allResults)).slice(0, 10);

      return {
        success: true,
        data: {
          messages: uniqueResults,
          count: uniqueResults.length,
        },
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        error: error instanceof Error ? error.message : "Chat history search failed",
      };
    }
  }

  formatToolResultsForPrompt(results: Map<string, ToolResult>): string {
    if (results.size === 0) {
      return "";
    }

    let prompt = "\n\nTOOL RESULTS:\n";
    
    for (const [toolName, result] of Array.from(results.entries())) {
      prompt += `\n[${toolName}]:\n`;
      if (result.success) {
        if (typeof result.data === "object") {
          prompt += JSON.stringify(result.data, null, 2);
        } else {
          prompt += String(result.data);
        }
      } else {
        prompt += `Error: ${result.error}`;
      }
      prompt += "\n";
    }

    return prompt;
  }
}

export const agentToolExecutor = new AgentToolExecutor();
