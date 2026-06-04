import { describe, expect, it, vi } from "vitest";
import type { RenderApiClient } from "../agent/render-api.js";
import { buildRenderTools } from "../agent/tool-registry.js";

function fakeClient(): RenderApiClient {
  return {
    get: vi.fn(async (path: string) => {
      if (path === "/services") return [];
      if (path.endsWith("/deploys")) return [];
      if (path.startsWith("/services/")) return { ownerId: "owner-123" };
      if (path === "/logs") return { logs: [] };
      if (path.startsWith("/metrics/")) return { metrics: [] };
      return {};
    }) as RenderApiClient["get"],
    request: vi.fn(),
  };
}

describe("buildRenderTools", () => {
  it("builds the four room-path Render tools", () => {
    const tools = buildRenderTools(fakeClient());

    expect(tools.map((tool) => tool.definition.name)).toEqual([
      "list_services",
      "fetch_deploys",
      "fetch_logs",
      "fetch_metrics",
    ]);
  });

  it("validates tool inputs before execution", async () => {
    const deployTool = buildRenderTools(fakeClient()).find(
      (tool) => tool.definition.name === "fetch_deploys",
    );

    await expect(deployTool?.execute({ limit: 2 })).rejects.toThrow();
  });
});
