import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sparkles, MessageCircle, Sliders, X, Plus } from "lucide-react";

export interface PersonalityTraits {
  humor: number;
  formality: number;
  enthusiasm: number;
  technicality: number;
  sass: number;
}

export interface BotPersonality {
  id: string;
  name: string;
  description: string;
  traits: PersonalityTraits;
  catchphrases: string[];
  topics: string[];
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
  const [newPhrase, setNewPhrase] = useState("");
  const [newTopic, setNewTopic] = useState("");

  const updateTrait = (trait: keyof PersonalityTraits, value: number[]) => {
    onChange({
      ...personality,
      traits: { ...personality.traits, [trait]: value[0] },
    });
  };

  const addCatchphrase = () => {
    if (newPhrase.trim()) {
      onChange({
        ...personality,
        catchphrases: [...personality.catchphrases, newPhrase.trim()],
      });
      setNewPhrase("");
    }
  };

  const removeCatchphrase = (index: number) => {
    onChange({
      ...personality,
      catchphrases: personality.catchphrases.filter((_, i) => i !== index),
    });
  };

  const addTopic = () => {
    if (newTopic.trim()) {
      onChange({
        ...personality,
        topics: [...personality.topics, newTopic.trim()],
      });
      setNewTopic("");
    }
  };

  const removeTopic = (index: number) => {
    onChange({
      ...personality,
      topics: personality.topics.filter((_, i) => i !== index),
    });
  };

  const TraitSlider = ({
    label,
    trait,
    leftLabel,
    rightLabel,
  }: {
    label: string;
    trait: keyof PersonalityTraits;
    leftLabel: string;
    rightLabel: string;
  }) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-sm">{label}</Label>
        <span className="text-xs text-muted-foreground font-mono">
          {personality.traits[trait]}%
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground w-16">{leftLabel}</span>
        <Slider
          value={[personality.traits[trait]]}
          onValueChange={(v) => updateTrait(trait, v)}
          max={100}
          step={1}
          className="flex-1"
          data-testid={`slider-${trait}`}
        />
        <span className="text-xs text-muted-foreground w-16 text-right">
          {rightLabel}
        </span>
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

      <Tabs defaultValue="traits" className="flex-1 flex flex-col">
        <TabsList className="mx-3 mt-2">
          <TabsTrigger value="traits" className="gap-1" data-testid="tab-traits">
            <Sliders className="h-3 w-3" />
            Traits
          </TabsTrigger>
          <TabsTrigger value="voice" className="gap-1" data-testid="tab-voice">
            <MessageCircle className="h-3 w-3" />
            Voice
          </TabsTrigger>
        </TabsList>

        <ScrollArea className="flex-1 p-3">
          <TabsContent value="traits" className="mt-0 space-y-4">
            <div>
              <Label className="text-sm">Bot Name</Label>
              <Input
                value={personality.name}
                onChange={(e) =>
                  onChange({ ...personality, name: e.target.value })
                }
                className="mt-1"
                data-testid="input-bot-name"
              />
            </div>

            <div>
              <Label className="text-sm">Core Description</Label>
              <Textarea
                value={personality.description}
                onChange={(e) =>
                  onChange({ ...personality, description: e.target.value })
                }
                className="mt-1 resize-none"
                rows={3}
                data-testid="textarea-description"
              />
            </div>

            <div className="space-y-4 pt-2">
              <TraitSlider
                label="Humor"
                trait="humor"
                leftLabel="Serious"
                rightLabel="Playful"
              />
              <TraitSlider
                label="Formality"
                trait="formality"
                leftLabel="Casual"
                rightLabel="Formal"
              />
              <TraitSlider
                label="Enthusiasm"
                trait="enthusiasm"
                leftLabel="Chill"
                rightLabel="Hyped"
              />
              <TraitSlider
                label="Technicality"
                trait="technicality"
                leftLabel="Simple"
                rightLabel="Technical"
              />
              <TraitSlider
                label="Sass"
                trait="sass"
                leftLabel="Sweet"
                rightLabel="Sassy"
              />
            </div>
          </TabsContent>

          <TabsContent value="voice" className="mt-0 space-y-4">
            <div>
              <Label className="text-sm">Catchphrases</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  value={newPhrase}
                  onChange={(e) => setNewPhrase(e.target.value)}
                  placeholder="Add a catchphrase..."
                  onKeyDown={(e) => e.key === "Enter" && addCatchphrase()}
                  data-testid="input-catchphrase"
                />
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={addCatchphrase}
                  data-testid="button-add-catchphrase"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {personality.catchphrases.map((phrase, i) => (
                  <Badge
                    key={i}
                    variant="secondary"
                    className="gap-1 cursor-pointer"
                    onClick={() => removeCatchphrase(i)}
                  >
                    {phrase}
                    <X className="h-3 w-3" />
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-sm">Interest Topics</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="Add a topic..."
                  onKeyDown={(e) => e.key === "Enter" && addTopic()}
                  data-testid="input-topic"
                />
                <Button
                  size="icon"
                  variant="secondary"
                  onClick={addTopic}
                  data-testid="button-add-topic"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-1 mt-2">
                {personality.topics.map((topic, i) => (
                  <Badge
                    key={i}
                    variant="secondary"
                    className="gap-1 cursor-pointer"
                    onClick={() => removeTopic(i)}
                  >
                    {topic}
                    <X className="h-3 w-3" />
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-sm">Example Dialogues</Label>
              <Textarea
                value={personality.exampleDialogues.join("\n")}
                onChange={(e) =>
                  onChange({
                    ...personality,
                    exampleDialogues: e.target.value
                      .split("\n")
                      .filter((d) => d.trim()),
                  })
                }
                className="mt-1 font-mono text-xs resize-none"
                rows={5}
                placeholder="One example per line..."
                data-testid="textarea-dialogues"
              />
            </div>
          </TabsContent>
        </ScrollArea>
      </Tabs>
    </Card>
  );
}
