import type { RenderApiClient } from "../render-api.js";

export type MetricName = "cpu" | "memory" | "http-latency";

export interface MetricPoint {
  timestamp: string;
  value: number;
}

interface MetricsResponse {
  metrics?: MetricPoint[];
}

export async function fetchMetrics(
  client: RenderApiClient,
  serviceId: string,
  metric: MetricName,
): Promise<MetricPoint[]> {
  const params: Record<string, string> = {
    resource: serviceId,
  };

  if (metric === "http-latency") {
    params.quantile = "p95";
  }

  const response = await client.get<MetricsResponse>(`/metrics/${metric}`, params);
  return response.metrics ?? [];
}
