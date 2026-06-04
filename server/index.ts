import { serve } from "@hono/node-server";
import { createAgentApp } from "./app.js";
import { createRunAgent } from "./run-agent.js";

const port = Number(process.env.PORT ?? 3000);

const app = createAgentApp({
  runAgent: createRunAgent(),
});

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`[ops-agent] listening on ${info.port}`);
  },
);
