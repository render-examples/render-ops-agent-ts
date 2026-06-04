import { describe, expect, it, vi } from "vitest";
import { createRunAgent } from "../server/run-agent.js";

describe("createRunAgent", () => {
  it("does not require RENDER_API_KEY at startup", () => {
    expect(() =>
      createRunAgent({
        anthropicApiKey: "test-key",
        renderApiKey: "",
      }),
    ).not.toThrow();
  });

  it("reports missing RENDER_API_KEY when a run needs tools", async () => {
    const runAgent = createRunAgent({
      anthropicApiKey: "test-key",
      renderApiKey: "",
    });

    await expect(runAgent("Inspect my services.", vi.fn())).rejects.toThrow(
      "RENDER_API_KEY is not set",
    );
  });
});
