import { useState } from "react";
import { MessageQueue, type QueuedMessage } from "../MessageQueue";

// todo: remove mock functionality
const initialMessages: QueuedMessage[] = [
  {
    id: "1",
    botName: "Pedro",
    botColor: "#8b5cf6",
    message: "That's a great question! Let me think about it...",
    scheduledIn: "3s",
    status: "pending",
  },
  {
    id: "2",
    botName: "Maria",
    botColor: "#f59e0b",
    message: "@Pedro I bet you'll say something about goroutines",
    scheduledIn: "8s",
    status: "pending",
  },
  {
    id: "3",
    botName: "Dave",
    botColor: "#22c55e",
    message: "Welcome to the stream, newbies! Check out the !commands",
    scheduledIn: "15s",
    status: "pending",
  },
];

export default function MessageQueueExample() {
  const [messages, setMessages] = useState(initialMessages);
  const [isPaused, setIsPaused] = useState(false);

  const handleCancel = (id: string) => {
    setMessages((msgs) => msgs.filter((m) => m.id !== id));
  };

  return (
    <div className="w-96 h-80">
      <MessageQueue
        messages={messages}
        isPaused={isPaused}
        onPauseToggle={() => setIsPaused(!isPaused)}
        onCancelMessage={handleCancel}
        onSendNow={(id) => console.log("Send now:", id)}
      />
    </div>
  );
}
