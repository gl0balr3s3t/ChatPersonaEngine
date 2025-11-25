import { useState, useEffect } from "react";
import { StatsCards, type DashboardStats } from "@/components/StatsCards";
import { StreamContext } from "@/components/StreamContext";
import { BotGrid } from "@/components/BotGrid";
import { ChatLog } from "@/components/ChatLog";
import { MemoryPanel } from "@/components/MemoryPanel";
import { MessageQueue, type QueuedMessage } from "@/components/MessageQueue";
import { PersonalityEditor, type BotPersonality } from "@/components/PersonalityEditor";
import { useBots, useSettings, useChatMessages, useMemories, useChatters, useUpdatePersonality, useStatus, useStartOrchestrator, useStopOrchestrator, useJoinChannel, useUpdateStreamContext, type BotWithPersonality } from "@/hooks/use-bots";
import { useWebSocket } from "@/hooks/use-websocket";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Play, Square, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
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
    traits: {
      humor: editingPersonality.humor,
      formality: editingPersonality.formality,
      enthusiasm: editingPersonality.enthusiasm,
      technicality: editingPersonality.technicality,
      sass: editingPersonality.sass,
    },
    catchphrases: editingPersonality.catchphrases,
    topics: editingPersonality.topics,
    avoidTopics: editingPersonality.avoidTopics,
    exampleDialogues: editingPersonality.exampleDialogues,
  });

  return (
    <div className="h-[500px]">
      <PersonalityEditor
        personality={localPersonality}
        onChange={setLocalPersonality}
        onSave={() => onSave(localPersonality)}
      />
    </div>
  );
}

export default function Dashboard() {
  const { toast } = useToast();
  const { isConnected } = useWebSocket();
  
  const { data: bots, isLoading: botsLoading } = useBots();
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const { data: status } = useStatus();
  const { data: chatters } = useChatters();
  
  const channel = settings?.targetChannel || "";
  const { data: messages } = useChatMessages(channel);
  
  const [selectedBot, setSelectedBot] = useState<string | undefined>();
  const { data: memories } = useMemories(selectedBot || "");
  
  const [editingBot, setEditingBot] = useState<string | null>(null);
  const [channelInput, setChannelInput] = useState("");
  
  const startOrchestrator = useStartOrchestrator();
  const stopOrchestrator = useStopOrchestrator();
  const joinChannel = useJoinChannel();
  const updatePersonality = useUpdatePersonality();
  const updateStreamContext = useUpdateStreamContext();

  useEffect(() => {
    if (bots && bots.length > 0 && !selectedBot) {
      setSelectedBot(bots[0].id);
    }
  }, [bots, selectedBot]);

  useEffect(() => {
    if (settings?.targetChannel) {
      setChannelInput(settings.targetChannel);
    }
  }, [settings]);

  const handleStartStop = async () => {
    try {
      if (status?.isRunning) {
        await stopOrchestrator.mutateAsync();
        toast({ title: "Bots stopped", description: "All bots have been disconnected" });
      } else {
        await startOrchestrator.mutateAsync();
        toast({ title: "Bots started", description: "Orchestrator is now running" });
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to toggle orchestrator", variant: "destructive" });
    }
  };

  const handleJoinChannel = async () => {
    if (!channelInput.trim()) return;
    try {
      await joinChannel.mutateAsync(channelInput.trim());
      toast({ title: "Joined channel", description: `Now monitoring #${channelInput}` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to join channel", variant: "destructive" });
    }
  };

  const handleEditBot = (id: string) => {
    setEditingBot(id);
  };

  const handleSavePersonality = async (personality: any) => {
    if (!editingBot) return;
    try {
      await updatePersonality.mutateAsync({
        botId: editingBot,
        data: {
          description: personality.description,
          humor: personality.traits.humor,
          formality: personality.traits.formality,
          enthusiasm: personality.traits.enthusiasm,
          technicality: personality.traits.technicality,
          sass: personality.traits.sass,
          catchphrases: personality.catchphrases,
          topics: personality.topics,
          avoidTopics: personality.avoidTopics,
          exampleDialogues: personality.exampleDialogues,
        },
      });
      toast({ title: "Personality saved", description: "Bot personality has been updated" });
      setEditingBot(null);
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

  const transformedMessages = messages?.map(msg => ({
    id: msg.id,
    username: msg.username,
    displayName: msg.displayName,
    message: msg.message,
    timestamp: formatTime(new Date(msg.timestamp)),
    color: msg.color,
    isBot: msg.isBot,
    botId: msg.botId || undefined,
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

  const stats: DashboardStats = {
    totalMessages: messages?.length || 0,
    messageChange: 0,
    memoryNodes: memories?.length || 0,
    memoryChange: 0,
    uniqueChatters: chatters?.length || 0,
    chatterChange: 0,
    uptime: status?.isRunning ? "Running" : "Stopped",
  };

  const currentBot = bots?.find(b => b.id === selectedBot);
  const editingBotData = bots?.find(b => b.id === editingBot);
  const editingPersonality = editingBotData?.personality;

  if (botsLoading || settingsLoading) {
    return (
      <div className="flex flex-col gap-6 p-6 max-w-7xl mx-auto">
        <div>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72 mt-2" />
        </div>
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Monitor and control your Twitch bot performance
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className={`h-2 w-2 rounded-full ${isConnected ? "bg-green-500" : "bg-red-500"}`} />
            <span className="text-xs text-muted-foreground">
              {isConnected ? "Connected" : "Disconnected"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Input
              placeholder="Channel name"
              value={channelInput}
              onChange={(e) => setChannelInput(e.target.value)}
              className="w-40"
              data-testid="input-channel"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={handleJoinChannel}
              disabled={joinChannel.isPending}
              data-testid="button-join-channel"
            >
              {joinChannel.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Join"}
            </Button>
          </div>
          <Button
            variant={status?.isRunning ? "destructive" : "default"}
            size="sm"
            onClick={handleStartStop}
            disabled={startOrchestrator.isPending || stopOrchestrator.isPending}
            data-testid="button-toggle-orchestrator"
          >
            {startOrchestrator.isPending || stopOrchestrator.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : status?.isRunning ? (
              <>
                <Square className="h-4 w-4 mr-2" />
                Stop
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Start
              </>
            )}
          </Button>
        </div>
      </div>

      <StreamContext
        stream={{
          title: "Configure stream title in settings",
          category: "Not set",
          viewerCount: 0,
          uptime: status?.isRunning ? "Running" : "Stopped",
          isLive: status?.isRunning || false,
          streamerName: channel || "No channel",
        }}
        onRefresh={() => {
          if (channel) {
            updateStreamContext.mutate({ channel, data: {} });
          }
        }}
      />

      <StatsCards stats={stats} />

      <div>
        <h2 className="text-lg font-medium mb-3">Your Bots ({bots?.length || 0})</h2>
        {transformedBots.length > 0 ? (
          <BotGrid
            bots={transformedBots}
            selectedBotId={selectedBot}
            onEditBot={handleEditBot}
            onSelectBot={setSelectedBot}
          />
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <p>No bots configured yet.</p>
            <p className="text-sm">Go to Bot Management to add your first bot.</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ChatLog messages={transformedMessages} maxHeight="350px" />
        </div>
        <div>
          <MessageQueue
            messages={[]}
            isPaused={!status?.isRunning}
            onPauseToggle={handleStartStop}
            onCancelMessage={() => {}}
            onSendNow={() => {}}
          />
        </div>
      </div>

      {selectedBot && currentBot && (
        <div className="h-[400px]">
          <MemoryPanel
            memories={transformedMemories}
            chatters={transformedChatters}
            botName={currentBot.name}
          />
        </div>
      )}

      <Dialog open={!!editingBot} onOpenChange={() => setEditingBot(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-hidden p-0">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>Edit Personality</DialogTitle>
          </DialogHeader>
          {editingBot && editingPersonality && (
            <PersonalityEditorWrapper
              editingBot={editingBot}
              editingBotData={editingBotData}
              editingPersonality={editingPersonality}
              onSave={handleSavePersonality}
            />
          )}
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

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}
