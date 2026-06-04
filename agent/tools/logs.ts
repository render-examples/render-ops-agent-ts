import type { RenderApiClient } from "../render-api.js";

interface RenderService {
  ownerId: string;
}

interface RenderLogEntry {
  timestamp: string;
  level: string;
  type: string;
  message: string;
}

interface LogsResponse {
  logs?: RenderLogEntry[];
}

export interface FetchLogsInput {
  serviceId: string;
  type?: "app" | "build" | "request";
  level?: "error" | "warning" | "info" | "debug";
  limit?: number;
}

export interface LogSummary {
  timestamp: string;
  level: string;
  type: string;
  message: string;
}

export async function fetchLogs(
  client: RenderApiClient,
  input: FetchLogsInput,
): Promise<LogSummary[]> {
  const service = await client.get<RenderService>(`/services/${input.serviceId}`);
  const params: Record<string, string> = {
    ownerId: service.ownerId,
    resource: input.serviceId,
    limit: String(input.limit ?? 50),
  };

  if (input.type) params.type = input.type;
  if (input.level) params.level = input.level;

  const response = await client.get<LogsResponse>("/logs", params);

  return (response.logs ?? []).map((log) => ({
    timestamp: log.timestamp,
    level: log.level,
    type: log.type,
    message: log.message,
  }));
}
