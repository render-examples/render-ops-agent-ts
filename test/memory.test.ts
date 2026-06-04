import { describe, expect, it, vi } from "vitest";
import {
  completeRun,
  createRun,
  loadRecentFindings,
  upsertFindings,
  type Queryable,
} from "../agent/memory.js";

function fakeDb(rows: Record<string, unknown>[] = []): Queryable & {
  query: ReturnType<typeof vi.fn>;
} {
  const query = vi.fn(async () => ({ rows }));

  return {
    query: query as Queryable["query"] & ReturnType<typeof vi.fn>,
  };
}

describe("memory", () => {
  it("creates a run and returns its id", async () => {
    const db = fakeDb([{ id: "42" }]);

    await expect(createRun(db)).resolves.toBe(42);
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("insert into runs"),
      ["running"],
    );
  });

  it("marks a run complete", async () => {
    const db = fakeDb();

    await completeRun(db, 42, "completed", "All clear.");

    expect(db.query).toHaveBeenCalledWith(expect.stringContaining("update runs"), [
      42,
      "completed",
      "All clear.",
    ]);
  });

  it("loads recent findings", async () => {
    const db = fakeDb([
      {
        service_id: "srv-123",
        severity: "warning",
        title: "Controlled failure seen",
        detail: "The target exposed a controlled 500.",
        fingerprint: "srv-123:warning:controlled",
        last_seen: "2026-06-04T10:00:00Z",
      },
    ]);

    await expect(loadRecentFindings(db)).resolves.toEqual([
      {
        serviceId: "srv-123",
        severity: "warning",
        title: "Controlled failure seen",
        detail: "The target exposed a controlled 500.",
        fingerprint: "srv-123:warning:controlled",
        lastSeen: "2026-06-04T10:00:00Z",
      },
    ]);
  });

  it("upserts findings by fingerprint", async () => {
    const db = fakeDb();

    await upsertFindings(db, 42, [
      {
        serviceId: "srv-123",
        severity: "warning",
        title: "Controlled failure seen",
        detail: "The target exposed a controlled 500.",
        fingerprint: "srv-123:warning:controlled",
      },
    ]);

    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("on conflict (fingerprint)"),
      [
        42,
        "srv-123",
        "warning",
        "Controlled failure seen",
        "The target exposed a controlled 500.",
        "srv-123:warning:controlled",
      ],
    );
  });
});
