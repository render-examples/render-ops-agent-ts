export interface RunEvent {
  type: string;
  summary?: string;
  delta?: string;
  name?: string;
  error?: string;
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
  if (event.type === "model_start") return "Calling model...";
  if (event.type === "tool_call") return `[tool] ${String(event.name ?? "unknown")}`;
  if (event.type === "tool_result") {
    return `[tool] ${String(event.name ?? "unknown")} complete`;
  }
  if (event.type === "tool_error") {
    return `[tool] ${String(event.name ?? "unknown")} failed: ${event.error ?? "unknown error"}`;
  }
  if (event.type === "error") return event.error ?? "Agent run failed.";

  return `[${event.type}]`;
}
