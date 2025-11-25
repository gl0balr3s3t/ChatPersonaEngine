import { useState, useEffect } from "react";
import { AccountCredentials, type TwitchAccount } from "@/components/AccountCredentials";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Key, Check, AlertCircle, Loader2, RefreshCw, Radio, Gamepad2, Users, Globe, Tag } from "lucide-react";
import { useBots, useUpdateBot, useConnectBot, useDisconnectBot, useJoinChannel, useSettings, useStreamContext, useRefreshStreamMetadata, useTwitchApiStatus } from "@/hooks/use-bots";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

export default function Credentials() {
  const { toast } = useToast();
  const { data: bots, isLoading: botsLoading } = useBots();
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const { data: twitchStatus } = useTwitchApiStatus();
  const [channelInput, setChannelInput] = useState("");
  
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

  const handleRefreshMetadata = async () => {
    if (!settings?.targetChannel) {
      toast({ title: "No channel set", description: "Please set a target channel first", variant: "destructive" });
      return;
    }
    try {
      await refreshMetadata.mutateAsync(settings.targetChannel);
      toast({ title: "Stream info updated", description: "Fetched latest stream metadata from Twitch" });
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
      await joinChannel.mutateAsync(channelInput.trim());
      toast({ title: "Channel saved", description: `Now targeting #${channelInput}` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save channel", variant: "destructive" });
    }
  };

  const handleUpdateAccount = async (id: string, updated: TwitchAccount) => {
    try {
      await updateBot.mutateAsync({
        id,
        data: {
          oauthToken: updated.oauthToken,
        },
      });
      toast({ title: "Credentials updated", description: `${updated.botName}'s token has been saved` });
    } catch (error) {
      toast({ title: "Error", description: "Failed to update credentials", variant: "destructive" });
    }
  };

  const handleTestConnection = async (id: string) => {
    try {
      await connectBot.mutateAsync(id);
      toast({ title: "Connected", description: "Bot successfully connected to Twitch" });
    } catch (error) {
      toast({ title: "Connection failed", description: "Check your OAuth token", variant: "destructive" });
    }
  };

  const transformedAccounts: TwitchAccount[] = bots?.map(bot => ({
    id: bot.id,
    botName: bot.name,
    username: bot.username,
    oauthToken: bot.hasToken ? "oauth:***configured***" : "",
    isConnected: bot.status === "online",
  })) || [];

  const connectedCount = transformedAccounts.filter(a => a.isConnected).length;

  if (botsLoading || settingsLoading) {
    return (
      <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
        <div>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-72 mt-2" />
        </div>
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-semibold">Credentials</h1>
        <p className="text-sm text-muted-foreground">
          Manage API keys and Twitch account connections
        </p>
      </div>

      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Key className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">OpenAI API Key</span>
          </div>
          <Badge variant="default" className="gap-1">
            <Check className="h-3 w-3" />
            Configured via Secrets
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Your OpenAI API key is securely stored as an environment secret. 
          To update it, use the Secrets panel in Replit.
        </p>
      </Card>

      <Card className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="font-medium">Target Channel</span>
        </div>
        <div className="space-y-3">
          <div>
            <Label className="text-sm">Channel Name</Label>
            <Input
              value={channelInput}
              onChange={(e) => setChannelInput(e.target.value)}
              placeholder="your_channel"
              className="mt-1"
              data-testid="input-channel"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            The Twitch channel all bots will join and interact in
            {settings?.targetChannel && ` (Current: #${settings.targetChannel})`}
          </p>
          <div className="flex gap-2">
            <Button 
              onClick={handleSaveChannel}
              disabled={joinChannel.isPending}
              data-testid="button-save-channel"
            >
              {joinChannel.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Channel
            </Button>
            {settings?.targetChannel && (
              <Button
                variant="outline"
                onClick={handleRefreshMetadata}
                disabled={refreshMetadata.isPending || !twitchStatus?.configured}
                data-testid="button-refresh-metadata"
              >
                {refreshMetadata.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                Fetch Stream Info
              </Button>
            )}
          </div>
        </div>
      </Card>

      {settings?.targetChannel && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">Stream Information</span>
            </div>
            {streamContext?.isLive ? (
              <Badge variant="default" className="bg-red-500 hover:bg-red-600">Live</Badge>
            ) : (
              <Badge variant="secondary">Offline</Badge>
            )}
          </div>

          {!twitchStatus?.configured && (
            <div className="flex items-start gap-3 p-3 rounded-md bg-status-away/10 border border-status-away/20 mb-4">
              <AlertCircle className="h-4 w-4 text-status-away shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-status-away">Twitch API Not Configured</p>
                <p className="text-muted-foreground mt-1">
                  Set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET in your secrets to enable automatic stream metadata fetching.
                </p>
              </div>
            </div>
          )}

          {streamLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ) : streamContext ? (
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                {streamContext?.profileImageUrl ? (
                  <Avatar className="h-16 w-16">
                    <AvatarImage src={streamContext.profileImageUrl} alt={streamContext.channel || ""} />
                    <AvatarFallback>{(streamContext.channel || settings?.targetChannel || "?").charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                ) : (
                  <Avatar className="h-16 w-16">
                    <AvatarFallback>{(streamContext?.channel || settings?.targetChannel || "?").charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium truncate">#{streamContext?.channel || settings?.targetChannel || "unknown"}</h3>
                  {streamContext?.title && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{streamContext.title}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                {streamContext?.category && (
                  <div className="flex items-center gap-2">
                    <Gamepad2 className="h-4 w-4 text-muted-foreground" />
                    <span className="truncate">{streamContext.category}</span>
                  </div>
                )}
                {streamContext?.isLive && streamContext?.viewerCount !== undefined && streamContext.viewerCount > 0 && (
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span>{streamContext.viewerCount.toLocaleString()} viewers</span>
                  </div>
                )}
                {streamContext?.language && (
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <span className="uppercase">{streamContext.language}</span>
                  </div>
                )}
                {streamContext?.tags && Array.isArray(streamContext.tags) && streamContext.tags.length > 0 && (
                  <div className="flex items-center gap-2 col-span-2">
                    <Tag className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="flex flex-wrap gap-1">
                      {streamContext.tags.slice(0, 5).map((tag, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{tag}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {streamContext?.updatedAt && (
                <p className="text-xs text-muted-foreground">
                  Last updated: {new Date(streamContext.updatedAt).toLocaleString()}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No stream information available. Click "Fetch Stream Info" to get the latest data.
            </p>
          )}
        </Card>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">Twitch Bot Accounts</h2>
        <Badge variant={connectedCount === bots?.length ? "default" : "secondary"}>
          {connectedCount}/{bots?.length || 0} Connected
        </Badge>
      </div>

      {transformedAccounts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {transformedAccounts.map((account) => (
            <AccountCredentials
              key={account.id}
              account={account}
              onChange={(updated) => handleUpdateAccount(account.id, updated)}
              onTest={() => handleTestConnection(account.id)}
              onSave={() => handleUpdateAccount(account.id, account)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-8 text-muted-foreground">
          <p>No bots configured yet.</p>
          <p className="text-sm">Go to Bot Management to add bots first.</p>
        </div>
      )}

      <Card className="p-4 border-status-away/50 bg-status-away/5">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-status-away shrink-0 mt-0.5" />
          <div>
            <h3 className="font-medium text-sm">Getting Twitch OAuth Tokens</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Each bot needs its own Twitch account and OAuth token. To get a token:
            </p>
            <ol className="text-sm text-muted-foreground mt-2 space-y-1 list-decimal list-inside">
              <li>Log in to Twitch with the bot's account</li>
              <li>Visit twitchapps.com/tmi and authorize</li>
              <li>Copy the oauth token and paste it above</li>
            </ol>
          </div>
        </div>
      </Card>
    </div>
  );
}
