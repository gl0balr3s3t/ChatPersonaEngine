import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
  Check, 
  AlertCircle, 
  Loader2, 
  RefreshCw, 
  Eye, 
  EyeOff,
  Power,
  PowerOff,
  ExternalLink,
  Radio,
  Gamepad2,
  Users,
  Globe,
  Tag
} from "lucide-react";
import { useBots, useUpdateBot, useConnectBot, useDisconnectBot, useJoinChannel, useSettings, useStreamContext, useRefreshStreamMetadata, useTwitchApiStatus } from "@/hooks/use-bots";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";

export default function Credentials() {
  const { toast } = useToast();
  const { data: bots, isLoading: botsLoading } = useBots();
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const { data: twitchStatus } = useTwitchApiStatus();
  const [channelInput, setChannelInput] = useState("");
  const [editingTokens, setEditingTokens] = useState<Record<string, string>>({});
  const [editingUsernames, setEditingUsernames] = useState<Record<string, string>>({});
  const [showTokens, setShowTokens] = useState<Record<string, boolean>>({});
  const [savingBot, setSavingBot] = useState<string | null>(null);
  
  const updateBot = useUpdateBot();
  const connectBot = useConnectBot();
  const disconnectBot = useDisconnectBot();
  const joinChannel = useJoinChannel();
  const refreshMetadata = useRefreshStreamMetadata();
  
  const { data: streamContext, isLoading: streamLoading } = useStreamContext(settings?.targetChannel || "");

  useEffect(() => {
    if (settings?.targetChannel) {
      setChannelInput(settings.targetChannel);
    }
  }, [settings?.targetChannel]);

  useEffect(() => {
    if (bots) {
      const usernames: Record<string, string> = {};
      bots.forEach(bot => {
        usernames[bot.id] = bot.username;
      });
      setEditingUsernames(usernames);
    }
  }, [bots]);

  const handleRefreshMetadata = async () => {
    if (!settings?.targetChannel) {
      toast({ title: "No channel set", description: "Please set a target channel first", variant: "destructive" });
      return;
    }
    try {
      await refreshMetadata.mutateAsync(settings.targetChannel);
      toast({ title: "Stream info updated" });
    } catch (error: any) {
      const message = error?.message || "Failed to fetch stream metadata";
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  };

  const handleSaveChannel = async () => {
    if (!channelInput.trim()) {
      toast({ title: "Error", description: "Channel name is required", variant: "destructive" });
      return;
    }
    try {
      await joinChannel.mutateAsync(channelInput.trim().toLowerCase());
      toast({ title: "Channel saved", description: `Now targeting #${channelInput}` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save channel", variant: "destructive" });
    }
  };

  const handleSaveBot = async (botId: string) => {
    const token = editingTokens[botId];
    const username = editingUsernames[botId];
    
    if (!username?.trim()) {
      toast({ title: "Error", description: "Username is required", variant: "destructive" });
      return;
    }

    setSavingBot(botId);
    try {
      const updateData: any = { username: username.trim().toLowerCase() };
      if (token && token !== "oauth:***configured***") {
        updateData.oauthToken = token;
      }
      
      await updateBot.mutateAsync({ id: botId, data: updateData });
      setEditingTokens(prev => ({ ...prev, [botId]: "" }));
      toast({ title: "Account saved" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save account", variant: "destructive" });
    } finally {
      setSavingBot(null);
    }
  };

  const handleToggleConnection = async (botId: string, isConnected: boolean) => {
    try {
      if (isConnected) {
        await disconnectBot.mutateAsync(botId);
        toast({ title: "Disconnected" });
      } else {
        await connectBot.mutateAsync(botId);
        toast({ title: "Connected to Twitch" });
      }
    } catch (error) {
      toast({ title: "Connection failed", description: "Check your OAuth token", variant: "destructive" });
    }
  };

  const connectedCount = bots?.filter(b => b.status === "online").length || 0;

  if (botsLoading || settingsLoading) {
    return (
      <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold">Twitch Accounts</h1>
        <p className="text-sm text-muted-foreground">
          Connect your Twitch bot accounts to start chatting
        </p>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-medium">Target Channel</h2>
          {settings?.targetChannel && (
            <Badge variant="secondary">#{settings.targetChannel}</Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          All your bots will join this channel and respond to chat
        </p>
        <div className="flex gap-2">
          <Input
            value={channelInput}
            onChange={(e) => setChannelInput(e.target.value.toLowerCase())}
            placeholder="Enter channel name (e.g., ninja)"
            className="flex-1"
            data-testid="input-channel"
          />
          <Button 
            onClick={handleSaveChannel}
            disabled={joinChannel.isPending || !channelInput.trim()}
            data-testid="button-save-channel"
          >
            {joinChannel.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
          </Button>
        </div>
      </Card>

      {settings?.targetChannel && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Radio className="h-4 w-4 text-muted-foreground" />
              <h2 className="font-medium">Stream Status</h2>
            </div>
            <div className="flex items-center gap-2">
              {streamContext?.isLive ? (
                <Badge variant="destructive">Live</Badge>
              ) : (
                <Badge variant="secondary">Offline</Badge>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={handleRefreshMetadata}
                disabled={refreshMetadata.isPending || !twitchStatus?.configured}
                data-testid="button-refresh-metadata"
              >
                <RefreshCw className={`h-4 w-4 ${refreshMetadata.isPending ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>

          {!twitchStatus?.configured && (
            <div className="flex items-start gap-3 p-3 rounded-md bg-amber-500/10 border border-amber-500/20 mb-4">
              <AlertCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-sm text-muted-foreground">
                Add TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET to enable stream info
              </p>
            </div>
          )}

          {streamLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : streamContext ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {streamContext?.profileImageUrl ? (
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={streamContext.profileImageUrl} alt={streamContext.channel || ""} />
                    <AvatarFallback>{(streamContext.channel || "?").charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                ) : (
                  <Avatar className="h-12 w-12">
                    <AvatarFallback>{(streamContext?.channel || settings?.targetChannel || "?").charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-medium">#{streamContext?.channel || settings?.targetChannel}</p>
                  {streamContext?.title && (
                    <p className="text-sm text-muted-foreground truncate">{streamContext.title}</p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                {streamContext?.category && (
                  <span className="flex items-center gap-1">
                    <Gamepad2 className="h-3 w-3" /> {streamContext.category}
                  </span>
                )}
                {streamContext?.isLive && streamContext?.viewerCount > 0 && (
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" /> {streamContext.viewerCount.toLocaleString()}
                  </span>
                )}
                {streamContext?.language && (
                  <span className="flex items-center gap-1">
                    <Globe className="h-3 w-3" /> {streamContext.language.toUpperCase()}
                  </span>
                )}
              </div>
              {streamContext?.tags && Array.isArray(streamContext.tags) && streamContext.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {streamContext.tags.slice(0, 5).map((tag, i) => (
                    <Badge key={i} variant="outline" className="text-xs">{tag}</Badge>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Click refresh to fetch stream info
            </p>
          )}
        </Card>
      )}

      <Separator />

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-medium">Bot Accounts</h2>
          <p className="text-sm text-muted-foreground">
            Each bot needs its own Twitch account and OAuth token
          </p>
        </div>
        <Badge variant={connectedCount === bots?.length ? "default" : "secondary"}>
          {connectedCount}/{bots?.length || 0} Online
        </Badge>
      </div>

      <div className="space-y-3">
        {bots?.map((bot) => {
          const isConnected = bot.status === "online";
          const tokenValue = editingTokens[bot.id] || "";
          const usernameValue = editingUsernames[bot.id] || bot.username;
          const hasChanges = tokenValue || usernameValue !== bot.username;

          return (
            <Card key={bot.id} className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div 
                    className={`h-10 w-10 rounded-full flex items-center justify-center text-sm font-medium ${
                      isConnected 
                        ? 'bg-green-500/20 text-green-600' 
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {bot.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium">{bot.name}</p>
                    <p className="text-sm text-muted-foreground truncate">
                      {bot.username ? `@${bot.username}` : 'No username set'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={isConnected ? "default" : "secondary"} className="gap-1">
                    {isConnected ? <Check className="h-3 w-3" /> : <PowerOff className="h-3 w-3" />}
                    {isConnected ? "Online" : "Offline"}
                  </Badge>
                  <Button
                    variant={isConnected ? "outline" : "default"}
                    size="sm"
                    onClick={() => handleToggleConnection(bot.id, isConnected)}
                    disabled={!bot.hasToken}
                    data-testid={`button-toggle-${bot.id}`}
                  >
                    {isConnected ? (
                      <>
                        <PowerOff className="h-4 w-4 mr-1" />
                        Disconnect
                      </>
                    ) : (
                      <>
                        <Power className="h-4 w-4 mr-1" />
                        Connect
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <Label className="text-sm text-muted-foreground">Twitch Username</Label>
                  <Input
                    value={usernameValue}
                    onChange={(e) => setEditingUsernames(prev => ({ ...prev, [bot.id]: e.target.value }))}
                    placeholder="bot_username"
                    className="mt-1"
                    data-testid={`input-username-${bot.id}`}
                  />
                </div>
                <div>
                  <Label className="text-sm text-muted-foreground">OAuth Token</Label>
                  <div className="flex gap-1 mt-1">
                    <div className="relative flex-1">
                      <Input
                        type={showTokens[bot.id] ? "text" : "password"}
                        value={tokenValue}
                        onChange={(e) => setEditingTokens(prev => ({ ...prev, [bot.id]: e.target.value }))}
                        placeholder={bot.hasToken ? "oauth:•••••• (configured)" : "oauth:xxxxxxxx"}
                        className="pr-10"
                        data-testid={`input-token-${bot.id}`}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full"
                        onClick={() => setShowTokens(prev => ({ ...prev, [bot.id]: !prev[bot.id] }))}
                        data-testid={`button-toggle-token-${bot.id}`}
                      >
                        {showTokens[bot.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <a
                  href="https://twitchapps.com/tmi/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                  data-testid={`link-oauth-${bot.id}`}
                >
                  Get OAuth token <ExternalLink className="h-3 w-3" />
                </a>
                <Button
                  onClick={() => handleSaveBot(bot.id)}
                  disabled={savingBot === bot.id || !hasChanges}
                  size="sm"
                  data-testid={`button-save-${bot.id}`}
                >
                  {savingBot === bot.id ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                  Save Changes
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {(!bots || bots.length === 0) && (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground">No bots configured yet.</p>
          <p className="text-sm text-muted-foreground mt-1">
            Go to "Bots & Personalities" to add your first bot.
          </p>
        </Card>
      )}

      <Card className="p-4 bg-muted/50">
        <h3 className="font-medium text-sm mb-2">How to get OAuth tokens</h3>
        <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
          <li>Log in to Twitch with the bot's account</li>
          <li>Visit <a href="https://twitchapps.com/tmi/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline" data-testid="link-oauth-helper">twitchapps.com/tmi</a> and authorize</li>
          <li>Copy the oauth token (starts with oauth:) and paste it above</li>
        </ol>
      </Card>
    </div>
  );
}
