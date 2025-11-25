import { ChatLog } from "../ChatLog";
import type { ChatMessageData } from "../ChatMessage";

// todo: remove mock functionality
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
];

export default function ChatLogExample() {
  return (
    <div className="w-[450px]">
      <ChatLog messages={mockMessages} maxHeight="300px" />
    </div>
  );
}
