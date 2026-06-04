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
