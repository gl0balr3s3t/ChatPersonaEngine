import { Card } from "@/components/ui/card";
import { MessageSquare, Brain, Users, Clock, TrendingUp, TrendingDown } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  change?: number;
  icon: "messages" | "memory" | "users" | "uptime";
}

function StatCard({ title, value, change, icon }: StatCardProps) {
  const icons = {
    messages: MessageSquare,
    memory: Brain,
    users: Users,
    uptime: Clock,
  };
  const Icon = icons[icon];

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <div className="h-9 w-9 rounded-md bg-primary/10 flex items-center justify-center">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        {change !== undefined && (
          <div
            className={`flex items-center gap-0.5 text-xs ${
              change >= 0 ? "text-status-online" : "text-destructive"
            }`}
          >
            {change >= 0 ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            <span>{Math.abs(change)}%</span>
          </div>
        )}
      </div>
      <div className="mt-3">
        <p className="text-2xl font-semibold">{value}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{title}</p>
      </div>
    </Card>
  );
}

export interface DashboardStats {
  totalMessages: number;
  messageChange: number;
  memoryNodes: number;
  memoryChange: number;
  uniqueChatters: number;
  chatterChange: number;
  uptime: string;
}

interface StatsCardsProps {
  stats: DashboardStats;
}

export function StatsCards({ stats }: StatsCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <StatCard
        title="Messages Today"
        value={stats.totalMessages}
        change={stats.messageChange}
        icon="messages"
      />
      <StatCard
        title="Memory Nodes"
        value={stats.memoryNodes}
        change={stats.memoryChange}
        icon="memory"
      />
      <StatCard
        title="Unique Chatters"
        value={stats.uniqueChatters}
        change={stats.chatterChange}
        icon="users"
      />
      <StatCard title="Session Uptime" value={stats.uptime} icon="uptime" />
    </div>
  );
}
