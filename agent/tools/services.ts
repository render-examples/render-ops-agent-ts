import type { RenderApiClient } from "../render-api.js";

interface RenderServiceEnvelope {
  service: {
    id: string;
    name: string;
    type: string;
    suspended?: string;
    serviceDetails?: {
      env?: string;
      runtime?: string;
      region?: string;
      url?: string;
    };
  };
}

export interface ServiceSummary {
  id: string;
  name: string;
  type: string;
  suspended: string | null;
  runtime: string | null;
  region: string | null;
  url: string | null;
}

export async function listServices(
  client: RenderApiClient,
): Promise<ServiceSummary[]> {
  const response = await client.get<RenderServiceEnvelope[]>("/services", {
    limit: "100",
  });

  return response.map(({ service }) => ({
    id: service.id,
    name: service.name,
    type: service.type,
    suspended: service.suspended ?? null,
    runtime: service.serviceDetails?.runtime ?? service.serviceDetails?.env ?? null,
    region: service.serviceDetails?.region ?? null,
    url: service.serviceDetails?.url ?? null,
  }));
}
