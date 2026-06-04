import { afterEach, describe, expect, it, vi } from "vitest";
import { createRenderApiClient } from "../agent/render-api.js";

describe("createRenderApiClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requires an API key", () => {
    expect(() => createRenderApiClient({ apiKey: "" })).toThrow(
      "RENDER_API_KEY is not set",
    );
  });

  it("sends GET requests with auth and query params", async () => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true }));
    const client = createRenderApiClient({
      apiKey: "rnd_test",
      fetchImpl: fetchMock,
    });

    const result = await client.get<{ ok: boolean }>("/services", {
      limit: "20",
      cursor: "abc",
    });

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.render.com/v1/services?limit=20&cursor=abc",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer rnd_test",
          Accept: "application/json",
        }),
      }),
    );
  });

  it("blocks non-GET requests", async () => {
    const client = createRenderApiClient({
      apiKey: "rnd_test",
      fetchImpl: vi.fn(),
    });

    await expect(
      client.request("/services", { method: "POST" }),
    ).rejects.toThrow("Render API mutation blocked: POST /services");
  });
});
