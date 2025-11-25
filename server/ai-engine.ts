import OpenAI from "openai";
import { storage } from "./storage";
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
      const personality = await storage.getPersonality(bot.id);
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
    const systemPrompt = this.buildSystemPrompt(context);
    const conversationHistory = this.buildConversationHistory(context);

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          ...conversationHistory,
        ],
        max_tokens: 150,
        temperature: 0.9,
        presence_penalty: 0.6,
        frequency_penalty: 0.4,
      });

      const generatedText = response.choices[0]?.message?.content || "";
      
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

  private buildSystemPrompt(context: ResponseContext): string {
    const { bot, personality, memories, relevantChatters, streamContext, settings } = context;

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

`;

    if (personality) {
      prompt += `\nYOUR PERSONALITY:
- ${personality.description}
- Humor level: ${personality.humor}/100 (${personality.humor > 70 ? 'very jokey' : personality.humor > 40 ? 'balanced' : 'more serious'})
- Formality: ${personality.formality}/100 (${personality.formality > 70 ? 'proper grammar' : personality.formality > 40 ? 'casual' : 'very relaxed typing'})
- Enthusiasm: ${personality.enthusiasm}/100 (${personality.enthusiasm > 70 ? 'hype beast' : personality.enthusiasm > 40 ? 'chill' : 'laid back'})
- Technical knowledge: ${personality.technicality}/100
- Sass level: ${personality.sass}/100 (${personality.sass > 70 ? 'snarky' : personality.sass > 40 ? 'occasionally sarcastic' : 'friendly'})
`;

      if (personality.catchphrases.length > 0) {
        prompt += `- Sometimes use these phrases naturally: ${personality.catchphrases.join(", ")}\n`;
      }

      if (personality.topics.length > 0) {
        prompt += `- You're knowledgeable about: ${personality.topics.join(", ")}\n`;
      }

      if (personality.avoidTopics.length > 0) {
        prompt += `- Avoid discussing: ${personality.avoidTopics.join(", ")}\n`;
      }
    }

    if (streamContext) {
      prompt += `\nSTREAM CONTEXT:`;
      if (streamContext.isLive) {
        prompt += `
- LIVE NOW with ${streamContext.viewerCount?.toLocaleString() || 'unknown'} viewers`;
      } else {
        prompt += `
- Stream is currently OFFLINE`;
      }
      if (streamContext.title) {
        prompt += `
- Title: "${streamContext.title}"`;
      }
      if (streamContext.category) {
        prompt += `
- Playing/Category: ${streamContext.category}`;
      }
      if (streamContext.language) {
        prompt += `
- Language: ${streamContext.language.toUpperCase()}`;
      }
      if (streamContext.tags && streamContext.tags.length > 0) {
        prompt += `
- Tags: ${streamContext.tags.slice(0, 5).join(", ")}`;
      }
      if (streamContext.broadcasterDescription) {
        prompt += `
- Channel description: "${streamContext.broadcasterDescription.slice(0, 200)}${streamContext.broadcasterDescription.length > 200 ? '...' : ''}"`;
      }
      prompt += `
`;
    }

    if (memories.length > 0) {
      prompt += `\nYOUR MEMORIES (things you remember):
`;
      for (const memory of memories.slice(0, 10)) {
        prompt += `- [${memory.type}] ${memory.content}\n`;
      }
    }

    if (relevantChatters.length > 0) {
      prompt += `\nPEOPLE YOU KNOW:
`;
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
      .trim();

    if (cleaned.length > 400) {
      const sentences = cleaned.split(/[.!?]/);
      cleaned = sentences.slice(0, 2).join(". ").trim();
      if (cleaned.length > 0 && !cleaned.match(/[.!?]$/)) {
        cleaned += ".";
      }
    }

    if (personality && personality.formality < 40) {
      if (Math.random() < 0.3) {
        cleaned = cleaned.toLowerCase();
      }
    }

    return cleaned;
  }

  async extractMemories(message: ChatMessage, botId: string): Promise<void> {
    const personality = await storage.getPersonality(botId);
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
      const settings = await storage.getSettings();
      
      const shortTermExpiry = new Date(Date.now() + settings.shortTermMinutes * 60 * 1000);
      await storage.createMemory({
        botId,
        type: "short-term",
        content: `${message.displayName} said: "${message.message}"`,
        subject: message.username,
        importance: 0.5,
        expiresAt: shortTermExpiry,
      });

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
    await storage.createMemory({
      botId,
      type: "long-term",
      content,
      subject,
      importance,
      expiresAt: null,
    });
  }
}

export const aiEngine = new AIEngine();
