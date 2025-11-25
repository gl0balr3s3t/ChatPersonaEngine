import { MemoryPanel, type MemoryItem, type ChatterMemory } from "../MemoryPanel";

// todo: remove mock functionality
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
    type: "mid",
    content: "Chat mood is positive and engaged with technical discussion",
    subject: "Sentiment",
    timestamp: "Today",
    importance: 0.7,
  },
  {
    id: "5",
    type: "long",
    content: "Soypete streams Go content regularly on weekends",
    subject: "Pattern",
    timestamp: "6 months",
    importance: 0.9,
  },
  {
    id: "6",
    type: "long",
    content: "GolangFan is a regular viewer who loves concurrency topics",
    subject: "User",
    timestamp: "1 year",
    importance: 0.85,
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

export default function MemoryPanelExample() {
  return (
    <div className="w-96 h-[450px]">
      <MemoryPanel
        memories={mockMemories}
        chatters={mockChatters}
        botName="Pedro"
      />
    </div>
  );
}
