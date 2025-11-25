import { useState } from "react";
import { AccountCredentials, type TwitchAccount } from "@/components/AccountCredentials";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Key, ExternalLink, Check, AlertCircle } from "lucide-react";

// todo: remove mock functionality
const initialAccounts: TwitchAccount[] = [
  { id: "1", botName: "Pedro", username: "soy_llm_bot", oauthToken: "oauth:xxx", isConnected: true },
  { id: "2", botName: "Maria", username: "bot_maria", oauthToken: "oauth:xxx", isConnected: true },
  { id: "3", botName: "Dave", username: "dev_dave", oauthToken: "oauth:xxx", isConnected: false },
  { id: "4", botName: "Luna", username: "luna_bot", oauthToken: "oauth:xxx", isConnected: true },
  { id: "5", botName: "Max", username: "max_hype", oauthToken: "", isConnected: false },
];

export default function Credentials() {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [openaiKey, setOpenaiKey] = useState("sk-...");
  const [targetChannel, setTargetChannel] = useState("soypete");

  const updateAccount = (id: string, updated: TwitchAccount) => {
    setAccounts((accs) => accs.map((a) => (a.id === id ? updated : a)));
  };

  const connectedCount = accounts.filter((a) => a.isConnected).length;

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
            Configured
          </Badge>
        </div>
        <div className="space-y-3">
          <div>
            <Label className="text-sm">API Key</Label>
            <Input
              type="password"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder="sk-..."
              className="mt-1"
              data-testid="input-openai-key"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Get your API key from{" "}
            <a
              href="https://platform.openai.com/api-keys"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline inline-flex items-center gap-1"
            >
              OpenAI Dashboard <ExternalLink className="h-3 w-3" />
            </a>
          </p>
          <Button data-testid="button-save-openai">Save API Key</Button>
        </div>
      </Card>

      <Card className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="font-medium">Target Channel</span>
        </div>
        <div className="space-y-3">
          <div>
            <Label className="text-sm">Channel Name</Label>
            <Input
              value={targetChannel}
              onChange={(e) => setTargetChannel(e.target.value)}
              placeholder="your_channel"
              className="mt-1"
              data-testid="input-channel"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            The Twitch channel all bots will join and interact in
          </p>
          <Button data-testid="button-save-channel">Save Channel</Button>
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium">Twitch Bot Accounts</h2>
        <Badge variant={connectedCount === 5 ? "default" : "secondary"}>
          {connectedCount}/5 Connected
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {accounts.map((account) => (
          <AccountCredentials
            key={account.id}
            account={account}
            onChange={(updated) => updateAccount(account.id, updated)}
            onTest={() => console.log("Testing:", account.id)}
            onSave={() => console.log("Saving:", account.id)}
          />
        ))}
      </div>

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
