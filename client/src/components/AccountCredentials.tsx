import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, EyeOff, Key, Check, X } from "lucide-react";

export interface TwitchAccount {
  id: string;
  botName: string;
  username: string;
  oauthToken: string;
  isConnected: boolean;
}

interface AccountCredentialsProps {
  account: TwitchAccount;
  onChange: (account: TwitchAccount) => void;
  onTest: () => void;
  onSave: () => void;
}

export function AccountCredentials({
  account,
  onChange,
  onTest,
  onSave,
}: AccountCredentialsProps) {
  const [showToken, setShowToken] = useState(false);

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Key className="h-4 w-4 text-muted-foreground" />
          <span className="font-medium">{account.botName} Credentials</span>
        </div>
        <Badge
          variant={account.isConnected ? "default" : "secondary"}
          className="gap-1"
        >
          {account.isConnected ? (
            <>
              <Check className="h-3 w-3" />
              Connected
            </>
          ) : (
            <>
              <X className="h-3 w-3" />
              Disconnected
            </>
          )}
        </Badge>
      </div>

      <div className="space-y-3">
        <div>
          <Label className="text-sm">Twitch Username</Label>
          <Input
            value={account.username}
            onChange={(e) =>
              onChange({ ...account, username: e.target.value })
            }
            placeholder="bot_username"
            className="mt-1"
            data-testid={`input-username-${account.id}`}
          />
        </div>

        <div>
          <Label className="text-sm">OAuth Token</Label>
          <div className="flex gap-2 mt-1">
            <div className="relative flex-1">
              <Input
                type={showToken ? "text" : "password"}
                value={account.oauthToken}
                onChange={(e) =>
                  onChange({ ...account, oauthToken: e.target.value })
                }
                placeholder="oauth:xxxxxxxxxxxxx"
                className="pr-10"
                data-testid={`input-token-${account.id}`}
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full"
                onClick={() => setShowToken(!showToken)}
                data-testid={`button-toggle-token-${account.id}`}
              >
                {showToken ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Get your token from{" "}
            <a
              href="https://twitchapps.com/tmi/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              twitchapps.com/tmi
            </a>
          </p>
        </div>

        <div className="flex gap-2 pt-2">
          <Button
            variant="secondary"
            onClick={onTest}
            className="flex-1"
            data-testid={`button-test-${account.id}`}
          >
            Test Connection
          </Button>
          <Button
            onClick={onSave}
            className="flex-1"
            data-testid={`button-save-${account.id}`}
          >
            Save
          </Button>
        </div>
      </div>
    </Card>
  );
}
