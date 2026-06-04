import Anthropic from "@anthropic-ai/sdk";
import { serve } from "@hono/node-server";
import { BASE_SYSTEM_PROMPT } from "../agent/prompt.js";
import { createRenderApiClient } from "../agent/render-api.js";
import { buildRenderTools } from "../agent/tool-registry.js";
import { runLoop } from "../agent/loop.js";
import { createAgentApp } from "./app.js";

const port = Number(process.env.PORT ?? 3000);
const model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-20250514";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const renderClient = createRenderApiClient();
const tools = buildRenderTools(renderClient);

const app = createAgentApp({
  runAgent: (prompt) =>
    runLoop({
      client: anthropic as never,
      model,
      systemPrompt: BASE_SYSTEM_PROMPT,
      prompt,
      tools,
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
