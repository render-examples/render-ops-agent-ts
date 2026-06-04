import { describe, expect, it } from "vitest";
import { createTargetApp } from "../target/app.js";

describe("ops-target service", () => {
  it("reports health without side effects", async () => {
    const app = createTargetApp();

    const response = await app.request("/healthz");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("runs a bounded work endpoint", async () => {
    const app = createTargetApp();

    const response = await app.request("/work?delayMs=1");

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      delayMs: 1,
      route: "/work",
    });
  });

  it("returns a controlled failure without crashing", async () => {
    const app = createTargetApp();

    const response = await app.request("/fail-on-purpose");

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      error: "controlled target failure",
    });
  });
});
