import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Settings, MessageSquare, Brain, Wifi, WifiOff } from "lucide-react";

export interface BotData {
  id: string;
  name: string;
  username: string;
  status: "online" | "offline" | "connecting";
  personality: string;
  messagesSent: number;
  lastActive: string;
  color: string;
}

interface BotCardProps {
  bot: BotData;
  onEdit?: (id: string) => void;
  onToggle?: (id: string) => void;
  isSelected?: boolean;
}

export function BotCard({ bot, onEdit, onToggle, isSelected }: BotCardProps) {
  const statusColors = {
    online: "bg-status-online",
    offline: "bg-status-offline",
    connecting: "bg-status-away animate-pulse",
  };

  return (
    <Card
      className={`p-4 hover-elevate cursor-pointer transition-all ${
        isSelected ? "ring-2 ring-primary" : ""
      }`}
      onClick={() => onToggle?.(bot.id)}
      data-testid={`card-bot-${bot.id}`}
    >
      <div className="flex items-start gap-3">
        <div className="relative">
          <Avatar className="h-12 w-12">
            <AvatarFallback
              style={{ backgroundColor: bot.color }}
              className="text-white font-medium"
            >
              {bot.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div
            className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card ${statusColors[bot.status]}`}
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium truncate">{bot.name}</h3>
            <Badge variant="secondary" className="text-xs">
              @{bot.username}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {bot.personality}
          </p>

          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <MessageSquare className="h-3 w-3" />
              <span>{bot.messagesSent} today</span>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Brain className="h-3 w-3" />
              <span>{bot.lastActive}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => {
              e.stopPropagation();
              onEdit?.(bot.id);
            }}
            data-testid={`button-edit-bot-${bot.id}`}
          >
            <Settings className="h-4 w-4" />
          </Button>
          <div className="flex items-center justify-center">
            {bot.status === "online" ? (
              <Wifi className="h-4 w-4 text-status-online" />
            ) : (
              <WifiOff className="h-4 w-4 text-status-offline" />
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
