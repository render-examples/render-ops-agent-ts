import { describe, expect, it, vi } from "vitest";
import type { RunLoopResult } from "../agent/loop.js";
import type { Queryable } from "../agent/memory.js";
import { runAgentWithMemory } from "../agent/run-agent.js";

function fakeDb(): Queryable & { query: ReturnType<typeof vi.fn> } {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ rows: [{ id: 42 }] })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValue({ rows: [] });

  return {
    query: query as Queryable["query"] & ReturnType<typeof vi.fn>,
  };
}

describe("runAgentWithMemory", () => {
  it("records run lifecycle and stores returned findings", async () => {
    const db = fakeDb();
    const runLoop = vi.fn(async (): Promise<RunLoopResult> => ({
      summary: "Found a controlled target failure.",
      findings: [
        {
          serviceId: "srv-123",
          severity: "warning",
          title: "Controlled failure seen",
          detail: "The target exposed a controlled 500.",
          fingerprint: "srv-123:warning:controlled",
        },
      ],
    }));

    const result = await runAgentWithMemory({
      db,
      runLoop,
      prompt: "Inspect my services.",
    });

    expect(result.summary).toBe("Found a controlled target failure.");
    expect(runLoop).toHaveBeenCalledWith(
      expect.stringContaining("Inspect my services."),
      expect.stringContaining("Recent findings: none"),
    );
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("on conflict (fingerprint)"),
      expect.any(Array),
    );
  });

  it("runs without a database when db is null", async () => {
    const runLoop = vi.fn(
      async (): Promise<RunLoopResult> => ({ summary: "Healthy." }),
    );

    const result = await runAgentWithMemory({
      db: null,
      runLoop,
      prompt: "Inspect my services.",
    });

    expect(result.summary).toBe("Healthy.");
    expect(runLoop).toHaveBeenCalledWith(
      expect.stringContaining("Inspect my services."),
      expect.stringContaining("Recent findings: none"),
    );
  });
});
