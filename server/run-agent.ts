import Anthropic from "@anthropic-ai/sdk";
import { Pool } from "pg";
import { runLoop, type AgentEvent, type RunLoopResult } from "../agent/loop.js";
import { BASE_SYSTEM_PROMPT } from "../agent/prompt.js";
import { createRenderApiClient } from "../agent/render-api.js";
import { runAgentWithMemory } from "../agent/run-agent.js";
import { buildRenderTools } from "../agent/tool-registry.js";

export interface CreateRunAgentOptions {
  anthropicApiKey?: string;
  anthropicModel?: string;
  databaseUrl?: string;
  renderApiKey?: string;
}

export function createRunAgent(options: CreateRunAgentOptions = {}) {
  const anthropic = new Anthropic({
    apiKey: options.anthropicApiKey ?? process.env.ANTHROPIC_API_KEY,
  });
  const model =
    options.anthropicModel ?? process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-6";
  const databaseUrl = options.databaseUrl ?? process.env.DATABASE_URL;
  const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;

  if (!pool) {
    console.log("[ops-agent] DATABASE_URL not set, running without memory");
  }

  return (
    prompt: string,
    onEvent?: (event: AgentEvent) => void,
  ): Promise<RunLoopResult> =>
    runAgentWithMemory({
      db: pool,
      prompt,
      onEvent,
      runLoop: (agentPrompt, memoryContext) => {
        const renderClient = createRenderApiClient({
          apiKey: options.renderApiKey ?? process.env.RENDER_API_KEY,
        });
        const tools = buildRenderTools(renderClient);

        return runLoop({
          client: anthropic as never,
          model,
          systemPrompt: `${BASE_SYSTEM_PROMPT}\n\n${memoryContext}`,
          prompt: agentPrompt,
          tools,
          onEvent,
        });
      },
    });
}
