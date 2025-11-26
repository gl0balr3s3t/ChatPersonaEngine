import { db } from "./db";
import { webSearchCache } from "@shared/schema";
import { eq, and, gt } from "drizzle-orm";

interface SearchResult {
  title: string;
  link: string;
  snippet: string;
}

interface WebSearchResponse {
  query: string;
  results: SearchResult[];
  cached: boolean;
  timestamp: Date;
}

export class WebSearchService {
  private cacheExpiryMinutes = 30;

  async search(query: string): Promise<WebSearchResponse> {
    const cached = await this.getCachedResult(query);
    if (cached) {
      return {
        query,
        results: cached.results as SearchResult[],
        cached: true,
        timestamp: cached.createdAt,
      };
    }

    const results = await this.performSearch(query);
    
    await this.cacheResult(query, results);

    return {
      query,
      results,
      cached: false,
      timestamp: new Date(),
    };
  }

  private async getCachedResult(query: string) {
    const normalizedQuery = query.toLowerCase().trim();
    const now = new Date();
    
    const [cached] = await db
      .select()
      .from(webSearchCache)
      .where(
        and(
          eq(webSearchCache.query, normalizedQuery),
          gt(webSearchCache.expiresAt, now)
        )
      )
      .limit(1);
    
    return cached;
  }

  private async cacheResult(query: string, results: SearchResult[]) {
    const normalizedQuery = query.toLowerCase().trim();
    const expiresAt = new Date(Date.now() + this.cacheExpiryMinutes * 60 * 1000);
    
    await db.insert(webSearchCache).values({
      query: normalizedQuery,
      results: results as any,
      expiresAt,
    });
  }

  private async performSearch(query: string): Promise<SearchResult[]> {
    try {
      const encodedQuery = encodeURIComponent(query);
      const response = await fetch(
        `https://api.duckduckgo.com/?q=${encodedQuery}&format=json&no_html=1&skip_disambig=1`
      );

      if (!response.ok) {
        console.error("[WebSearch] DuckDuckGo API error:", response.status);
        return [];
      }

      const data = await response.json();
      const results: SearchResult[] = [];

      if (data.AbstractText) {
        results.push({
          title: data.Heading || query,
          link: data.AbstractURL || "",
          snippet: data.AbstractText,
        });
      }

      if (data.RelatedTopics && Array.isArray(data.RelatedTopics)) {
        for (const topic of data.RelatedTopics.slice(0, 5)) {
          if (topic.Text && topic.FirstURL) {
            results.push({
              title: topic.Text.split(" - ")[0] || topic.Text.slice(0, 50),
              link: topic.FirstURL,
              snippet: topic.Text,
            });
          }
          if (topic.Topics && Array.isArray(topic.Topics)) {
            for (const subTopic of topic.Topics.slice(0, 2)) {
              if (subTopic.Text && subTopic.FirstURL) {
                results.push({
                  title: subTopic.Text.split(" - ")[0] || subTopic.Text.slice(0, 50),
                  link: subTopic.FirstURL,
                  snippet: subTopic.Text,
                });
              }
            }
          }
        }
      }

      if (results.length === 0 && data.Answer) {
        results.push({
          title: query,
          link: "",
          snippet: data.Answer,
        });
      }

      return results.slice(0, 5);
    } catch (error) {
      console.error("[WebSearch] Search error:", error);
      return [];
    }
  }

  summarizeResults(results: SearchResult[]): string {
    if (results.length === 0) {
      return "No search results found.";
    }

    const summaries = results
      .map((r) => r.snippet)
      .filter((s) => s && s.length > 0)
      .slice(0, 3);

    if (summaries.length === 0) {
      return "Search completed but no relevant information found.";
    }

    return summaries.join(" | ").slice(0, 500);
  }
}

export const webSearchService = new WebSearchService();
