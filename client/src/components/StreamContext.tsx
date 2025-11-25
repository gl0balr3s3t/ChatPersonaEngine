import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tv, Users, Clock, RefreshCw, Gamepad2 } from "lucide-react";

export interface StreamInfo {
  title: string;
  category: string;
  viewerCount: number;
  uptime: string;
  isLive: boolean;
  streamerName: string;
}

interface StreamContextProps {
  stream: StreamInfo;
  onRefresh?: () => void;
}

export function StreamContext({ stream, onRefresh }: StreamContextProps) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`h-10 w-10 rounded-md flex items-center justify-center ${
              stream.isLive ? "bg-destructive/10" : "bg-muted"
            }`}
          >
            <Tv
              className={`h-5 w-5 ${stream.isLive ? "text-destructive" : "text-muted-foreground"}`}
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium">{stream.streamerName}</span>
              {stream.isLive && (
                <Badge variant="destructive" className="text-xs">
                  LIVE
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground truncate max-w-[300px]">
              {stream.title}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onRefresh}
          data-testid="button-refresh-stream"
        >
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex items-center gap-4 mt-3 text-sm">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Gamepad2 className="h-4 w-4" />
          <span>{stream.category}</span>
        </div>
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Users className="h-4 w-4" />
          <span>{stream.viewerCount.toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <Clock className="h-4 w-4" />
          <span>{stream.uptime}</span>
        </div>
      </div>
    </Card>
  );
}
