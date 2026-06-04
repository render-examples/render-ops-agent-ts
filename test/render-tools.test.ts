import { describe, expect, it, vi } from "vitest";
import type { RenderApiClient } from "../agent/render-api.js";
import { fetchDeploys } from "../agent/tools/deploys.js";
import { fetchLogs } from "../agent/tools/logs.js";
import { fetchMetrics } from "../agent/tools/metrics.js";
import { listServices } from "../agent/tools/services.js";

function fakeClient(
  get: (path: string, params?: Record<string, string>) => Promise<unknown>,
): RenderApiClient {
  return {
    get: get as RenderApiClient["get"],
    request: vi.fn(),
  };
}

describe("Render tools", () => {
  it("lists compact service summaries", async () => {
    const client = fakeClient(
      vi.fn(async () => [
        {
          service: {
            id: "srv-123",
            name: "ops-agent",
            type: "web_service",
            suspended: "not_suspended",
            serviceDetails: {
              env: "node",
              region: "oregon",
              url: "https://ops-agent.onrender.com",
            },
          },
        },
      ]),
    );

    await expect(listServices(client)).resolves.toEqual([
      {
        id: "srv-123",
        name: "ops-agent",
        type: "web_service",
        suspended: "not_suspended",
        runtime: "node",
        region: "oregon",
        url: "https://ops-agent.onrender.com",
      },
    ]);
  });

  it("returns recent deploys for a service", async () => {
    const get = vi.fn(async () => [
      {
        deploy: {
          id: "dep-123",
          status: "live",
          trigger: "commit",
          createdAt: "2026-06-04T10:00:00Z",
          finishedAt: "2026-06-04T10:01:00Z",
          commit: {
            id: "abc",
            message: "Add target",
          },
        },
      },
    ]);

    await expect(fetchDeploys(fakeClient(get), "srv-123", 1)).resolves.toEqual([
      {
        id: "dep-123",
        status: "live",
        trigger: "commit",
        createdAt: "2026-06-04T10:00:00Z",
        finishedAt: "2026-06-04T10:01:00Z",
        commitId: "abc",
        commitMessage: "Add target",
      },
    ]);
    expect(get).toHaveBeenCalledWith("/services/srv-123/deploys", {
      limit: "1",
    });
  });

  it("fetches logs by resolving the service owner", async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce({ ownerId: "owner-123" })
      .mockResolvedValueOnce({
        logs: [
          {
            id: "log-1",
            timestamp: "2026-06-04T10:00:00Z",
            level: "error",
            type: "app",
            message: "controlled target failure",
          },
        ],
      });

    await expect(
      fetchLogs(fakeClient(get), {
        serviceId: "srv-123",
        type: "app",
        level: "error",
        limit: 5,
      }),
    ).resolves.toEqual([
      {
        timestamp: "2026-06-04T10:00:00Z",
        level: "error",
        type: "app",
        message: "controlled target failure",
      },
    ]);
    expect(get).toHaveBeenLastCalledWith("/logs", {
      ownerId: "owner-123",
      resource: "srv-123",
      type: "app",
      level: "error",
      limit: "5",
    });
  });

  it("fetches metric points", async () => {
    const get = vi.fn(async () => ({
      metrics: [{ timestamp: "2026-06-04T10:00:00Z", value: 42 }],
    }));

    await expect(
      fetchMetrics(fakeClient(get), "srv-123", "http-latency"),
    ).resolves.toEqual([{ timestamp: "2026-06-04T10:00:00Z", value: 42 }]);
    expect(get).toHaveBeenCalledWith("/metrics/http-latency", {
      resource: "srv-123",
      quantile: "p95",
    });
  });
});
