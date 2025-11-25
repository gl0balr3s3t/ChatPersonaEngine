import { BotCard, type BotData } from "./BotCard";

interface BotGridProps {
  bots: BotData[];
  selectedBotId?: string;
  onEditBot?: (id: string) => void;
  onSelectBot?: (id: string) => void;
}

export function BotGrid({
  bots,
  selectedBotId,
  onEditBot,
  onSelectBot,
}: BotGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {bots.map((bot) => (
        <BotCard
          key={bot.id}
          bot={bot}
          isSelected={bot.id === selectedBotId}
          onEdit={onEditBot}
          onToggle={onSelectBot}
        />
      ))}
    </div>
  );
}
