import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Brain, Clock, History, Archive, User } from "lucide-react";

export interface MemoryItem {
  id: string;
  type: "short" | "mid" | "long";
  content: string;
  subject?: string;
  timestamp: string;
  importance: number;
}

export interface ChatterMemory {
  username: string;
  displayName: string;
  interactionCount: number;
  lastSeen: string;
  facts: string[];
  sentiment: "positive" | "neutral" | "negative";
  color: string;
}

interface MemoryPanelProps {
  memories: MemoryItem[];
  chatters: ChatterMemory[];
  botName: string;
}

export function MemoryPanel({ memories, chatters, botName }: MemoryPanelProps) {
  const shortTerm = memories.filter((m) => m.type === "short");
  const midTerm = memories.filter((m) => m.type === "mid");
  const longTerm = memories.filter((m) => m.type === "long");

  const MemoryList = ({ items }: { items: MemoryItem[] }) => (
    <div className="space-y-2">
      {items.map((memory) => (
        <div
          key={memory.id}
          className="p-2 rounded-md bg-accent/50 text-sm"
          data-testid={`memory-${memory.id}`}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            {memory.subject && (
              <Badge variant="secondary" className="text-xs">
                {memory.subject}
              </Badge>
            )}
            <span className="text-xs text-muted-foreground font-mono ml-auto">
              {memory.timestamp}
            </span>
          </div>
          <p className="text-sm">{memory.content}</p>
        </div>
      ))}
      {items.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">
          No memories in this tier
        </p>
      )}
    </div>
  );

  return (
    <Card className="flex flex-col h-full">
      <div className="flex items-center gap-2 p-3 border-b border-card-border">
        <Brain className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">{botName}'s Memory</span>
      </div>

      <Tabs defaultValue="short" className="flex-1 flex flex-col">
        <TabsList className="mx-3 mt-2">
          <TabsTrigger value="short" className="gap-1" data-testid="tab-memory-short">
            <Clock className="h-3 w-3" />
            Short
          </TabsTrigger>
          <TabsTrigger value="mid" className="gap-1" data-testid="tab-memory-mid">
            <History className="h-3 w-3" />
            Mid
          </TabsTrigger>
          <TabsTrigger value="long" className="gap-1" data-testid="tab-memory-long">
            <Archive className="h-3 w-3" />
            Long
          </TabsTrigger>
          <TabsTrigger value="people" className="gap-1" data-testid="tab-memory-people">
            <User className="h-3 w-3" />
            People
          </TabsTrigger>
        </TabsList>

        <ScrollArea className="flex-1 p-3">
          <TabsContent value="short" className="mt-0">
            <p className="text-xs text-muted-foreground mb-2">
              Recent context (last 30 minutes)
            </p>
            <MemoryList items={shortTerm} />
          </TabsContent>

          <TabsContent value="mid" className="mt-0">
            <p className="text-xs text-muted-foreground mb-2">
              Session patterns (current stream)
            </p>
            <MemoryList items={midTerm} />
          </TabsContent>

          <TabsContent value="long" className="mt-0">
            <p className="text-xs text-muted-foreground mb-2">
              Persistent knowledge (years of data)
            </p>
            <MemoryList items={longTerm} />
          </TabsContent>

          <TabsContent value="people" className="mt-0">
            <p className="text-xs text-muted-foreground mb-2">
              Known chatters and their facts
            </p>
            <div className="space-y-2">
              {chatters.map((chatter) => (
                <div
                  key={chatter.username}
                  className="p-2 rounded-md bg-accent/50"
                  data-testid={`chatter-${chatter.username}`}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="h-6 w-6 rounded-full flex items-center justify-center text-white text-xs font-medium"
                      style={{ backgroundColor: chatter.color }}
                    >
                      {chatter.displayName[0]}
                    </div>
                    <div className="flex-1">
                      <span className="font-medium text-sm">
                        {chatter.displayName}
                      </span>
                      <span className="text-xs text-muted-foreground ml-2">
                        {chatter.interactionCount} interactions
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {chatter.lastSeen}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {chatter.facts.map((fact, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {fact}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </Card>
  );
}
