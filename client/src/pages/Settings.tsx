import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Save, RotateCcw, Trash2 } from "lucide-react";

export default function Settings() {
  const [settings, setSettings] = useState({
    autoRespond: true,
    respondToMentions: true,
    respondToQuestions: true,
    interBotChat: true,
    minResponseDelay: 2,
    maxResponseDelay: 15,
    messageSpacing: 30,
    maxMessagesPerMinute: 5,
    memoryRetention: "long",
    shortTermMinutes: 30,
    midTermHours: 24,
    logMessages: true,
    debugMode: false,
  });

  const updateSetting = <K extends keyof typeof settings>(
    key: K,
    value: (typeof settings)[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="flex flex-col gap-6 p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure bot behavior and system preferences
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" className="gap-2" data-testid="button-reset">
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
          <Button className="gap-2" data-testid="button-save-settings">
            <Save className="h-4 w-4" />
            Save
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <h2 className="font-medium mb-4">Response Triggers</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Auto-respond to chat</Label>
              <p className="text-xs text-muted-foreground">
                Bots automatically respond based on context
              </p>
            </div>
            <Switch
              checked={settings.autoRespond}
              onCheckedChange={(v) => updateSetting("autoRespond", v)}
              data-testid="switch-auto-respond"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label>Respond to @mentions</Label>
              <p className="text-xs text-muted-foreground">
                Bots reply when directly mentioned
              </p>
            </div>
            <Switch
              checked={settings.respondToMentions}
              onCheckedChange={(v) => updateSetting("respondToMentions", v)}
              data-testid="switch-mentions"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label>Respond to questions</Label>
              <p className="text-xs text-muted-foreground">
                Bots answer questions in chat
              </p>
            </div>
            <Switch
              checked={settings.respondToQuestions}
              onCheckedChange={(v) => updateSetting("respondToQuestions", v)}
              data-testid="switch-questions"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label>Inter-bot conversations</Label>
              <p className="text-xs text-muted-foreground">
                Bots can respond to each other
              </p>
            </div>
            <Switch
              checked={settings.interBotChat}
              onCheckedChange={(v) => updateSetting("interBotChat", v)}
              data-testid="switch-inter-bot"
            />
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="font-medium mb-4">Message Timing</h2>
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Response delay range (seconds)</Label>
              <span className="text-xs text-muted-foreground font-mono">
                {settings.minResponseDelay}s - {settings.maxResponseDelay}s
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Input
                type="number"
                value={settings.minResponseDelay}
                onChange={(e) => updateSetting("minResponseDelay", Number(e.target.value))}
                className="w-20"
                min={0}
                max={settings.maxResponseDelay}
                data-testid="input-min-delay"
              />
              <Slider
                value={[settings.minResponseDelay, settings.maxResponseDelay]}
                onValueChange={([min, max]) => {
                  updateSetting("minResponseDelay", min);
                  updateSetting("maxResponseDelay", max);
                }}
                min={0}
                max={60}
                step={1}
                className="flex-1"
              />
              <Input
                type="number"
                value={settings.maxResponseDelay}
                onChange={(e) => updateSetting("maxResponseDelay", Number(e.target.value))}
                className="w-20"
                min={settings.minResponseDelay}
                max={60}
                data-testid="input-max-delay"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Minimum message spacing (seconds)</Label>
              <span className="text-xs text-muted-foreground font-mono">
                {settings.messageSpacing}s
              </span>
            </div>
            <Slider
              value={[settings.messageSpacing]}
              onValueChange={([v]) => updateSetting("messageSpacing", v)}
              min={5}
              max={120}
              step={5}
              data-testid="slider-spacing"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Prevents bots from messaging too close together
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Max messages per minute (per bot)</Label>
              <span className="text-xs text-muted-foreground font-mono">
                {settings.maxMessagesPerMinute}
              </span>
            </div>
            <Slider
              value={[settings.maxMessagesPerMinute]}
              onValueChange={([v]) => updateSetting("maxMessagesPerMinute", v)}
              min={1}
              max={20}
              step={1}
              data-testid="slider-rate-limit"
            />
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="font-medium mb-4">Memory Settings</h2>
        <div className="space-y-4">
          <div>
            <Label>Memory retention level</Label>
            <Select
              value={settings.memoryRetention}
              onValueChange={(v) => updateSetting("memoryRetention", v)}
            >
              <SelectTrigger className="mt-1" data-testid="select-retention">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="short">Short-term only (session)</SelectItem>
                <SelectItem value="mid">Mid-term (24 hours)</SelectItem>
                <SelectItem value="long">Long-term (years)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Short-term window (minutes)</Label>
              <Input
                type="number"
                value={settings.shortTermMinutes}
                onChange={(e) => updateSetting("shortTermMinutes", Number(e.target.value))}
                className="mt-1"
                data-testid="input-short-term"
              />
            </div>
            <div>
              <Label>Mid-term window (hours)</Label>
              <Input
                type="number"
                value={settings.midTermHours}
                onChange={(e) => updateSetting("midTermHours", Number(e.target.value))}
                className="mt-1"
                data-testid="input-mid-term"
              />
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-4">
        <h2 className="font-medium mb-4">Developer Options</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label>Log all messages</Label>
              <p className="text-xs text-muted-foreground">
                Store all chat messages in database
              </p>
            </div>
            <Switch
              checked={settings.logMessages}
              onCheckedChange={(v) => updateSetting("logMessages", v)}
              data-testid="switch-log"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label>Debug mode</Label>
              <p className="text-xs text-muted-foreground">
                Show detailed logs in console
              </p>
            </div>
            <Switch
              checked={settings.debugMode}
              onCheckedChange={(v) => updateSetting("debugMode", v)}
              data-testid="switch-debug"
            />
          </div>
        </div>
      </Card>

      <Card className="p-4 border-destructive/50">
        <h2 className="font-medium mb-4 text-destructive">Danger Zone</h2>
        <div className="space-y-3">
          <Button variant="destructive" className="gap-2" data-testid="button-clear-memory">
            <Trash2 className="h-4 w-4" />
            Clear All Memory
          </Button>
          <p className="text-xs text-muted-foreground">
            This will permanently delete all stored memories for all bots. This action cannot be undone.
          </p>
        </div>
      </Card>
    </div>
  );
}
