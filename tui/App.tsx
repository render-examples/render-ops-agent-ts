import { Box, Text, useApp } from "ink";
import TextInput from "ink-text-input";
import { useState } from "react";
import { formatRunEvent, parseRunEvents } from "./events.js";

type Status = "idle" | "running" | "done" | "error";

const TITLE = String.raw`
 ____  _____ _   _ ____  _____ ____     ___  ____  ____     _    ____ _____ _   _ _____
|  _ \| ____| \ | |  _ \| ____|  _ \   / _ \|  _ \/ ___|   / \  / ___| ____| \ | |_   _|
| |_) |  _| |  \| | | | |  _| | |_) | | | | | |_) \___ \  / _ \| |  _|  _| |  \| | | |
|  _ <| |___| |\  | |_| | |___|  _ <  | |_| |  __/ ___) |/ ___ \ |_| | |___| |\  | | |
|_| \_\_____|_| \_|____/|_____|_| \_\  \___/|_|   |____//_/   \_\____|_____|_| \_| |_|
`.trim();

interface AppProps {
  agentUrl: string;
}

async function runAgent(agentUrl: string, prompt: string): Promise<string[]> {
  const response = await fetch(`${agentUrl}/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    throw new Error(`Agent returned ${response.status}: ${await response.text()}`);
  }

  return parseRunEvents(await response.text()).map(formatRunEvent);
}

export function App({ agentUrl }: AppProps) {
  const { exit } = useApp();
  const [prompt, setPrompt] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [events, setEvents] = useState<string[]>([]);

  async function submit(value: string) {
    const nextPrompt =
      value.trim() ||
      "Inspect my Render services and summarize anything worth attention.";

    setStatus("running");
    setEvents(["Run started"]);

    try {
      const nextEvents = await runAgent(agentUrl, nextPrompt);
      setEvents(nextEvents);
      setStatus("done");
    } catch (error) {
      setEvents([
        error instanceof Error ? error.message : "Agent run failed unexpectedly.",
      ]);
      setStatus("error");
    }
  }

  return (
    <Box flexDirection="column" gap={1}>
      <Box borderStyle="round" paddingX={1} flexDirection="column">
        <Text color="cyan">{TITLE}</Text>
        <Text color="gray">Endpoint: {agentUrl}</Text>
        <Text color={status === "error" ? "red" : "cyan"}>Status: {status}</Text>
      </Box>

      {status === "idle" ? (
        <Box>
          <Text color="green">Prompt: </Text>
          <TextInput value={prompt} onChange={setPrompt} onSubmit={submit} />
        </Box>
      ) : (
        <Box borderStyle="single" paddingX={1} flexDirection="column">
          {events.map((event, index) => (
            <Text key={`${event}-${index}`}>{event}</Text>
          ))}
        </Box>
      )}

      {status === "running" ? <Text color="yellow">Waiting for /run...</Text> : null}
      {status === "done" || status === "error" ? (
        <Text color="gray">Press Ctrl+C to exit.</Text>
      ) : null}
    </Box>
  );
}
