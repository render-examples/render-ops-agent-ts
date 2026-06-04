const RENDER_API_BASE_URL = "https://api.render.com/v1";

type FetchImpl = typeof fetch;

export interface RenderApiClient {
  get<T>(path: string, params?: Record<string, string>): Promise<T>;
  request<T>(path: string, init?: RequestInit): Promise<T>;
}

export interface CreateRenderApiClientOptions {
  apiKey?: string;
  fetchImpl?: FetchImpl;
}

export function createRenderApiClient(
  options: CreateRenderApiClientOptions = {},
): RenderApiClient {
  const apiKey = options.apiKey ?? process.env.RENDER_API_KEY;
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!apiKey) {
    throw new Error("RENDER_API_KEY is not set");
  }

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const method = (init.method ?? "GET").toUpperCase();

    if (method !== "GET") {
      throw new Error(`Render API mutation blocked: ${method} ${path}`);
    }

    const response = await fetchImpl(`${RENDER_API_BASE_URL}${path}`, {
      ...init,
      method,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
        ...init.headers,
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Render API ${response.status} on ${path}: ${body}`);
    }

    return response.json() as Promise<T>;
  }

  return {
    get<T>(path: string, params?: Record<string, string>) {
      const search = new URLSearchParams();

      for (const [key, value] of Object.entries(params ?? {})) {
        search.set(key, value);
      }

      const query = search.size > 0 ? `?${search.toString()}` : "";
      return request<T>(`${path}${query}`);
    },
    request,
  };
}
