import { StreamContext, type StreamInfo } from "../StreamContext";

// todo: remove mock functionality
const mockStream: StreamInfo = {
  title: "Building a Multi-Bot Chat System in Go! | !project !discord",
  category: "Software and Game Development",
  viewerCount: 127,
  uptime: "2h 34m",
  isLive: true,
  streamerName: "Soypete",
};

export default function StreamContextExample() {
  return (
    <div className="w-[500px]">
      <StreamContext
        stream={mockStream}
        onRefresh={() => console.log("Refresh stream")}
      />
    </div>
  );
}
