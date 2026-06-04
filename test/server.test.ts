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
    expect(runAgent).toHaveBeenCalledWith("Inspect my services.");

    const lines = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines).toEqual([
      { type: "start" },
      { type: "done", summary: "Found ops-target." },
    ]);
  });
});
