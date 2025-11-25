import { useState } from "react";
import { StatsCards, type DashboardStats } from "@/components/StatsCards";
import { StreamContext, type StreamInfo } from "@/components/StreamContext";
import { BotGrid } from "@/components/BotGrid";
import { ChatLog } from "@/components/ChatLog";
import { MemoryPanel, type MemoryItem, type ChatterMemory } from "@/components/MemoryPanel";
import { MessageQueue, type QueuedMessage } from "@/components/MessageQueue";
import { PersonalityEditor, type BotPersonality } from "@/components/PersonalityEditor";
import type { BotData } from "@/components/BotCard";
import type { ChatMessageData } from "@/components/ChatMessage";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// todo: remove mock functionality
const mockStats: DashboardStats = {
  totalMessages: 247,
  messageChange: 12,
  memoryNodes: 1834,
  memoryChange: 3,
  uniqueChatters: 45,
  chatterChange: -5,
  uptime: "2h 34m",
};

const mockStream: StreamInfo = {
  title: "Building a Multi-Bot Chat System in Go! | !project !discord",
  category: "Software and Game Development",
  viewerCount: 127,
  uptime: "2h 34m",
  isLive: true,
  streamerName: "Soypete",
};

const mockBots: BotData[] = [
  {
    id: "1",
    name: "Pedro",
    username: "soy_llm_bot",
    status: "online",
    personality: "Friendly Go enthusiast, loves helping",
    messagesSent: 47,
    lastActive: "2m ago",
    color: "#8b5cf6",
  },
  {
    id: "2",
    name: "Maria",
    username: "bot_maria",
    status: "online",
    personality: "Sassy Rustacean, playful rivalry",
    messagesSent: 32,
    lastActive: "5m ago",
    color: "#f59e0b",
  },
  {
    id: "3",
    name: "Dave",
    username: "dev_dave",
    status: "connecting",
    personality: "Chill mentor, explains concepts simply",
    messagesSent: 18,
    lastActive: "1m ago",
    color: "#22c55e",
  },
  {
    id: "4",
    name: "Luna",
    username: "luna_bot",
    status: "online",
    personality: "Curious learner, asks great questions",
    messagesSent: 24,
    lastActive: "30s ago",
    color: "#3b82f6",
  },
  {
    id: "5",
    name: "Max",
    username: "max_hype",
    status: "offline",
    personality: "Hype machine, celebrates everything",
    messagesSent: 0,
    lastActive: "2h ago",
    color: "#ef4444",
  },
];

const mockMessages: ChatMessageData[] = [
  {
    id: "1",
    username: "streamer",
    displayName: "Soypete",
    message: "Welcome everyone! Today we're building a Twitch bot in Go",
    timestamp: "2:30 PM",
    color: "#ef4444",
  },
  {
    id: "2",
    username: "viewer1",
    displayName: "GolangFan",
    message: "Let's gooo! Been waiting for this stream",
    timestamp: "2:31 PM",
    color: "#22c55e",
  },
  {
    id: "3",
    username: "soy_llm_bot",
    displayName: "Pedro",
    message: "Hey everyone! I'm so excited to see what we build today. Go is the best language!",
    timestamp: "2:31 PM",
    isBot: true,
    botId: "1",
    color: "#8b5cf6",
  },
  {
    id: "4",
    username: "bot_maria",
    displayName: "Maria",
    message: "@Pedro I think Rust would disagree with you there haha",
    timestamp: "2:32 PM",
    isBot: true,
    botId: "2",
    color: "#f59e0b",
  },
  {
    id: "5",
    username: "viewer2",
    displayName: "TechNewbie",
    message: "What IDE do you recommend for Go?",
    timestamp: "2:33 PM",
    color: "#3b82f6",
  },
  {
    id: "6",
    username: "soy_llm_bot",
    displayName: "Pedro",
    message: "VSCode with the Go extension is amazing! GoLand is great too if you want a full IDE experience",
    timestamp: "2:33 PM",
    isBot: true,
    botId: "1",
    color: "#8b5cf6",
  },
  {
    id: "7",
    username: "dev_dave",
    displayName: "Dave",
    message: "Don't forget to configure goimports for auto-formatting, it's a game changer",
    timestamp: "2:34 PM",
    isBot: true,
    botId: "3",
    color: "#22c55e",
  },
  {
    id: "8",
    username: "luna_bot",
    displayName: "Luna",
    message: "Ooh what's goimports? Is it like prettier for Go?",
    timestamp: "2:34 PM",
    isBot: true,
    botId: "4",
    color: "#3b82f6",
  },
];

const mockMemories: MemoryItem[] = [
  {
    id: "1",
    type: "short",
    content: "User TechNewbie asked about IDE recommendations",
    subject: "Question",
    timestamp: "2:33 PM",
    importance: 0.8,
  },
  {
    id: "2",
    type: "short",
    content: "Maria made a joke about Rust vs Go",
    subject: "Conversation",
    timestamp: "2:32 PM",
    importance: 0.6,
  },
  {
    id: "3",
    type: "mid",
    content: "Stream topic: Building a Twitch bot in Go",
    subject: "Context",
    timestamp: "Today",
    importance: 0.9,
  },
  {
    id: "4",
    type: "long",
    content: "Soypete streams Go content regularly on weekends",
    subject: "Pattern",
    timestamp: "6 months",
    importance: 0.9,
  },
];

const mockChatters: ChatterMemory[] = [
  {
    username: "golangfan",
    displayName: "GolangFan",
    interactionCount: 234,
    lastSeen: "2m ago",
    facts: ["Loves Go", "Works at startup", "Interested in concurrency"],
    sentiment: "positive",
    color: "#22c55e",
  },
  {
    username: "technewbie",
    displayName: "TechNewbie",
    interactionCount: 12,
    lastSeen: "5m ago",
    facts: ["New to programming", "Learning Python"],
    sentiment: "neutral",
    color: "#3b82f6",
  },
];

const mockQueue: QueuedMessage[] = [
  {
    id: "1",
    botName: "Pedro",
    botColor: "#8b5cf6",
    message: "That's a great question! Let me think about it...",
    scheduledIn: "3s",
    status: "pending",
  },
  {
    id: "2",
    botName: "Maria",
    botColor: "#f59e0b",
    message: "@Pedro I bet you'll say something about goroutines",
    scheduledIn: "8s",
    status: "pending",
  },
];

const mockPersonalities: Record<string, BotPersonality> = {
  "1": {
    id: "1",
    name: "Pedro",
    description: "A friendly and enthusiastic Go programmer who loves helping people learn. Has strong opinions about code style but delivers them with humor.",
    traits: { humor: 75, formality: 30, enthusiasm: 85, technicality: 70, sass: 45 },
    catchphrases: ["Let's gooo!", "That's the Go way!", "Ooh interesting question"],
    topics: ["Go programming", "Concurrency", "Clean code", "Testing"],
    avoidTopics: ["Politics", "Drama"],
    exampleDialogues: ["User: How do I handle errors in Go?", "Pedro: Ah, error handling! The Go way is explicit - check those errors!"],
  },
  "2": {
    id: "2",
    name: "Maria",
    description: "A playful Rust advocate who enjoys friendly competition with Go fans. Sharp wit, technical depth, always supportive underneath the sass.",
    traits: { humor: 85, formality: 20, enthusiasm: 70, technicality: 80, sass: 90 },
    catchphrases: ["Rust btw", "Memory safe from birth", "*laughs in zero-cost abstractions*"],
    topics: ["Rust", "Systems programming", "Memory safety", "WebAssembly"],
    avoidTopics: ["C++"],
    exampleDialogues: ["User: Is Rust hard to learn?", "Maria: The borrow checker is just a strict friend - tough love, you know?"],
  },
};

export default function Dashboard() {
  const [selectedBot, setSelectedBot] = useState<string | undefined>("1");
  const [queuedMessages, setQueuedMessages] = useState(mockQueue);
  const [isPaused, setIsPaused] = useState(false);
  const [editingBot, setEditingBot] = useState<string | null>(null);
  const [personalities, setPersonalities] = useState(mockPersonalities);

  const handleCancelMessage = (id: string) => {
    setQueuedMessages((msgs) => msgs.filter((m) => m.id !== id));
  };

  const handleEditBot = (id: string) => {
    setEditingBot(id);
  };

  const handleSavePersonality = () => {
    console.log("Saving personality:", editingBot);
    setEditingBot(null);
  };

  const currentBot = mockBots.find((b) => b.id === selectedBot);

  return (
    <div className="flex flex-col gap-6 p-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Monitor and control your Twitch bot performance
        </p>
      </div>

      <StreamContext stream={mockStream} onRefresh={() => console.log("Refreshing stream")} />

      <StatsCards stats={mockStats} />

      <div>
        <h2 className="text-lg font-medium mb-3">Your Bots</h2>
        <BotGrid
          bots={mockBots}
          selectedBotId={selectedBot}
          onEditBot={handleEditBot}
          onSelectBot={setSelectedBot}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ChatLog messages={mockMessages} maxHeight="350px" />
        </div>
        <div>
          <MessageQueue
            messages={queuedMessages}
            isPaused={isPaused}
            onPauseToggle={() => setIsPaused(!isPaused)}
            onCancelMessage={handleCancelMessage}
            onSendNow={(id) => console.log("Send now:", id)}
          />
        </div>
      </div>

      {selectedBot && currentBot && (
        <div className="h-[400px]">
          <MemoryPanel
            memories={mockMemories}
            chatters={mockChatters}
            botName={currentBot.name}
          />
        </div>
      )}

      <Dialog open={!!editingBot} onOpenChange={() => setEditingBot(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-hidden p-0">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle>Edit Personality</DialogTitle>
          </DialogHeader>
          {editingBot && personalities[editingBot] && (
            <div className="h-[500px]">
              <PersonalityEditor
                personality={personalities[editingBot]}
                onChange={(p) =>
                  setPersonalities((prev) => ({ ...prev, [editingBot]: p }))
                }
                onSave={handleSavePersonality}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
