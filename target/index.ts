import { serve } from "@hono/node-server";
import { createTargetApp } from "./app.js";

const port = Number(process.env.PORT ?? 3001);
const app = createTargetApp();

const heartbeat = setInterval(() => {
  console.log(`[ops-target] heartbeat ${new Date().toISOString()}`);
}, 30_000);

heartbeat.unref();

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`[ops-target] listening on ${info.port}`);
  },
);
