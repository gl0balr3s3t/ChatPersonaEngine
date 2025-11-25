import { useEffect } from "react";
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
import { Save, RotateCcw, Trash2, Loader2 } from "lucide-react";
import { useSettings, useUpdateSettings } from "@/hooks/use-bots";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { useForm } from "react-hook-form";

interface SettingsForm {
  autoRespond: boolean;
  respondToMentions: boolean;
  respondToQuestions: boolean;
  interBotChat: boolean;
  minResponseDelay: number;
  maxResponseDelay: number;
  messageSpacing: number;
  maxMessagesPerMinute: number;
  memoryRetention: string;
  shortTermMinutes: number;
  midTermHours: number;
  logMessages: boolean;
  debugMode: boolean;
}

export default function Settings() {
  const { toast } = useToast();
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();

  const form = useForm<SettingsForm>({
    defaultValues: {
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
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        autoRespond: settings.autoRespond,
        respondToMentions: settings.respondToMentions,
        respondToQuestions: settings.respondToQuestions,
        interBotChat: settings.interBotChat,
        minResponseDelay: settings.minResponseDelay,
        maxResponseDelay: settings.maxResponseDelay,
        messageSpacing: settings.messageSpacing,
        maxMessagesPerMinute: settings.maxMessagesPerMinute,
        memoryRetention: settings.memoryRetention,
        shortTermMinutes: settings.shortTermMinutes,
        midTermHours: settings.midTermHours,
        logMessages: settings.logMessages,
        debugMode: settings.debugMode,
      });
    }
  }, [settings, form]);

  const values = form.watch();

  const handleSave = async () => {
    try {
      await updateSettings.mutateAsync(values);
      toast({ title: "Settings saved", description: "Your changes have been applied" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to save settings", variant: "destructive" });
    }
  };

  const handleReset = () => {
    if (settings) {
      form.reset({
        autoRespond: settings.autoRespond,
        respondToMentions: settings.respondToMentions,
        respondToQuestions: settings.respondToQuestions,
        interBotChat: settings.interBotChat,
        minResponseDelay: settings.minResponseDelay,
        maxResponseDelay: settings.maxResponseDelay,
        messageSpacing: settings.messageSpacing,
        maxMessagesPerMinute: settings.maxMessagesPerMinute,
        memoryRetention: settings.memoryRetention,
        shortTermMinutes: settings.shortTermMinutes,
        midTermHours: settings.midTermHours,
        logMessages: settings.logMessages,
        debugMode: settings.debugMode,
      });
      toast({ title: "Settings reset", description: "Changes have been reverted" });
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 p-6 max-w-3xl mx-auto">
        <div className="flex items-center justify-between">
          <div>
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-4 w-64 mt-2" />
          </div>
          <Skeleton className="h-9 w-32" />
        </div>
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 p-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure bot behavior and system preferences
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" className="gap-2" onClick={handleReset} data-testid="button-reset">
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
          <Button 
            className="gap-2" 
            onClick={handleSave}
            disabled={updateSettings.isPending}
            data-testid="button-save-settings"
          >
            {updateSettings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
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
              checked={values.autoRespond}
              onCheckedChange={(v) => form.setValue("autoRespond", v)}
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
              checked={values.respondToMentions}
              onCheckedChange={(v) => form.setValue("respondToMentions", v)}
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
              checked={values.respondToQuestions}
              onCheckedChange={(v) => form.setValue("respondToQuestions", v)}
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
              checked={values.interBotChat}
              onCheckedChange={(v) => form.setValue("interBotChat", v)}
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
                {values.minResponseDelay}s - {values.maxResponseDelay}s
              </span>
            </div>
            <div className="flex items-center gap-4">
              <Input
                type="number"
                value={values.minResponseDelay}
                onChange={(e) => form.setValue("minResponseDelay", Number(e.target.value))}
                className="w-20"
                min={0}
                max={values.maxResponseDelay}
                data-testid="input-min-delay"
              />
              <Slider
                value={[values.minResponseDelay, values.maxResponseDelay]}
                onValueChange={([min, max]) => {
                  form.setValue("minResponseDelay", min);
                  form.setValue("maxResponseDelay", max);
                }}
                min={0}
                max={60}
                step={1}
                className="flex-1"
              />
              <Input
                type="number"
                value={values.maxResponseDelay}
                onChange={(e) => form.setValue("maxResponseDelay", Number(e.target.value))}
                className="w-20"
                min={values.minResponseDelay}
                max={60}
                data-testid="input-max-delay"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <Label>Minimum message spacing (seconds)</Label>
              <span className="text-xs text-muted-foreground font-mono">
                {values.messageSpacing}s
              </span>
            </div>
            <Slider
              value={[values.messageSpacing]}
              onValueChange={([v]) => form.setValue("messageSpacing", v)}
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
                {values.maxMessagesPerMinute}
              </span>
            </div>
            <Slider
              value={[values.maxMessagesPerMinute]}
              onValueChange={([v]) => form.setValue("maxMessagesPerMinute", v)}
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
              value={values.memoryRetention}
              onValueChange={(v) => form.setValue("memoryRetention", v)}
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
                value={values.shortTermMinutes}
                onChange={(e) => form.setValue("shortTermMinutes", Number(e.target.value))}
                className="mt-1"
                data-testid="input-short-term"
              />
            </div>
            <div>
              <Label>Mid-term window (hours)</Label>
              <Input
                type="number"
                value={values.midTermHours}
                onChange={(e) => form.setValue("midTermHours", Number(e.target.value))}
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
              checked={values.logMessages}
              onCheckedChange={(v) => form.setValue("logMessages", v)}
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
              checked={values.debugMode}
              onCheckedChange={(v) => form.setValue("debugMode", v)}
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
