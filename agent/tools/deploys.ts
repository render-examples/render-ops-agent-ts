import type { RenderApiClient } from "../render-api.js";

interface RenderDeployEnvelope {
  deploy: {
    id: string;
    status: string;
    trigger: string;
    createdAt: string;
    finishedAt?: string;
    commit?: {
      id?: string;
      message?: string;
    };
  };
}

export interface DeploySummary {
  id: string;
  status: string;
  trigger: string;
  createdAt: string;
  finishedAt: string | null;
  commitId: string | null;
  commitMessage: string | null;
}

export async function fetchDeploys(
  client: RenderApiClient,
  serviceId: string,
  limit = 5,
): Promise<DeploySummary[]> {
  const response = await client.get<RenderDeployEnvelope[]>(
    `/services/${serviceId}/deploys`,
    { limit: String(limit) },
  );

  return response.map(({ deploy }) => ({
    id: deploy.id,
    status: deploy.status,
    trigger: deploy.trigger,
    createdAt: deploy.createdAt,
    finishedAt: deploy.finishedAt ?? null,
    commitId: deploy.commit?.id ?? null,
    commitMessage: deploy.commit?.message ?? null,
  }));
}
