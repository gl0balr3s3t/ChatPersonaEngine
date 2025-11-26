import { useState, useEffect } from "react";
import { BotGrid } from "@/components/BotGrid";
import { PersonalityEditor, type BotPersonality } from "@/components/PersonalityEditor";
import { MemoryPanel } from "@/components/MemoryPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Power, PowerOff, RefreshCw, Plus, Loader2 } from "lucide-react";
import { useBots, useCreateBot, useConnectBot, useDisconnectBot, useMemories, useChatters, useUpdatePersonality, type BotWithPersonality } from "@/hooks/use-bots";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { Personality } from "@shared/schema";

function PersonalityEditorWrapper({
  editingBot,
  editingBotData,
  editingPersonality,
  onSave,
}: {
  editingBot: string;
  editingBotData: BotWithPersonality | undefined;
  editingPersonality: Personality;
  onSave: (personality: BotPersonality) => void;
}) {
  const [localPersonality, setLocalPersonality] = useState<BotPersonality>({
    id: editingBot,
    name: editingBotData?.name || "",
    description: editingPersonality.description,
    backstory: (editingPersonality as any).backstory || "",
    personalityProfile: (editingPersonality as any).personalityProfile || "",
    responseStyle: (editingPersonality as any).responseStyle || "",
    emotionalRange: (editingPersonality as any).emotionalRange || "",
    writingStyle: (editingPersonality as any).writingStyle || "casual lowercase, uses abbreviations",
    vocabularyLevel: (editingPersonality as any).vocabularyLevel || "everyday casual gamer speak",
    emoteUsage: (editingPersonality as any).emoteUsage || "uses Twitch emotes naturally",
    triggers: (editingPersonality as any).triggers || [],
    quirks: (editingPersonality as any).quirks || [],
    catchphrases: editingPersonality.catchphrases,
    topics: editingPersonality.topics,
    expertise: (editingPersonality as any).expertise || [],
    avoidTopics: editingPersonality.avoidTopics,
    exampleDialogues: editingPersonality.exampleDialogues,
  });

  return (
    <PersonalityEditor
      personality={localPersonality}
      onChange={setLocalPersonality}
      onSave={() => onSave(localPersonality)}
    />
  );
}

export default function Bots() {
  const { toast } = useToast();
  const { data: bots, isLoading: botsLoading, refetch } = useBots();
  const { data: chatters } = useChatters();
  
  const [selectedBot, setSelectedBot] = useState<string | undefined>();
  const { data: memories } = useMemories(selectedBot || "");
  
  const [showAddBot, setShowAddBot] = useState(false);
  const [newBotName, setNewBotName] = useState("");
  const [newBotUsername, setNewBotUsername] = useState("");
  const [newBotColor, setNewBotColor] = useState("#8b5cf6");
  
  const createBot = useCreateBot();
  const connectBot = useConnectBot();
  const disconnectBot = useDisconnectBot();
  const updatePersonality = useUpdatePersonality();

  useEffect(() => {
    if (bots && bots.length > 0 && !selectedBot) {
      setSelectedBot(bots[0].id);
    }
  }, [bots, selectedBot]);

  const handleCreateBot = async () => {
    if (!newBotName.trim() || !newBotUsername.trim()) {
      toast({ title: "Error", description: "Name and username are required", variant: "destructive" });
      return;
    }
    try {
      await createBot.mutateAsync({
        name: newBotName.trim(),
        username: newBotUsername.trim(),
        color: newBotColor,
      });
      toast({ title: "Bot created", description: `${newBotName} has been added` });
      setShowAddBot(false);
      setNewBotName("");
      setNewBotUsername("");
    } catch (error) {
      toast({ title: "Error", description: "Failed to create bot", variant: "destructive" });
    }
  };

  const handleStartAll = async () => {
    if (!bots) return;
    for (const bot of bots) {
      if (bot.status === "offline" && bot.hasToken) {
        try {
          await connectBot.mutateAsync(bot.id);
        } catch (error) {
          console.error(`Failed to connect ${bot.name}`);
        }
      }
    }
    toast({ title: "Starting bots", description: "All bots with credentials are being connected" });
  };

  const handleStopAll = async () => {
    if (!bots) return;
    for (const bot of bots) {
      if (bot.status === "online") {
        try {
          await disconnectBot.mutateAsync(bot.id);
        } catch (error) {
          console.error(`Failed to disconnect ${bot.name}`);
        }
      }
    }
    toast({ title: "Stopping bots", description: "All bots are being disconnected" });
  };

  const handleSavePersonality = async (personality: BotPersonality) => {
    if (!selectedBot) return;
    try {
      await updatePersonality.mutateAsync({
        botId: selectedBot,
        data: {
          description: personality.description,
          backstory: personality.backstory,
          personalityProfile: personality.personalityProfile,
          responseStyle: personality.responseStyle,
          emotionalRange: personality.emotionalRange,
          writingStyle: personality.writingStyle,
          vocabularyLevel: personality.vocabularyLevel,
          emoteUsage: personality.emoteUsage,
          triggers: personality.triggers,
          quirks: personality.quirks,
          catchphrases: personality.catchphrases,
          topics: personality.topics,
          expertise: personality.expertise,
          avoidTopics: personality.avoidTopics,
          exampleDialogues: personality.exampleDialogues,
        },
      });
      toast({ title: "Personality saved", description: "Bot personality has been updated" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save personality", variant: "destructive" });
    }
  };

  const transformedBots = bots?.map(bot => ({
    id: bot.id,
    name: bot.name,
    username: bot.username,
    status: bot.status as "online" | "offline" | "connecting",
    personality: bot.personality?.description || "No personality configured",
    messagesSent: bot.messagesSentToday,
    lastActive: bot.lastActiveAt ? formatTimeAgo(new Date(bot.lastActiveAt)) : "Never",
    color: bot.color,
  })) || [];

  const transformedMemories = memories?.map(mem => ({
    id: mem.id,
    type: (mem.type === "short-term" ? "short" : mem.type === "mid-term" ? "mid" : "long") as "short" | "mid" | "long",
    content: mem.content,
    subject: mem.subject || "General",
    timestamp: formatTimeAgo(new Date(mem.createdAt)),
    importance: mem.importance,
  })) || [];

  const transformedChatters = chatters?.map(c => ({
    username: c.username,
    displayName: c.displayName,
    interactionCount: c.interactionCount,
    lastSeen: formatTimeAgo(new Date(c.lastSeenAt)),
    facts: c.facts,
    sentiment: c.sentiment as "positive" | "neutral" | "negative",
    color: c.color,
  })) || [];

  const currentBot = bots?.find(b => b.id === selectedBot);

  if (botsLoading) {
    return (
      <div className="flex flex-col h-full p-6 gap-6">
        <div className="flex items-center justify-between">
          <div>
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-72 mt-2" />
          </div>
          <Skeleton className="h-9 w-48" />
        </div>
        <div className="grid grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full p-6 gap-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Bot Management</h1>
          <p className="text-sm text-muted-foreground">
            Configure and control your Twitch chat bots ({bots?.length || 0}/5)
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="default"
            className="gap-2"
            onClick={() => setShowAddBot(true)}
            disabled={(bots?.length || 0) >= 5}
            data-testid="button-add-bot"
          >
            <Plus className="h-4 w-4" />
            Add Bot
          </Button>
          <Button
            variant="secondary"
            className="gap-2"
            onClick={handleStartAll}
            data-testid="button-start-all"
          >
            <Power className="h-4 w-4" />
            Start All
          </Button>
          <Button
            variant="secondary"
            className="gap-2"
            onClick={handleStopAll}
            data-testid="button-stop-all"
          >
            <PowerOff className="h-4 w-4" />
            Stop All
          </Button>
          <Button
            variant="secondary"
            size="icon"
            onClick={() => refetch()}
            data-testid="button-refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {transformedBots.length > 0 ? (
        <BotGrid
          bots={transformedBots}
          selectedBotId={selectedBot}
          onEditBot={setSelectedBot}
          onSelectBot={setSelectedBot}
        />
      ) : (
        <div className="text-center py-8 text-muted-foreground">
          <p>No bots configured yet.</p>
          <p className="text-sm">Click "Add Bot" to create your first bot.</p>
        </div>
      )}

      {currentBot && currentBot.personality && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-0">
          <div className="h-[450px]">
            <PersonalityEditorWrapper
              editingBot={selectedBot!}
              editingBotData={currentBot}
              editingPersonality={currentBot.personality}
              onSave={handleSavePersonality}
            />
          </div>
          <div className="h-[450px]">
            <MemoryPanel
              memories={transformedMemories}
              chatters={transformedChatters}
              botName={currentBot.name}
            />
          </div>
        </div>
      )}

      <Dialog open={showAddBot} onOpenChange={setShowAddBot}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Bot</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="botName">Bot Display Name</Label>
              <Input
                id="botName"
                value={newBotName}
                onChange={(e) => setNewBotName(e.target.value)}
                placeholder="e.g., Pedro"
                data-testid="input-bot-name"
              />
            </div>
            <div>
              <Label htmlFor="botUsername">Twitch Username</Label>
              <Input
                id="botUsername"
                value={newBotUsername}
                onChange={(e) => setNewBotUsername(e.target.value)}
                placeholder="e.g., soy_llm_bot"
                data-testid="input-bot-username"
              />
            </div>
            <div>
              <Label htmlFor="botColor">Bot Color</Label>
              <div className="flex gap-2 items-center">
                <Input
                  id="botColor"
                  type="color"
                  value={newBotColor}
                  onChange={(e) => setNewBotColor(e.target.value)}
                  className="w-16 h-10 p-1"
                  data-testid="input-bot-color"
                />
                <span className="text-sm text-muted-foreground">{newBotColor}</span>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddBot(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateBot}
              disabled={createBot.isPending}
              data-testid="button-create-bot"
            >
              {createBot.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Bot"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return `${diffSecs}s ago`;
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}
