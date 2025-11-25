import { useEffect, useRef, useCallback, useState } from "react";
import { queryClient } from "@/lib/queryClient";

type WebSocketMessage = {
  type: string;
  [key: string]: any;
};

export function useWebSocket() {
  const wsRef = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);

    ws.onopen = () => {
      console.log("[WebSocket] Connected");
      setIsConnected(true);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as WebSocketMessage;
        setLastMessage(data);

        switch (data.type) {
          case "chat:message":
          case "chat:botMessage":
            queryClient.invalidateQueries({ queryKey: ["/api/chat"] });
            break;
          case "bot:created":
          case "bot:updated":
          case "bot:deleted":
          case "bot:connected":
          case "bot:disconnected":
            queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
            break;
          case "personality:updated":
            queryClient.invalidateQueries({ queryKey: ["/api/bots", data.botId, "personality"] });
            queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
            break;
          case "memory:created":
            queryClient.invalidateQueries({ queryKey: ["/api/bots", data.botId, "memories"] });
            break;
          case "settings:updated":
            queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
            break;
          case "stream:updated":
            queryClient.invalidateQueries({ queryKey: ["/api/stream"] });
            break;
        }
      } catch (error) {
        console.error("[WebSocket] Failed to parse message:", error);
      }
    };

    ws.onclose = () => {
      console.log("[WebSocket] Disconnected");
      setIsConnected(false);
      wsRef.current = null;

      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, 3000);
    };

    ws.onerror = (error) => {
      console.error("[WebSocket] Error:", error);
    };

    wsRef.current = ws;
  }, []);

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  return { isConnected, lastMessage };
}
