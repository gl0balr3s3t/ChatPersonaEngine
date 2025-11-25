import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export interface ChatMessageData {
  id: string;
  username: string;
  displayName: string;
  message: string;
  timestamp: string;
  isBot?: boolean;
  botId?: string;
  color: string;
}

interface ChatMessageProps {
  message: ChatMessageData;
  showTimestamp?: boolean;
}

export function ChatMessage({ message, showTimestamp = true }: ChatMessageProps) {
  return (
    <div
      className={`flex items-start gap-2 py-1.5 px-2 rounded-md ${
        message.isBot ? "bg-accent/50" : "hover-elevate"
      }`}
      data-testid={`message-${message.id}`}
    >
      <Avatar className="h-6 w-6 shrink-0">
        <AvatarFallback
          style={{ backgroundColor: message.color }}
          className="text-white text-xs"
        >
          {message.displayName.slice(0, 1).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 flex-wrap">
          <span
            className="font-medium text-sm"
            style={{ color: message.color }}
          >
            {message.displayName}
          </span>
          {showTimestamp && (
            <span className="text-xs text-muted-foreground font-mono">
              {message.timestamp}
            </span>
          )}
        </div>
        <p className="text-sm break-words">{message.message}</p>
      </div>
    </div>
  );
}
