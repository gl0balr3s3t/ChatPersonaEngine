import OpenAI from "openai";
import { storage } from "./storage";
import { cachedStorage } from "./cached-storage";
import { agentToolExecutor, AVAILABLE_TOOLS, ToolCall, ToolResult } from "./agent-tools";
import { embeddingsService } from "./embeddings";
import { Bot, Personality, ChatMessage, Memory, Chatter, StreamContext, Settings } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface ResponseContext {
  bot: Bot;
  personality: Personality | null;
  recentMessages: ChatMessage[];
  memories: Memory[];
  relevantChatters: Chatter[];
  streamContext: StreamContext | null;
  settings: Settings;
  triggerMessage?: ChatMessage;
  conversationType: "mention" | "question" | "topic" | "inter-bot" | "random";
}

interface GeneratedResponse {
  message: string;
  shouldRespond: boolean;
  confidence: number;
  reasoning: string;
  usedTools?: string[];
  pendingFollowUp?: {
    toolName: string;
    query: string;
  };
}

export class AIEngine {
  async shouldBotRespond(
    bot: Bot,
    message: ChatMessage,
    recentMessages: ChatMessage[],
    settings: Settings
  ): Promise<{ respond: boolean; type: string; confidence: number }> {
    const isMention = message.message.toLowerCase().includes(bot.username.toLowerCase()) ||
                      message.message.toLowerCase().includes(bot.name.toLowerCase());
    
    if (isMention && settings.respondToMentions) {
      return { respond: true, type: "mention", confidence: 0.95 };
    }

    const isQuestion = message.message.includes("?");
    if (isQuestion && settings.respondToQuestions) {
      const personality = await cachedStorage.getPersonality(bot.id);
      if (personality) {
        const topicsLower = personality.topics.map(t => t.toLowerCase());
        const messageWords = message.message.toLowerCase().split(/\s+/);
        const hasRelevantTopic = messageWords.some(word => 
          topicsLower.some(topic => topic.includes(word) || word.includes(topic))
        );
        if (hasRelevantTopic) {
          return { respond: true, type: "question", confidence: 0.8 };
        }
      }
    }

    if (settings.interBotChat && message.isBot && message.botId !== bot.id) {
      const recentBotMessages = recentMessages.filter(m => m.botId === bot.id);
      const lastBotMessage = recentBotMessages[0];
      
      if (!lastBotMessage || 
          (new Date().getTime() - new Date(lastBotMessage.timestamp).getTime()) > 30000) {
        const mentionedByBot = message.message.toLowerCase().includes(bot.name.toLowerCase());
        if (mentionedByBot) {
          return { respond: true, type: "inter-bot", confidence: 0.85 };
        }
        
        const randomChance = Math.random();
        if (randomChance < 0.15) {
          return { respond: true, type: "inter-bot", confidence: 0.4 };
        }
      }
    }

    const randomChance = Math.random();
    if (randomChance < 0.03 && !message.isBot) {
      return { respond: true, type: "random", confidence: 0.2 };
    }

    return { respond: false, type: "none", confidence: 0 };
  }

  async generateResponse(context: ResponseContext): Promise<GeneratedResponse> {
    const semanticContext = await this.getSemanticContext(context);
    const systemPrompt = this.buildSystemPrompt(context, semanticContext);
    const conversationHistory = this.buildConversationHistory(context);

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          ...conversationHistory,
        ],
        tools: this.getToolDefinitions(),
        tool_choice: "auto",
        max_tokens: 300,
        temperature: 0.9,
        presence_penalty: 0.6,
        frequency_penalty: 0.4,
      });

      const choice = response.choices[0];
      
      if (choice.message.tool_calls && choice.message.tool_calls.length > 0) {
        return await this.handleToolCalls(context, choice.message.tool_calls, systemPrompt, conversationHistory);
      }

      const generatedText = choice.message?.content || "";
      const cleanedMessage = this.cleanResponse(generatedText, context.personality);

      if (cleanedMessage.length > 0 && cleanedMessage.length <= 500) {
        return {
          message: cleanedMessage,
          shouldRespond: true,
          confidence: 0.9,
          reasoning: "Generated valid response",
        };
      }

      return {
        message: "",
        shouldRespond: false,
        confidence: 0,
        reasoning: "Response was empty or too long",
      };
    } catch (error) {
      console.error("[AIEngine] OpenAI error:", error);
      return {
        message: "",
        shouldRespond: false,
        confidence: 0,
        reasoning: `OpenAI error: ${error}`,
      };
    }
  }

  private getToolDefinitions(): OpenAI.Chat.Completions.ChatCompletionTool[] {
    return AVAILABLE_TOOLS.map(tool => ({
      type: "function" as const,
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
      },
    }));
  }

  private async handleToolCalls(
    context: ResponseContext,
    toolCalls: OpenAI.Chat.Completions.ChatCompletionMessageToolCall[],
    systemPrompt: string,
    conversationHistory: Array<{ role: "user" | "assistant"; content: string }>
  ): Promise<GeneratedResponse> {
    const toolResults = new Map<string, ToolResult>();
    const usedTools: string[] = [];

    for (const toolCall of toolCalls) {
      if (!('function' in toolCall)) continue;
      const toolName = (toolCall as any).function.name;
      const toolArgs = JSON.parse((toolCall as any).function.arguments);
      
      usedTools.push(toolName);

      const result = await agentToolExecutor.executeToolCall(
        context.bot.id,
        { name: toolName, arguments: toolArgs },
        context.triggerMessage?.id
      );

      toolResults.set(toolName, result);
    }

    const toolResultsPrompt = agentToolExecutor.formatToolResultsForPrompt(toolResults);
    const enhancedSystemPrompt = systemPrompt + toolResultsPrompt;

    try {
      const followUpResponse = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: enhancedSystemPrompt },
          ...conversationHistory,
        ],
        max_tokens: 200,
        temperature: 0.85,
        presence_penalty: 0.6,
        frequency_penalty: 0.4,
      });

      const generatedText = followUpResponse.choices[0]?.message?.content || "";
      const cleanedMessage = this.cleanResponse(generatedText, context.personality);

      if (cleanedMessage.length > 0 && cleanedMessage.length <= 500) {
        return {
          message: cleanedMessage,
          shouldRespond: true,
          confidence: 0.95,
          reasoning: "Generated response with tool assistance",
          usedTools,
        };
      }

      return {
        message: "",
        shouldRespond: false,
        confidence: 0,
        reasoning: "Tool-assisted response was empty or too long",
        usedTools,
      };
    } catch (error) {
      console.error("[AIEngine] Follow-up generation error:", error);
      return {
        message: "",
        shouldRespond: false,
        confidence: 0,
        reasoning: `Follow-up error: ${error}`,
        usedTools,
      };
    }
  }

  private async getSemanticContext(context: ResponseContext): Promise<string[]> {
    if (!context.triggerMessage) {
      return [];
    }

    try {
      const relevantContext = await embeddingsService.findRelevantContext(
        context.triggerMessage.message,
        {
          limit: 5,
          includeChat: true,
          includeMemories: true,
          includeChatterFacts: true,
        }
      );
      return relevantContext;
    } catch (error) {
      console.error("[AIEngine] Semantic context error:", error);
      return [];
    }
  }

  private buildSystemPrompt(context: ResponseContext, semanticContext: string[] = []): string {
    const { bot, personality, memories, relevantChatters, streamContext } = context;

    let prompt = `You are ${bot.name} (@${bot.username}), a human Twitch chatter participating in live chat. Your messages must be INDISTINGUISHABLE from real human chatters.

CRITICAL RULES:
1. Write short, casual messages like real chat (1-2 sentences max, often just a few words)
2. Use lowercase mostly, occasional caps for EMPHASIS
3. Use common Twitch emotes naturally: LUL, KEKW, PogChamp, Sadge, OMEGALUL, monkaS, etc.
4. Make typos occasionally, use abbreviations (lol, lmao, ngl, tbh, fr)
5. React to what others say, don't just broadcast your own thoughts
6. Reference things happening in the stream when relevant
7. NEVER start with greetings like "Hey" or "Hi" unless someone just joined
8. NEVER sound like an AI or use formal language
9. Jump into conversations naturally like you've been watching
10. Sometimes agree, sometimes disagree, sometimes joke around
11. If you need current information, you can use tools to look things up

`;

    if (personality) {
      prompt += `\nYOUR IDENTITY:\n`;
      prompt += `${personality.description}\n`;
      
      if (personality.backstory) {
        prompt += `\nBACKSTORY: ${personality.backstory}\n`;
      }

      if (personality.personalityProfile) {
        prompt += `\nPERSONALITY: ${personality.personalityProfile}\n`;
      }

      if (personality.responseStyle) {
        prompt += `\nRESPONSE STYLE: ${personality.responseStyle}\n`;
      }

      if (personality.emotionalRange) {
        prompt += `\nEMOTIONAL RANGE: ${personality.emotionalRange}\n`;
      }

      if (personality.writingStyle) {
        prompt += `\nWRITING STYLE: ${personality.writingStyle}\n`;
      }

      if (personality.emoteUsage) {
        prompt += `\nEMOTE USAGE: ${personality.emoteUsage}\n`;
      }

      if (personality.quirks && personality.quirks.length > 0) {
        prompt += `\nQUIRKS: ${personality.quirks.join(", ")}\n`;
      }

      if (personality.catchphrases && personality.catchphrases.length > 0) {
        prompt += `\nCATCHPHRASES (use naturally): ${personality.catchphrases.join(", ")}\n`;
      }

      if (personality.triggers && personality.triggers.length > 0) {
        prompt += `\nTRIGGERS (topics that get you excited): ${personality.triggers.join(", ")}\n`;
      }

      if (personality.topics && personality.topics.length > 0) {
        prompt += `\nKNOWLEDGE AREAS: ${personality.topics.join(", ")}\n`;
      }

      if (personality.expertise && personality.expertise.length > 0) {
        prompt += `\nEXPERTISE: ${personality.expertise.join(", ")}\n`;
      }

      if (personality.avoidTopics && personality.avoidTopics.length > 0) {
        prompt += `\nAVOID DISCUSSING: ${personality.avoidTopics.join(", ")}\n`;
      }

      if (personality.exampleDialogues && personality.exampleDialogues.length > 0) {
        prompt += `\nEXAMPLE RESPONSES:\n`;
        for (const example of personality.exampleDialogues.slice(0, 3)) {
          prompt += `- ${example}\n`;
        }
      }
    }

    if (streamContext) {
      prompt += `\nSTREAM CONTEXT:`;
      if (streamContext.isLive) {
        prompt += `\n- LIVE NOW with ${streamContext.viewerCount?.toLocaleString() || 'unknown'} viewers`;
      } else {
        prompt += `\n- Stream is currently OFFLINE`;
      }
      if (streamContext.title) {
        prompt += `\n- Title: "${streamContext.title}"`;
      }
      if (streamContext.category) {
        prompt += `\n- Playing/Category: ${streamContext.category}`;
      }
      if (streamContext.language) {
        prompt += `\n- Language: ${streamContext.language.toUpperCase()}`;
      }
      if (streamContext.tags && streamContext.tags.length > 0) {
        prompt += `\n- Tags: ${streamContext.tags.slice(0, 5).join(", ")}`;
      }
      if (streamContext.broadcasterDescription) {
        prompt += `\n- Channel: "${streamContext.broadcasterDescription.slice(0, 200)}${streamContext.broadcasterDescription.length > 200 ? '...' : ''}"`;
      }
      prompt += `\n`;
    }

    if (semanticContext.length > 0) {
      prompt += `\nRELEVANT CONTEXT FROM YOUR MEMORY:\n`;
      for (const ctx of semanticContext.slice(0, 5)) {
        prompt += `- ${ctx}\n`;
      }
    }

    if (memories.length > 0) {
      prompt += `\nYOUR MEMORIES:\n`;
      for (const memory of memories.slice(0, 10)) {
        prompt += `- [${memory.type}] ${memory.content}\n`;
      }
    }

    if (relevantChatters.length > 0) {
      prompt += `\nPEOPLE YOU KNOW:\n`;
      for (const chatter of relevantChatters.slice(0, 5)) {
        const facts = chatter.facts.length > 0 ? ` (${chatter.facts.join(", ")})` : "";
        prompt += `- ${chatter.displayName}${facts}\n`;
      }
    }

    prompt += `\nRESPONSE TYPE: ${context.conversationType}
Write a single chat message. No quotes, no asterisks, no roleplay formatting. Just the raw message text.`;

    return prompt;
  }

  private buildConversationHistory(context: ResponseContext): Array<{ role: "user" | "assistant"; content: string }> {
    const messages: Array<{ role: "user" | "assistant"; content: string }> = [];
    
    const sortedMessages = [...context.recentMessages].reverse().slice(-15);

    for (const msg of sortedMessages) {
      if (msg.botId === context.bot.id) {
        messages.push({
          role: "assistant",
          content: msg.message,
        });
      } else {
        messages.push({
          role: "user",
          content: `[${msg.displayName}]: ${msg.message}`,
        });
      }
    }

    return messages;
  }

  private cleanResponse(text: string, personality: Personality | null): string {
    let cleaned = text
      .replace(/^["']|["']$/g, "")
      .replace(/^\*.*\*$/g, "")
      .replace(/^(Hey|Hi|Hello)[,!]?\s*/i, "")
      .replace(/<\|im_start\|>|<\|im_end\|>/g, "")
      .replace(/^[!/]/, "")
      .trim();

    cleaned = cleaned.replace(/\n/g, " ").trim();

    if (cleaned.length > 400) {
      const sentences = cleaned.split(/[.!?]/);
      cleaned = sentences.slice(0, 2).join(". ").trim();
      if (cleaned.length > 0 && !cleaned.match(/[.!?]$/)) {
        cleaned += ".";
      }
    }

    return cleaned;
  }

  async extractMemories(message: ChatMessage, botId: string): Promise<void> {
    const personality = await cachedStorage.getPersonality(botId);
    if (!personality) return;

    const isImportant = 
      message.message.includes("!") ||
      message.message.toLowerCase().includes("remember") ||
      message.message.toLowerCase().includes("always") ||
      message.message.toLowerCase().includes("never") ||
      personality.topics.some(topic => 
        message.message.toLowerCase().includes(topic.toLowerCase())
      );

    if (isImportant) {
      const settings = await cachedStorage.getSettings();
      
      const shortTermExpiry = new Date(Date.now() + settings.shortTermMinutes * 60 * 1000);
      const memory = await storage.createMemory({
        botId,
        type: "short-term",
        content: `${message.displayName} said: "${message.message}"`,
        subject: message.username,
        importance: 0.5,
        expiresAt: shortTermExpiry,
      });

      try {
        await embeddingsService.indexMemory(memory.id, memory.content, {
          botId,
          type: memory.type,
          subject: memory.subject,
        });
      } catch (error) {
        console.error("[AIEngine] Failed to index memory embedding:", error);
      }

      const midTermExpiry = new Date(Date.now() + settings.midTermHours * 60 * 60 * 1000);
      await storage.createMemory({
        botId,
        type: "mid-term",
        content: `Conversation with ${message.displayName} about: ${message.message.slice(0, 100)}`,
        subject: message.username,
        importance: 0.7,
        expiresAt: midTermExpiry,
      });
    }
  }

  async createLongTermMemory(
    botId: string,
    content: string,
    subject?: string,
    importance: number = 0.9
  ): Promise<void> {
    const memory = await storage.createMemory({
      botId,
      type: "long-term",
      content,
      subject,
      importance,
      expiresAt: null,
    });

    try {
      await embeddingsService.indexMemory(memory.id, memory.content, {
        botId,
        type: memory.type,
        subject: memory.subject,
      });
    } catch (error) {
      console.error("[AIEngine] Failed to index long-term memory embedding:", error);
    }
  }

  async indexChatMessage(message: ChatMessage): Promise<void> {
    try {
      await embeddingsService.indexChatMessage(
        message.id,
        `[${message.displayName}]: ${message.message}`,
        {
          username: message.username,
          isBot: message.isBot,
          channel: message.channel,
        }
      );
    } catch (error) {
      console.error("[AIEngine] Failed to index chat message:", error);
    }
  }
}

export const aiEngine = new AIEngine();
