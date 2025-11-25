import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Clock, Send, X, Pause, Play } from "lucide-react";

export interface QueuedMessage {
  id: string;
  botName: string;
  botColor: string;
  message: string;
  scheduledIn: string;
  status: "pending" | "sending" | "paused";
}

interface MessageQueueProps {
  messages: QueuedMessage[];
  isPaused: boolean;
  onPauseToggle: () => void;
  onCancelMessage: (id: string) => void;
  onSendNow: (id: string) => void;
}

export function MessageQueue({
  messages,
  isPaused,
  onPauseToggle,
  onCancelMessage,
  onSendNow,
}: MessageQueueProps) {
  return (
    <Card className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 p-3 border-b border-card-border">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Message Queue</span>
          <Badge variant="secondary" className="text-xs">
            {messages.length}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onPauseToggle}
          className="gap-1"
          data-testid="button-queue-pause"
        >
          {isPaused ? (
            <>
              <Play className="h-3 w-3" />
              Resume
            </>
          ) : (
            <>
              <Pause className="h-3 w-3" />
              Pause
            </>
          )}
        </Button>
      </div>

      <ScrollArea className="flex-1 p-3">
        <div className="space-y-2">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className="p-2 rounded-md bg-accent/50 text-sm"
              data-testid={`queue-message-${msg.id}`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <div
                    className="h-5 w-5 rounded-full flex items-center justify-center text-white text-xs"
                    style={{ backgroundColor: msg.botColor }}
                  >
                    {msg.botName[0]}
                  </div>
                  <span className="font-medium text-xs">{msg.botName}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground font-mono">
                    {msg.scheduledIn}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => onSendNow(msg.id)}
                    data-testid={`button-send-now-${msg.id}`}
                  >
                    <Send className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => onCancelMessage(msg.id)}
                    data-testid={`button-cancel-${msg.id}`}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              <p className="text-sm pl-7">{msg.message}</p>
            </div>
          ))}
          {messages.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              No messages queued
            </p>
          )}
        </div>
      </ScrollArea>
    </Card>
  );
}
