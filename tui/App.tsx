import { MarkdownText } from "@assistant-ui/react-ink-markdown";
import { Box, Text } from "ink";
import Spinner from "ink-spinner";
import TextInput from "ink-text-input";
import { themes } from "markdansi";
import { useEffect, useState } from "react";
import { formatRunEvent, parseRunEvents } from "./events.js";

type Status = "idle" | "running" | "done" | "error";

const WORDMARK = [
  " _____                       ______                         __",
  "/\\  __`\\                    /\\  _  \\                       /\\ \\__",
  "\\ \\ \\/\\ \\  _____     ____   \\ \\ \\L\\ \\     __      __    ___\\ \\ ,_\\",
  " \\ \\ \\ \\ \\/\\ '__`\\  /',__\\   \\ \\  __ \\  /'_ `\\  /'__`\\/' _ `\\ \\ \\/",
  "  \\ \\ \\_\\ \\ \\ \\L\\ \\/\\__, `\\   \\ \\ \\/\\ \\/\\ \\L\\ \\/\\  __//\\ \\/\\ \\ \\ \\_",
  "   \\ \\_____\\ \\ ,__/\\/\\____/    \\ \\_\\ \\_\\ \\____ \\ \\____\\ \\_\\ \\_\\ \\__\\",
  "    \\/_____/\\ \\ \\/  \\/___/      \\/_/\\/_/\\/___L\\ \\/____/\\/_/\\/_/\\/__/",
  "             \\ \\_\\                        /\\____/",
  "              \\/_/                        \\_/__/",
].join("\n");

interface AppProps {
  agentUrl: string;
}

interface Message {
  role: "you" | "agent";
  text: string;
  pending?: boolean;
}

async function runAgent(
  agentUrl: string,
  prompt: string,
  onProgress: (event: string) => void,
  onTextDelta: (delta: string) => void,
): Promise<void> {
  const response = await fetch(`${agentUrl}/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    throw new Error(
      `Agent returned ${response.status}: ${await response.text()}`,
    );
  }

  if (!response.body) {
    throw new Error("Agent response did not include a readable body.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let receivedText = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.trim()) continue;
      const event = parseRunEvents(`${line}\n`)[0];
      if (!event || event.type === "start") continue;

      if (event.type === "done") {
        if (!receivedText && event.summary) {
          onTextDelta(event.summary);
          receivedText = true;
        }
      } else if (event.type === "error") {
        throw new Error(event.error ?? "Agent run failed.");
      } else if (event.type === "text_delta") {
        const delta = event.delta ?? "";
        if (delta) {
          onTextDelta(delta);
          receivedText = true;
        }
      } else {
        onProgress(formatRunEvent(event));
      }
    }
  }
}

export function App({ agentUrl }: AppProps) {
  const [prompt, setPrompt] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [history, setHistory] = useState<Message[]>([]);
  const [progress, setProgress] = useState<string[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const messageWidth = Math.max(40, (process.stdout.columns ?? 100) - 8);

  useEffect(() => {
    if (status !== "running") return;

    const startedAt = Date.now();
    setElapsedSeconds(0);

    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [status]);

  async function submit(value: string) {
    const nextPrompt =
      value.trim() ||
      "Inspect my Render services and summarize anything worth attention.";

    setPrompt("");
    setStatus("running");
    setProgress([]);
    setHistory((prev) => [...prev, { role: "you", text: nextPrompt }]);

    try {
      await runAgent(
        agentUrl,
        nextPrompt,
        (event) => {
          setProgress((prev) => [...prev, event]);
        },
        (delta) => {
          setHistory((prev) => {
            const last = prev.at(-1);
            if (last?.role === "agent" && last.pending) {
              return [
                ...prev.slice(0, -1),
                { ...last, text: `${last.text}${delta}` },
              ];
            }
            return [...prev, { role: "agent", text: delta, pending: true }];
          });
        },
      );
      setProgress([]);
      setHistory((prev) => {
        const last = prev.at(-1);
        if (last?.role === "agent" && last.pending) {
          return [...prev.slice(0, -1), { ...last, pending: false }];
        }
        return [...prev, { role: "agent", text: "(no response)" }];
      });
      setStatus("done");
    } catch (error) {
      setHistory((prev) => [
        ...prev,
        {
          role: "agent",
          text:
            error instanceof Error
              ? error.message
              : "Agent run failed unexpectedly.",
        },
      ]);
      setProgress([]);
      setStatus("error");
    }
  }

  return (
    <Box flexDirection="column" gap={1}>
      <Box borderStyle="round" paddingX={1} flexDirection="column">
        <Box flexDirection="row" alignItems="flex-end" gap={2}>
          <Text color="magenta">{WORDMARK}</Text>
        </Box>
        <Text color="cyan">Endpoint: {agentUrl}</Text>
        <Text color={status === "error" ? "red" : "cyan"}>
          Status: {status}
        </Text>
      </Box>

      {history.length > 0 ? (
        <Box flexDirection="column" gap={1}>
          {history.map((message, index) => (
            <Box key={`${message.role}-${index}`} flexDirection="row" gap={1}>
              <Text color={message.role === "you" ? "cyan" : "magenta"}>
                {message.role === "you" ? "> " : "● "}
              </Text>
              <Box flexDirection="column" width={messageWidth}>
                {message.role === "you" ? (
                  <Text color="white" wrap="wrap">
                    {message.text}
                  </Text>
                ) : (
                  <MarkdownText
                    text={message.text.trimStart()}
                    width={messageWidth}
                    codeBox={false}
                    theme={themes.contrast}
                  />
                )}
              </Box>
            </Box>
          ))}
        </Box>
      ) : null}

      {status === "running" && progress.length > 0 ? (
        <Box flexDirection="column">
          {progress.slice(-5).map((event, index) => (
            <Text key={`${event}-${index}`} color="white" dimColor>
              {event}
            </Text>
          ))}
        </Box>
      ) : null}

      {status === "running" ? (
        <Text color="cyan">
          <Spinner type="dots" /> Thinking... {elapsedSeconds}s
        </Text>
      ) : (
        <Box gap={1}>
          <Text color="cyan">{">"}</Text>
          <TextInput
            value={prompt}
            onChange={setPrompt}
            onSubmit={submit}
            placeholder="Ask about your Render services..."
          />
        </Box>
      )}
    </Box>
  );
}
