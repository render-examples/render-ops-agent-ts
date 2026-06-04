import { describe, expect, it, vi } from "vitest";
import { createAgentApp } from "../server/app.js";

describe("ops-agent server", () => {
  it("reports health", async () => {
    const app = createAgentApp({
      runAgent: vi.fn(),
    });

    const response = await app.request("/healthz");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("runs the agent and streams lifecycle events", async () => {
    const runAgent = vi.fn(async () => ({ summary: "Found ops-target." }));
    const app = createAgentApp({ runAgent });

    const response = await app.request("/run", {
      method: "POST",
      body: JSON.stringify({ prompt: "Inspect my services." }),
      headers: { "content-type": "application/json" },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain(
      "application/x-ndjson",
    );
    expect(runAgent).toHaveBeenCalledWith(
      "Inspect my services.",
      expect.any(Function),
    );

    const lines = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines).toEqual([
      { type: "start" },
      { type: "text_delta", delta: "Found ops-target." },
      { type: "done", summary: "Found ops-target." },
    ]);
  });

  it("streams an error event when a run times out", async () => {
    const app = createAgentApp({
      runTimeoutMs: 1,
      runAgent: () => new Promise(() => undefined),
    });

    const response = await app.request("/run", {
      method: "POST",
      body: JSON.stringify({ prompt: "Inspect my services." }),
      headers: { "content-type": "application/json" },
    });

    expect(response.status).toBe(200);
    const lines = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines).toEqual([
      { type: "start" },
      { type: "error", error: "Agent run timed out after 1ms" },
    ]);
  });

  it("streams progress events from the agent", async () => {
    const app = createAgentApp({
      runAgent: async (_prompt, onEvent) => {
        onEvent?.({ type: "model_start", turn: 1 });
        onEvent?.({ type: "tool_call", name: "list_services", input: {} });
        return { summary: "Found ops-target." };
      },
    });

    const response = await app.request("/run", {
      method: "POST",
      body: JSON.stringify({ prompt: "Inspect my services." }),
      headers: { "content-type": "application/json" },
    });

    const lines = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines).toEqual([
      { type: "start" },
      { type: "model_start", turn: 1 },
      { type: "tool_call", name: "list_services", input: {} },
      { type: "text_delta", delta: "Found ops-target." },
      { type: "done", summary: "Found ops-target." },
    ]);
  });
});
