import { useState } from "react";
import { BotGrid } from "../BotGrid";
import type { BotData } from "../BotCard";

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

export default function BotGridExample() {
  const [selected, setSelected] = useState<string | undefined>("1");

  return (
    <div className="w-full max-w-4xl">
      <BotGrid
        bots={mockBots}
        selectedBotId={selected}
        onEditBot={(id) => console.log("Edit:", id)}
        onSelectBot={setSelected}
      />
    </div>
  );
}
