export interface RunEvent {
  type: string;
  summary?: string;
  [key: string]: unknown;
}

export function parseRunEvents(text: string): RunEvent[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as RunEvent);
}

export function formatRunEvent(event: RunEvent): string {
  if (event.type === "start") return "Run started";
  if (event.type === "done") return event.summary ?? "No summary returned.";
  if (event.type === "tool_call") return `[tool] ${String(event.name ?? "unknown")}`;

  return `[${event.type}]`;
}
