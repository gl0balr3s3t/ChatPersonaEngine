import { useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ChatMessage, type ChatMessageData } from "./ChatMessage";
import { MessageSquare } from "lucide-react";

interface ChatLogProps {
  messages: ChatMessageData[];
  title?: string;
  maxHeight?: string;
}

export function ChatLog({ messages, title = "Live Chat", maxHeight = "400px" }: ChatLogProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <Card className="flex flex-col">
      <div className="flex items-center gap-2 p-3 border-b border-card-border">
        <MessageSquare className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium">{title}</span>
        <span className="text-xs text-muted-foreground ml-auto">
          {messages.length} messages
        </span>
      </div>
      <ScrollArea style={{ height: maxHeight }} className="p-2">
        <div className="space-y-0.5">
          {messages.map((msg) => (
            <ChatMessage key={msg.id} message={msg} />
          ))}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>
    </Card>
  );
}
