import { BotCard, type BotData } from "../BotCard";

// todo: remove mock functionality
const mockBot: BotData = {
  id: "1",
  name: "Pedro",
  username: "soy_llm_bot",
  status: "online",
  personality: "Friendly helper, loves Go programming",
  messagesSent: 47,
  lastActive: "2m ago",
  color: "#8b5cf6",
};

export default function BotCardExample() {
  return (
    <div className="w-80">
      <BotCard
        bot={mockBot}
        onEdit={(id) => console.log("Edit bot:", id)}
        onToggle={(id) => console.log("Toggle bot:", id)}
      />
    </div>
  );
}
