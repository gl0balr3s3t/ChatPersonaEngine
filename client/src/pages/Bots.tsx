import { useState } from "react";
import { BotGrid } from "@/components/BotGrid";
import { PersonalityEditor, type BotPersonality } from "@/components/PersonalityEditor";
import { MemoryPanel, type MemoryItem, type ChatterMemory } from "@/components/MemoryPanel";
import type { BotData } from "@/components/BotCard";
import { Button } from "@/components/ui/button";
import { Power, PowerOff, RefreshCw } from "lucide-react";

// todo: remove mock functionality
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

const mockPersonalities: Record<string, BotPersonality> = {
  "1": {
    id: "1",
    name: "Pedro",
    description: "A friendly and enthusiastic Go programmer who loves helping people learn.",
    traits: { humor: 75, formality: 30, enthusiasm: 85, technicality: 70, sass: 45 },
    catchphrases: ["Let's gooo!", "That's the Go way!"],
    topics: ["Go programming", "Concurrency"],
    avoidTopics: ["Politics"],
    exampleDialogues: [],
  },
  "2": {
    id: "2",
    name: "Maria",
    description: "A playful Rust advocate who enjoys friendly competition.",
    traits: { humor: 85, formality: 20, enthusiasm: 70, technicality: 80, sass: 90 },
    catchphrases: ["Rust btw", "Memory safe from birth"],
    topics: ["Rust", "Systems programming"],
    avoidTopics: [],
    exampleDialogues: [],
  },
  "3": {
    id: "3",
    name: "Dave",
    description: "A chill mentor who explains concepts in simple terms.",
    traits: { humor: 50, formality: 40, enthusiasm: 60, technicality: 50, sass: 20 },
    catchphrases: ["Let me break that down", "Good question!"],
    topics: ["Teaching", "Fundamentals"],
    avoidTopics: [],
    exampleDialogues: [],
  },
  "4": {
    id: "4",
    name: "Luna",
    description: "A curious learner who asks insightful questions.",
    traits: { humor: 65, formality: 35, enthusiasm: 80, technicality: 40, sass: 30 },
    catchphrases: ["Ooh interesting!", "Wait, how does that work?"],
    topics: ["Learning", "Discovery"],
    avoidTopics: [],
    exampleDialogues: [],
  },
  "5": {
    id: "5",
    name: "Max",
    description: "The ultimate hype machine who celebrates every achievement.",
    traits: { humor: 90, formality: 10, enthusiasm: 100, technicality: 30, sass: 40 },
    catchphrases: ["HYPE!", "POG!", "Let's gooooo!"],
    topics: ["Celebrations", "Encouragement"],
    avoidTopics: [],
    exampleDialogues: [],
  },
};

const mockMemories: MemoryItem[] = [
  { id: "1", type: "short", content: "User TechNewbie asked about IDE recommendations", subject: "Question", timestamp: "2:33 PM", importance: 0.8 },
  { id: "2", type: "mid", content: "Stream topic: Building a Twitch bot in Go", subject: "Context", timestamp: "Today", importance: 0.9 },
  { id: "3", type: "long", content: "Soypete streams Go content regularly", subject: "Pattern", timestamp: "6 months", importance: 0.9 },
];

const mockChatters: ChatterMemory[] = [
  { username: "golangfan", displayName: "GolangFan", interactionCount: 234, lastSeen: "2m ago", facts: ["Loves Go"], sentiment: "positive", color: "#22c55e" },
];

export default function Bots() {
  const [selectedBot, setSelectedBot] = useState<string>("1");
  const [personalities, setPersonalities] = useState(mockPersonalities);

  const currentBot = mockBots.find((b) => b.id === selectedBot);

  return (
    <div className="flex flex-col h-full p-6 gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Bot Management</h1>
          <p className="text-sm text-muted-foreground">
            Configure and control your 5 Twitch chat bots
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" className="gap-2" data-testid="button-start-all">
            <Power className="h-4 w-4" />
            Start All
          </Button>
          <Button variant="secondary" className="gap-2" data-testid="button-stop-all">
            <PowerOff className="h-4 w-4" />
            Stop All
          </Button>
          <Button variant="secondary" size="icon" data-testid="button-refresh">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <BotGrid
        bots={mockBots}
        selectedBotId={selectedBot}
        onEditBot={setSelectedBot}
        onSelectBot={setSelectedBot}
      />

      {currentBot && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 min-h-0">
          <div className="h-[450px]">
            <PersonalityEditor
              personality={personalities[selectedBot]}
              onChange={(p) => setPersonalities((prev) => ({ ...prev, [selectedBot]: p }))}
              onSave={() => console.log("Saved")}
            />
          </div>
          <div className="h-[450px]">
            <MemoryPanel
              memories={mockMemories}
              chatters={mockChatters}
              botName={currentBot.name}
            />
          </div>
        </div>
      )}
    </div>
  );
}
