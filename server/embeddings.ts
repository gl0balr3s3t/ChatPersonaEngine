import OpenAI from "openai";
import { db } from "./db";
import { embeddings } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import { cache } from "./cache";
import type { Embedding, InsertEmbedding } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const EMBEDDING_MODEL = "text-embedding-3-small";
const EMBEDDING_DIMENSIONS = 1536;

export class EmbeddingsService {
  private tokensSaved = 0;
  private cacheHits = 0;
  private cacheMisses = 0;

  async createEmbedding(text: string): Promise<number[]> {
    const cached = cache.getEmbeddingQuery(text);
    if (cached) {
      this.cacheHits++;
      this.tokensSaved += Math.ceil(text.length / 4);
      return cached;
    }

    this.cacheMisses++;

    try {
      const response = await openai.embeddings.create({
        model: EMBEDDING_MODEL,
        input: text,
      });

      const embedding = response.data[0].embedding;
      cache.setEmbeddingQuery(text, embedding);
      return embedding;
    } catch (error) {
      console.error("[Embeddings] Failed to create embedding:", error);
      throw error;
    }
  }

  getStats() {
    return {
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      hitRate: this.cacheHits + this.cacheMisses > 0 
        ? this.cacheHits / (this.cacheHits + this.cacheMisses) 
        : 0,
      tokensSaved: this.tokensSaved,
    };
  }

  async storeEmbedding(
    sourceType: string,
    sourceId: string,
    content: string,
    metadata?: Record<string, any>
  ): Promise<Embedding> {
    const embedding = await this.createEmbedding(content);

    const [stored] = await db
      .insert(embeddings)
      .values({
        sourceType,
        sourceId,
        content,
        embedding,
        metadata: metadata || null,
      })
      .returning();

    return stored;
  }

  async searchSimilar(
    query: string,
    limit: number = 5,
    sourceTypes?: string[]
  ): Promise<Array<Embedding & { similarity: number }>> {
    const queryEmbedding = await this.createEmbedding(query);

    const embeddingArray = `[${queryEmbedding.join(",")}]`;

    let baseQuery = sql`
      SELECT 
        *,
        1 - (embedding <=> ${embeddingArray}::vector) as similarity
      FROM embeddings
    `;

    if (sourceTypes && sourceTypes.length > 0) {
      const typesList = sourceTypes.map(t => `'${t}'`).join(",");
      baseQuery = sql`
        SELECT 
          *,
          1 - (embedding <=> ${embeddingArray}::vector) as similarity
        FROM embeddings
        WHERE source_type IN (${sql.raw(typesList)})
      `;
    }

    baseQuery = sql`
      ${baseQuery}
      ORDER BY similarity DESC
      LIMIT ${limit}
    `;

    try {
      const results = await db.execute(baseQuery);
      return results.rows as Array<Embedding & { similarity: number }>;
    } catch (error) {
      console.log("[Embeddings] Vector search not available, falling back to text search");
      return this.fallbackTextSearch(query, limit, sourceTypes);
    }
  }

  private async fallbackTextSearch(
    query: string,
    limit: number,
    sourceTypes?: string[]
  ): Promise<Array<Embedding & { similarity: number }>> {
    const queryWords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    
    let results = await db.select().from(embeddings).limit(100);
    
    if (sourceTypes && sourceTypes.length > 0) {
      results = results.filter(r => sourceTypes.includes(r.sourceType));
    }

    const scored = results.map(result => {
      const contentLower = result.content.toLowerCase();
      const matchCount = queryWords.filter(word => contentLower.includes(word)).length;
      const similarity = matchCount / Math.max(queryWords.length, 1);
      return { ...result, similarity };
    });

    return scored
      .filter(r => r.similarity > 0)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit);
  }

  async indexChatMessage(messageId: string, content: string, metadata?: Record<string, any>) {
    const existing = await db
      .select()
      .from(embeddings)
      .where(eq(embeddings.sourceId, messageId))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    return this.storeEmbedding("chat_message", messageId, content, metadata);
  }

  async indexMemory(memoryId: string, content: string, metadata?: Record<string, any>) {
    const existing = await db
      .select()
      .from(embeddings)
      .where(eq(embeddings.sourceId, memoryId))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    return this.storeEmbedding("memory", memoryId, content, metadata);
  }

  async indexChatterFact(chatterId: string, fact: string, metadata?: Record<string, any>) {
    return this.storeEmbedding(
      "chatter_fact",
      `${chatterId}-${Date.now()}`,
      fact,
      { chatterId, ...metadata }
    );
  }

  async findRelevantContext(
    query: string,
    options: {
      limit?: number;
      includeChat?: boolean;
      includeMemories?: boolean;
      includeChatterFacts?: boolean;
    } = {}
  ): Promise<string[]> {
    const {
      limit = 5,
      includeChat = true,
      includeMemories = true,
      includeChatterFacts = true,
    } = options;

    const sourceTypes: string[] = [];
    if (includeChat) sourceTypes.push("chat_message");
    if (includeMemories) sourceTypes.push("memory");
    if (includeChatterFacts) sourceTypes.push("chatter_fact");

    if (sourceTypes.length === 0) {
      return [];
    }

    const results = await this.searchSimilar(query, limit, sourceTypes);
    
    return results
      .filter(r => r.similarity > 0.3)
      .map(r => r.content);
  }

  async deleteBySourceId(sourceId: string): Promise<void> {
    await db.delete(embeddings).where(eq(embeddings.sourceId, sourceId));
  }
}

export const embeddingsService = new EmbeddingsService();
