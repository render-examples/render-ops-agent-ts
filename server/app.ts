import { Hono } from "hono";
import type { RunLoopResult } from "../agent/loop.js";

const DEFAULT_PROMPT =
  "Inspect my Render services and summarize anything worth attention.";

export interface CreateAgentAppOptions {
  runAgent(prompt: string): Promise<RunLoopResult>;
}

function ndjson(event: unknown): string {
  return `${JSON.stringify(event)}\n`;
}

export function createAgentApp(options: CreateAgentAppOptions): Hono {
  const app = new Hono();

  app.get("/healthz", (c) => c.json({ ok: true }));

  app.post("/run", async (c) => {
    const body = (await c.req
      .json<{ prompt?: string }>()
      .catch(() => ({}))) as { prompt?: string };
    const prompt = body.prompt?.trim() || DEFAULT_PROMPT;
    const result = await options.runAgent(prompt);

    return new Response(
      [ndjson({ type: "start" }), ndjson({ type: "done", summary: result.summary })].join(
        "",
      ),
      {
        headers: {
          "content-type": "application/x-ndjson; charset=utf-8",
          "cache-control": "no-cache, no-transform",
        },
      },
    );
  });

  return app;
}
