import { z } from "zod";
import type { AgentTool } from "./loop.js";
import type { RenderApiClient } from "./render-api.js";
import { fetchDeploys } from "./tools/deploys.js";
import { fetchLogs } from "./tools/logs.js";
import { fetchMetrics } from "./tools/metrics.js";
import { listServices } from "./tools/services.js";

const serviceIdSchema = z.string().min(1);

const fetchDeploysSchema = z.object({
  serviceId: serviceIdSchema,
  limit: z.number().int().min(1).max(20).optional(),
});

const fetchLogsSchema = z.object({
  serviceId: serviceIdSchema,
  type: z.enum(["app", "build", "request"]).optional(),
  level: z.enum(["error", "warning", "info", "debug"]).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

const fetchMetricsSchema = z.object({
  serviceId: serviceIdSchema,
  metric: z.enum(["cpu", "memory", "http-latency"]),
});

export function buildRenderTools(client: RenderApiClient): AgentTool[] {
  return [
    {
      definition: {
        name: "list_services",
        description:
          "List Render services in the account. Use this first to understand what can be inspected.",
        input_schema: {
          type: "object",
          properties: {},
        },
      },
      execute: async () => listServices(client),
    },
    {
      definition: {
        name: "fetch_deploys",
        description:
          "Fetch recent deploys for a Render service. Use this to correlate symptoms with recent changes.",
        input_schema: {
          type: "object",
          properties: {
            serviceId: { type: "string" },
            limit: { type: "number", minimum: 1, maximum: 20 },
          },
          required: ["serviceId"],
        },
      },
      execute: async (input) => {
        const parsed = fetchDeploysSchema.parse(input);
        return fetchDeploys(client, parsed.serviceId, parsed.limit);
      },
    },
    {
      definition: {
        name: "fetch_logs",
        description:
          "Fetch recent logs for a Render service. Use this when service status or deploy history suggests there may be runtime or build evidence.",
        input_schema: {
          type: "object",
          properties: {
            serviceId: { type: "string" },
            type: { type: "string", enum: ["app", "build", "request"] },
            level: { type: "string", enum: ["error", "warning", "info", "debug"] },
            limit: { type: "number", minimum: 1, maximum: 100 },
          },
          required: ["serviceId"],
        },
      },
      execute: async (input) => fetchLogs(client, fetchLogsSchema.parse(input)),
    },
    {
      definition: {
        name: "fetch_metrics",
        description:
          "Fetch recent CPU, memory, or p95 HTTP latency points for a Render service. Use this to support trend claims with data.",
        input_schema: {
          type: "object",
          properties: {
            serviceId: { type: "string" },
            metric: {
              type: "string",
              enum: ["cpu", "memory", "http-latency"],
            },
          },
          required: ["serviceId", "metric"],
        },
      },
      execute: async (input) => {
        const parsed = fetchMetricsSchema.parse(input);
        return fetchMetrics(client, parsed.serviceId, parsed.metric);
      },
    },
  ];
}
