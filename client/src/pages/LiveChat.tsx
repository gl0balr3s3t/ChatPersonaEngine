import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChatLog } from "@/components/ChatLog";
import { MessageQueue, type QueuedMessage } from "@/components/MessageQueue";
import { StreamContext, type StreamInfo } from "@/components/StreamContext";
import type { ChatMessageData } from "@/components/ChatMessage";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Send, Wand2 } from "lucide-react";

// todo: remove mock functionality
const mockStream: StreamInfo = {
  title: "Building a Multi-Bot Chat System in Go! | !project !discord",
  category: "Software and Game Development",
  viewerCount: 127,
  uptime: "2h 34m",
  isLive: true,
  streamerName: "Soypete",
};

const mockMessages: ChatMessageData[] = [
  {
    id: "1",
    username: "streamer",
    displayName: "Soypete",
    message: "Welcome everyone! Today we're building a Twitch bot in Go",
    timestamp: "2:30 PM",
    color: "#ef4444",
  },
  {
    id: "2",
    username: "viewer1",
    displayName: "GolangFan",
    message: "Let's gooo! Been waiting for this stream",
    timestamp: "2:31 PM",
    color: "#22c55e",
  },
  {
    id: "3",
    username: "soy_llm_bot",
    displayName: "Pedro",
    message: "Hey everyone! I'm so excited to see what we build today. Go is the best language!",
    timestamp: "2:31 PM",
    isBot: true,
    botId: "1",
    color: "#8b5cf6",
  },
  {
    id: "4",
    username: "bot_maria",
    displayName: "Maria",
    message: "@Pedro I think Rust would disagree with you there haha",
    timestamp: "2:32 PM",
    isBot: true,
    botId: "2",
    color: "#f59e0b",
  },
  {
    id: "5",
    username: "viewer2",
    displayName: "TechNewbie",
    message: "What IDE do you recommend for Go?",
    timestamp: "2:33 PM",
    color: "#3b82f6",
  },
  {
    id: "6",
    username: "soy_llm_bot",
    displayName: "Pedro",
    message: "VSCode with the Go extension is amazing! GoLand is great too if you want a full IDE experience",
    timestamp: "2:33 PM",
    isBot: true,
    botId: "1",
    color: "#8b5cf6",
  },
  {
    id: "7",
    username: "dev_dave",
    displayName: "Dave",
    message: "Don't forget to configure goimports for auto-formatting, it's a game changer",
    timestamp: "2:34 PM",
    isBot: true,
    botId: "3",
    color: "#22c55e",
  },
  {
    id: "8",
    username: "luna_bot",
    displayName: "Luna",
    message: "Ooh what's goimports? Is it like prettier for Go?",
    timestamp: "2:34 PM",
    isBot: true,
    botId: "4",
    color: "#3b82f6",
  },
  {
    id: "9",
    username: "viewer3",
    displayName: "RustFan99",
    message: "Maria is right, Rust is superior in every way",
    timestamp: "2:35 PM",
    color: "#ec4899",
  },
  {
    id: "10",
    username: "bot_maria",
    displayName: "Maria",
    message: "@RustFan99 I like your style! But hey, Go is pretty cool too for certain things",
    timestamp: "2:35 PM",
    isBot: true,
    botId: "2",
    color: "#f59e0b",
  },
];

const bots = [
  { id: "1", name: "Pedro", color: "#8b5cf6" },
  { id: "2", name: "Maria", color: "#f59e0b" },
  { id: "3", name: "Dave", color: "#22c55e" },
  { id: "4", name: "Luna", color: "#3b82f6" },
  { id: "5", name: "Max", color: "#ef4444" },
];

export default function LiveChat() {
  const [messages, setMessages] = useState(mockMessages);
  const [queuedMessages, setQueuedMessages] = useState<QueuedMessage[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedBot, setSelectedBot] = useState("1");
  const [messageText, setMessageText] = useState("");
  const [sendMode, setSendMode] = useState<"immediate" | "natural" | "queue">("natural");

  const handleSendMessage = () => {
    if (!messageText.trim()) return;

    const bot = bots.find((b) => b.id === selectedBot);
    if (!bot) return;

    if (sendMode === "immediate") {
      const newMessage: ChatMessageData = {
        id: Date.now().toString(),
        username: `bot_${bot.name.toLowerCase()}`,
        displayName: bot.name,
        message: messageText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        isBot: true,
        botId: bot.id,
        color: bot.color,
      };
      setMessages((prev) => [...prev, newMessage]);
    } else {
      const delay = sendMode === "natural" ? `${Math.floor(Math.random() * 8) + 2}s` : "15s";
      const newQueued: QueuedMessage = {
        id: Date.now().toString(),
        botName: bot.name,
        botColor: bot.color,
        message: messageText,
        scheduledIn: delay,
        status: "pending",
      };
      setQueuedMessages((prev) => [...prev, newQueued]);
    }

    setMessageText("");
  };

  return (
    <div className="flex flex-col h-full p-6 gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Live Chat</h1>
        <p className="text-sm text-muted-foreground">
          Monitor and interact with Twitch chat in real-time
        </p>
      </div>

      <StreamContext stream={mockStream} />

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-0">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex-1 min-h-0">
            <ChatLog messages={messages} title="Twitch Chat" maxHeight="100%" />
          </div>

          <Card className="p-3">
            <div className="flex gap-2 mb-2">
              <Select value={selectedBot} onValueChange={setSelectedBot}>
                <SelectTrigger className="w-32" data-testid="select-bot">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {bots.map((bot) => (
                    <SelectItem key={bot.id} value={bot.id}>
                      <div className="flex items-center gap-2">
                        <div
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: bot.color }}
                        />
                        {bot.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={sendMode} onValueChange={(v) => setSendMode(v as typeof sendMode)}>
                <SelectTrigger className="w-32" data-testid="select-send-mode">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="immediate">Immediate</SelectItem>
                  <SelectItem value="natural">Natural Delay</SelectItem>
                  <SelectItem value="queue">Add to Queue</SelectItem>
                </SelectContent>
              </Select>

              <Button variant="secondary" size="icon" data-testid="button-generate">
                <Wand2 className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex gap-2">
              <Input
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Type a message..."
                onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                data-testid="input-message"
              />
              <Button onClick={handleSendMessage} data-testid="button-send">
                <Send className="h-4 w-4 mr-2" />
                Send
              </Button>
            </div>
          </Card>
        </div>

        <div className="h-full">
          <MessageQueue
            messages={queuedMessages}
            isPaused={isPaused}
            onPauseToggle={() => setIsPaused(!isPaused)}
            onCancelMessage={(id) => setQueuedMessages((m) => m.filter((msg) => msg.id !== id))}
            onSendNow={(id) => {
              const msg = queuedMessages.find((m) => m.id === id);
              if (msg) {
                const bot = bots.find((b) => b.name === msg.botName);
                const newMessage: ChatMessageData = {
                  id: Date.now().toString(),
                  username: `bot_${msg.botName.toLowerCase()}`,
                  displayName: msg.botName,
                  message: msg.message,
                  timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                  isBot: true,
                  botId: bot?.id,
                  color: msg.botColor,
                };
                setMessages((prev) => [...prev, newMessage]);
                setQueuedMessages((m) => m.filter((q) => q.id !== id));
              }
            }}
          />
        </div>
      </div>
    </div>
  );
}
