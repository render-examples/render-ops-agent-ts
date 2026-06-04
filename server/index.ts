import Anthropic from "@anthropic-ai/sdk";
import { serve } from "@hono/node-server";
import { Pool } from "pg";
import { BASE_SYSTEM_PROMPT } from "../agent/prompt.js";
import { createRenderApiClient } from "../agent/render-api.js";
import { runAgentWithMemory } from "../agent/run-agent.js";
import { buildRenderTools } from "../agent/tool-registry.js";
import { runLoop } from "../agent/loop.js";
import { createAgentApp } from "./app.js";

const port = Number(process.env.PORT ?? 3000);
const model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const renderClient = createRenderApiClient();
const tools = buildRenderTools(renderClient);

const databaseUrl = process.env.DATABASE_URL;
const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;

if (!pool) {
  console.log("[ops-agent] DATABASE_URL not set, running without memory");
}

const app = createAgentApp({
  runAgent: (prompt, onEvent) =>
    runAgentWithMemory({
      db: pool,
      prompt,
      onEvent,
      runLoop: (agentPrompt, memoryContext) =>
        runLoop({
          client: anthropic as never,
          model,
          systemPrompt: `${BASE_SYSTEM_PROMPT}\n\n${memoryContext}`,
          prompt: agentPrompt,
          tools,
          onEvent,
        }),
    }),
});

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`[ops-agent] listening on ${info.port}`);
  },
);
