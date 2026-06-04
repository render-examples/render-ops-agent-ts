import { Hono } from "hono";
import type { AgentEvent, RunLoopResult } from "../agent/loop.js";

const DEFAULT_PROMPT =
  "Inspect my Render services and summarize anything worth attention.";
const DEFAULT_RUN_TIMEOUT_MS = 300_000;

export interface CreateAgentAppOptions {
  runAgent(
    prompt: string,
    onEvent?: (event: AgentEvent) => void,
  ): Promise<RunLoopResult>;
  runTimeoutMs?: number;
}

function ndjson(event: unknown): string {
  return `${JSON.stringify(event)}\n`;
}

async function streamSummary(
  summary: string,
  send: (event: unknown) => void,
): Promise<void> {
  const chunks = summary.match(/.{1,240}(?:\s+|$)/gs) ?? [summary];

  for (const chunk of chunks) {
    send({ type: "text_delta", delta: chunk });
    await Promise.resolve();
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Agent run timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timeout);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

export function createAgentApp(options: CreateAgentAppOptions): Hono {
  const app = new Hono();

  app.get("/healthz", (c) => c.json({ ok: true }));

  app.post("/run", async (c) => {
    const body = (await c.req
      .json<{ prompt?: string }>()
      .catch(() => ({}))) as { prompt?: string };
    const prompt = body.prompt?.trim() || DEFAULT_PROMPT;
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();
        let closed = false;
        const send = (event: unknown) => {
          if (closed) return;
          controller.enqueue(encoder.encode(ndjson(event)));
        };

        send({ type: "start" });

        try {
          const result = await withTimeout(
            options.runAgent(prompt, send),
            options.runTimeoutMs ?? DEFAULT_RUN_TIMEOUT_MS,
          );
          await streamSummary(result.summary, send);
          send({ type: "done", summary: result.summary });
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Agent run failed.";
          send({ type: "error", error: message });
        } finally {
          closed = true;
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "cache-control": "no-cache, no-transform",
      },
    });
  });

  return app;
}
