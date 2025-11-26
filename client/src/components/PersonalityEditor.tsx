import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sparkles, MessageCircle, User, Brain, X, Plus } from "lucide-react";

export interface BotPersonality {
  id: string;
  name: string;
  description: string;
  backstory: string;
  personalityProfile: string;
  responseStyle: string;
  emotionalRange: string;
  writingStyle: string;
  vocabularyLevel: string;
  emoteUsage: string;
  triggers: string[];
  quirks: string[];
  catchphrases: string[];
  topics: string[];
  expertise: string[];
  avoidTopics: string[];
  exampleDialogues: string[];
}

interface PersonalityEditorProps {
  personality: BotPersonality;
  onChange: (personality: BotPersonality) => void;
  onSave: () => void;
}

export function PersonalityEditor({
  personality,
  onChange,
  onSave,
}: PersonalityEditorProps) {
  const [newItem, setNewItem] = useState<Record<string, string>>({});

  const addItem = (field: keyof BotPersonality) => {
    const value = newItem[field]?.trim();
    if (value && Array.isArray(personality[field])) {
      onChange({
        ...personality,
        [field]: [...(personality[field] as string[]), value],
      });
      setNewItem({ ...newItem, [field]: "" });
    }
  };

  const removeItem = (field: keyof BotPersonality, index: number) => {
    if (Array.isArray(personality[field])) {
      onChange({
        ...personality,
        [field]: (personality[field] as string[]).filter((_, i) => i !== index),
      });
    }
  };

  const ArrayField = ({
    field,
    label,
    placeholder,
  }: {
    field: keyof BotPersonality;
    label: string;
    placeholder: string;
  }) => (
    <div>
      <Label className="text-sm">{label}</Label>
      <div className="flex gap-2 mt-1">
        <Input
          value={newItem[field] || ""}
          onChange={(e) => setNewItem({ ...newItem, [field]: e.target.value })}
          placeholder={placeholder}
          onKeyDown={(e) => e.key === "Enter" && addItem(field)}
          data-testid={`input-${field}`}
        />
        <Button
          size="icon"
          variant="secondary"
          onClick={() => addItem(field)}
          data-testid={`button-add-${field}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      <div className="flex flex-wrap gap-1 mt-2">
        {Array.isArray(personality[field]) &&
          (personality[field] as string[]).map((item, i) => (
            <Badge
              key={i}
              variant="secondary"
              className="gap-1 cursor-pointer"
              onClick={() => removeItem(field, i)}
              data-testid={`badge-${field}-${i}`}
            >
              {item}
              <X className="h-3 w-3" />
            </Badge>
          ))}
      </div>
    </div>
  );

  return (
    <Card className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 p-3 border-b border-card-border">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">
            Personality: {personality.name}
          </span>
        </div>
        <Button size="sm" onClick={onSave} data-testid="button-save-personality">
          Save Changes
        </Button>
      </div>

      <Tabs defaultValue="identity" className="flex-1 flex flex-col">
        <TabsList className="mx-3 mt-2 grid grid-cols-4">
          <TabsTrigger value="identity" className="gap-1 text-xs" data-testid="tab-identity">
            <User className="h-3 w-3" />
            Identity
          </TabsTrigger>
          <TabsTrigger value="personality" className="gap-1 text-xs" data-testid="tab-personality">
            <Brain className="h-3 w-3" />
            Persona
          </TabsTrigger>
          <TabsTrigger value="style" className="gap-1 text-xs" data-testid="tab-style">
            <MessageCircle className="h-3 w-3" />
            Style
          </TabsTrigger>
          <TabsTrigger value="knowledge" className="gap-1 text-xs" data-testid="tab-knowledge">
            <Sparkles className="h-3 w-3" />
            Knowledge
          </TabsTrigger>
        </TabsList>

        <ScrollArea className="flex-1 p-3">
          <TabsContent value="identity" className="mt-0 space-y-4">
            <div>
              <Label className="text-sm">Bot Name</Label>
              <Input
                value={personality.name}
                onChange={(e) => onChange({ ...personality, name: e.target.value })}
                className="mt-1"
                data-testid="input-bot-name"
              />
            </div>

            <div>
              <Label className="text-sm">Core Description</Label>
              <p className="text-xs text-muted-foreground mb-1">
                Who is this bot? What's their deal?
              </p>
              <Textarea
                value={personality.description}
                onChange={(e) => onChange({ ...personality, description: e.target.value })}
                className="mt-1 resize-none"
                rows={3}
                placeholder="Luna is a mystical night owl who loves astronomy and late-night gaming..."
                data-testid="textarea-description"
              />
            </div>

            <div>
              <Label className="text-sm">Backstory</Label>
              <p className="text-xs text-muted-foreground mb-1">
                Their history, how they became who they are
              </p>
              <Textarea
                value={personality.backstory}
                onChange={(e) => onChange({ ...personality, backstory: e.target.value })}
                className="mt-1 resize-none"
                rows={3}
                placeholder="Started watching streams during college, became obsessed with the community..."
                data-testid="textarea-backstory"
              />
            </div>
          </TabsContent>

          <TabsContent value="personality" className="mt-0 space-y-4">
            <div>
              <Label className="text-sm">Personality Profile</Label>
              <p className="text-xs text-muted-foreground mb-1">
                Their core personality traits, how they think and feel
              </p>
              <Textarea
                value={personality.personalityProfile}
                onChange={(e) => onChange({ ...personality, personalityProfile: e.target.value })}
                className="mt-1 resize-none"
                rows={4}
                placeholder="Optimistic and curious, gets excited easily about new things. Can be a bit scattered but means well. Loves to hype people up..."
                data-testid="textarea-personality-profile"
              />
            </div>

            <div>
              <Label className="text-sm">Emotional Range</Label>
              <p className="text-xs text-muted-foreground mb-1">
                How they express emotions, what gets them excited/upset
              </p>
              <Textarea
                value={personality.emotionalRange}
                onChange={(e) => onChange({ ...personality, emotionalRange: e.target.value })}
                className="mt-1 resize-none"
                rows={3}
                placeholder="Gets hyped during clutch plays, sympathetic when chat is sad, playfully sarcastic with friends..."
                data-testid="textarea-emotional-range"
              />
            </div>

            <ArrayField
              field="quirks"
              label="Quirks & Habits"
              placeholder="Always types '...' when thinking"
            />

            <ArrayField
              field="triggers"
              label="Triggers (topics that get them excited)"
              placeholder="speedruns, pixel art, retro games"
            />
          </TabsContent>

          <TabsContent value="style" className="mt-0 space-y-4">
            <div>
              <Label className="text-sm">Response Style</Label>
              <p className="text-xs text-muted-foreground mb-1">
                How they typically respond in chat
              </p>
              <Textarea
                value={personality.responseStyle}
                onChange={(e) => onChange({ ...personality, responseStyle: e.target.value })}
                className="mt-1 resize-none"
                rows={3}
                placeholder="Short punchy messages, sometimes just a single word reaction. Asks follow-up questions..."
                data-testid="textarea-response-style"
              />
            </div>

            <div>
              <Label className="text-sm">Writing Style</Label>
              <p className="text-xs text-muted-foreground mb-1">
                Grammar, spelling, punctuation habits
              </p>
              <Textarea
                value={personality.writingStyle}
                onChange={(e) => onChange({ ...personality, writingStyle: e.target.value })}
                className="mt-1 resize-none"
                rows={2}
                placeholder="casual lowercase, uses abbreviations like 'lol' and 'ngl', occasional typos"
                data-testid="textarea-writing-style"
              />
            </div>

            <div>
              <Label className="text-sm">Vocabulary Level</Label>
              <Input
                value={personality.vocabularyLevel}
                onChange={(e) => onChange({ ...personality, vocabularyLevel: e.target.value })}
                className="mt-1"
                placeholder="everyday casual gamer speak"
                data-testid="input-vocabulary"
              />
            </div>

            <div>
              <Label className="text-sm">Emote Usage</Label>
              <Input
                value={personality.emoteUsage}
                onChange={(e) => onChange({ ...personality, emoteUsage: e.target.value })}
                className="mt-1"
                placeholder="uses Twitch emotes naturally: LUL, KEKW, PogChamp, Sadge"
                data-testid="input-emote-usage"
              />
            </div>

            <ArrayField
              field="catchphrases"
              label="Catchphrases"
              placeholder="to the moon and beyond~"
            />

            <div>
              <Label className="text-sm">Example Dialogues</Label>
              <p className="text-xs text-muted-foreground mb-1">
                One example per line showing how they respond
              </p>
              <Textarea
                value={personality.exampleDialogues.join("\n")}
                onChange={(e) =>
                  onChange({
                    ...personality,
                    exampleDialogues: e.target.value.split("\n").filter((d) => d.trim()),
                  })
                }
                className="mt-1 font-mono text-xs resize-none"
                rows={5}
                placeholder="Viewer: nice play! Luna: that was absolutely stellar! to the moon and beyond~"
                data-testid="textarea-dialogues"
              />
            </div>
          </TabsContent>

          <TabsContent value="knowledge" className="mt-0 space-y-4">
            <ArrayField
              field="topics"
              label="Knowledge Areas"
              placeholder="astronomy, space games, chill streams"
            />

            <ArrayField
              field="expertise"
              label="Expert In"
              placeholder="indie games, pixel art, music production"
            />

            <ArrayField
              field="avoidTopics"
              label="Topics to Avoid"
              placeholder="politics, drama"
            />
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </Card>
  );
}
