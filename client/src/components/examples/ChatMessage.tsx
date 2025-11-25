import { ChatMessage, type ChatMessageData } from "../ChatMessage";

// todo: remove mock functionality
const mockMessage: ChatMessageData = {
  id: "1",
  username: "viewer123",
  displayName: "CoolViewer",
  message: "Hey Pedro! What's the best way to learn Go?",
  timestamp: "2:34 PM",
  isBot: false,
  color: "#22c55e",
};

const mockBotMessage: ChatMessageData = {
  id: "2",
  username: "soy_llm_bot",
  displayName: "Pedro",
  message: "Oh man, Go is amazing! Start with the Tour of Go, it's interactive and really fun. Then build something small!",
  timestamp: "2:34 PM",
  isBot: true,
  botId: "1",
  color: "#8b5cf6",
};

export default function ChatMessageExample() {
  return (
    <div className="w-96 space-y-1">
      <ChatMessage message={mockMessage} />
      <ChatMessage message={mockBotMessage} />
    </div>
  );
}
