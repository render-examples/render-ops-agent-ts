import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { parseRunEvents } from "./events.js";

const agentUrl = process.env.AGENT_URL ?? "http://localhost:3000";

async function run(prompt: string): Promise<void> {
  const response = await fetch(`${agentUrl}/run`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt }),
  });

  if (!response.ok) {
    throw new Error(`Agent returned ${response.status}: ${await response.text()}`);
  }

  const events = parseRunEvents(await response.text());
  for (const event of events) {
    if (event.type === "start") {
      console.log("[agent] run started");
    } else if (event.type === "done") {
      console.log(event.summary ?? "No summary returned.");
    } else if (event.type === "tool_call") {
      console.log(`[tool] ${String(event.name ?? "unknown")}`);
    }
  }
}

const rl = createInterface({ input, output });

try {
  const prompt = await rl.question("> ");
  await run(prompt);
} finally {
  rl.close();
}
