import { Hono } from "hono";

const DEFAULT_DELAY_MS = 250;
const MAX_DELAY_MS = 2_000;

function parseDelayMs(raw: string | undefined): number {
  if (!raw) return DEFAULT_DELAY_MS;

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_DELAY_MS;

  return Math.min(Math.floor(parsed), MAX_DELAY_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createTargetApp(): Hono {
  const app = new Hono();

  app.get("/", (c) =>
    c.json({
      ok: true,
      service: "ops-target",
      routes: ["/healthz", "/work", "/fail-on-purpose"],
    }),
  );

  app.get("/healthz", (c) => c.json({ ok: true }));

  app.get("/work", async (c) => {
    const delayMs = parseDelayMs(c.req.query("delayMs"));
    console.warn(`[ops-target] controlled slow work delayMs=${delayMs}`);
    await sleep(delayMs);

    return c.json({
      ok: true,
      route: "/work",
      delayMs,
      message: "completed controlled work",
    });
  });

  app.get("/fail-on-purpose", (c) => {
    console.error("[ops-target] controlled target failure");

    return c.json(
      {
        ok: false,
        error: "controlled target failure",
        message: "This endpoint is intentionally noisy for the workshop agent.",
      },
      500,
    );
  });

  return app;
}
