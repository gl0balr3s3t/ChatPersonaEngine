import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Bot, Personality, ChatMessage, Memory, Chatter, Settings, StreamContext as StreamContextType } from "@shared/schema";

export interface BotWithPersonality extends Omit<Bot, 'oauthToken'> {
  personality?: Personality | null;
  hasToken?: boolean;
}

export function useBots() {
  return useQuery<BotWithPersonality[]>({
    queryKey: ["/api/bots"],
    refetchInterval: 5000,
  });
}

export function useBot(id: string) {
  return useQuery<BotWithPersonality>({
    queryKey: ["/api/bots", id],
    enabled: !!id,
  });
}

export function useCreateBot() {
  return useMutation({
    mutationFn: async (data: Partial<Bot>) => {
      const res = await apiRequest("POST", "/api/bots", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
    },
  });
}

export function useUpdateBot() {
  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Bot> }) => {
      const res = await apiRequest("PATCH", `/api/bots/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
    },
  });
}

export function useDeleteBot() {
  return useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/bots/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
    },
  });
}

export function useConnectBot() {
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/bots/${id}/connect`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
    },
  });
}

export function useDisconnectBot() {
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("POST", `/api/bots/${id}/disconnect`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
    },
  });
}

export function useSendMessage() {
  return useMutation({
    mutationFn: async ({ botId, message }: { botId: string; message: string }) => {
      const res = await apiRequest("POST", `/api/bots/${botId}/message`, { message });
      return res.json();
    },
  });
}

export function usePersonality(botId: string) {
  return useQuery<Personality>({
    queryKey: ["/api/bots", botId, "personality"],
    enabled: !!botId,
  });
}

export function useUpdatePersonality() {
  return useMutation({
    mutationFn: async ({ botId, data }: { botId: string; data: Partial<Personality> }) => {
      const res = await apiRequest("PATCH", `/api/bots/${botId}/personality`, data);
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/bots", variables.botId, "personality"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
    },
  });
}

export function useMemories(botId: string, type?: string) {
  const queryKey = type 
    ? ["/api/bots", botId, "memories", { type }]
    : ["/api/bots", botId, "memories"];
  
  return useQuery<Memory[]>({
    queryKey,
    enabled: !!botId,
  });
}

export function useCreateMemory() {
  return useMutation({
    mutationFn: async ({ botId, data }: { botId: string; data: Partial<Memory> }) => {
      const res = await apiRequest("POST", `/api/bots/${botId}/memories`, data);
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/bots", variables.botId, "memories"] });
    },
  });
}

export function useChatMessages(channel: string, limit = 100) {
  return useQuery<ChatMessage[]>({
    queryKey: ["/api/chat", channel, { limit: limit.toString() }],
    enabled: !!channel,
    refetchInterval: 3000,
  });
}

export function useChatters() {
  return useQuery<Chatter[]>({
    queryKey: ["/api/chatters"],
    refetchInterval: 10000,
  });
}

export function useChatter(username: string) {
  return useQuery<Chatter>({
    queryKey: ["/api/chatters", username],
    enabled: !!username,
  });
}

export function useSettings() {
  return useQuery<Settings>({
    queryKey: ["/api/settings"],
  });
}

export function useUpdateSettings() {
  return useMutation({
    mutationFn: async (data: Partial<Settings>) => {
      const res = await apiRequest("PATCH", "/api/settings", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
    },
  });
}

export function useStreamContext(channel: string) {
  return useQuery<StreamContextType>({
    queryKey: ["/api/stream", channel],
    enabled: !!channel,
    refetchInterval: 30000,
  });
}

export function useUpdateStreamContext() {
  return useMutation({
    mutationFn: async ({ channel, data }: { channel: string; data: Partial<StreamContextType> }) => {
      const res = await apiRequest("PATCH", `/api/stream/${channel}`, data);
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stream", variables.channel] });
    },
  });
}

export function useRefreshStreamMetadata() {
  return useMutation({
    mutationFn: async (channel: string) => {
      const res = await apiRequest("POST", `/api/stream/${channel}/refresh`);
      return res.json();
    },
    onSuccess: (_, channel) => {
      queryClient.invalidateQueries({ queryKey: ["/api/stream", channel] });
    },
  });
}

export function useTwitchApiStatus() {
  return useQuery<{ configured: boolean; message: string }>({
    queryKey: ["/api/twitch/status"],
  });
}

export function useJoinChannel() {
  return useMutation({
    mutationFn: async (channel: string) => {
      const res = await apiRequest("POST", "/api/channel/join", { channel });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/status"] });
    },
  });
}

export function useLeaveChannel() {
  return useMutation({
    mutationFn: async (channel: string) => {
      const res = await apiRequest("POST", "/api/channel/leave", { channel });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/status"] });
    },
  });
}

export function useStatus() {
  return useQuery<{
    isRunning: boolean;
    connectedBots: string[];
    targetChannel: string;
    pendingResponses: number;
  }>({
    queryKey: ["/api/status"],
    refetchInterval: 5000,
  });
}

export function useStartOrchestrator() {
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/orchestrator/start");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
    },
  });
}

export function useStopOrchestrator() {
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/orchestrator/stop");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bots"] });
    },
  });
}
