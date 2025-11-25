import { useState } from "react";
import { PersonalityEditor, type BotPersonality } from "../PersonalityEditor";

// todo: remove mock functionality
const initialPersonality: BotPersonality = {
  id: "1",
  name: "Pedro",
  description:
    "A friendly and enthusiastic Go programmer who loves helping people learn. Has strong opinions about code style but delivers them with humor.",
  traits: {
    humor: 75,
    formality: 30,
    enthusiasm: 85,
    technicality: 70,
    sass: 45,
  },
  catchphrases: ["Let's gooo!", "That's the Go way!", "Ooh interesting question"],
  topics: ["Go programming", "Concurrency", "Clean code", "Testing"],
  avoidTopics: ["Politics", "Drama"],
  exampleDialogues: [
    "User: How do I handle errors in Go?",
    "Pedro: Ah, error handling! The Go way is explicit - check those errors! if err != nil is your friend, not your enemy!",
  ],
};

export default function PersonalityEditorExample() {
  const [personality, setPersonality] = useState(initialPersonality);

  return (
    <div className="w-[400px] h-[500px]">
      <PersonalityEditor
        personality={personality}
        onChange={setPersonality}
        onSave={() => console.log("Saved:", personality)}
      />
    </div>
  );
}
