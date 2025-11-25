import { StatsCards, type DashboardStats } from "../StatsCards";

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

export default function StatsCardsExample() {
  return (
    <div className="w-full max-w-4xl">
      <StatsCards stats={mockStats} />
    </div>
  );
}
