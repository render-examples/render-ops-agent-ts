# Workshop Spec: Build and Deploy a Render Ops Agent

## Overview

**Title**: Build and Deploy a Render Ops Agent  
**Duration**: 60 min in the room + take-home extensions  
**Level**: Intermediate. Attendees should be comfortable with TypeScript and deploying web services.  
**Stack**: TypeScript, Hono, Postgres, Render API, Anthropic Messages API  
**Render primitives**: Web services, Postgres, Blueprints, pre-deploy commands, cron jobs, Workflows as take-home  
**Repo**: `render-examples/render-ops-agent-workshop`

This brief describes the TypeScript path, which is the facilitated room path. A parallel Python repo can provide the same architecture, Blueprint shape, seeded target behavior, memory schema, and workshop steps for attendees who strongly prefer Python. Each language repo should deploy only its own stack.

### What attendees build

Attendees build a read-only manual ops agent that runs on Render and inspects their own Render account. By the end of the room session, they have a Blueprint stack they own:

- `ops-agent`, a web service that runs the agent.
- `ops-target`, a seeded target service that emits inspectable operational signals.
- `ops-agent-db`, a Postgres database that stores agent run history and finding memory.

They can manually trigger the agent to inspect Render services, correlate recent deploys, logs, and metrics, and avoid repeating findings it has already seen.

### Why this is Render-centric

This workshop is for Render's first developer conference. The main lesson is not "how to use an agent framework." The main lesson is that a Render app is observable through APIs, logs, metrics, deploy state, and Postgres-backed history, and that attendees can compose those primitives into their own ops surface in under an hour.

Agent-loop concepts are the vehicle:

- A model call decides what data it needs.
- Tool calls fetch Render data.
- Postgres memory turns one-off analysis into history.
- Blueprints make the full stack repeatable.

### Why this is different from the diagnostic agent

The [Render Diagnostic Agent](https://github.com/render-lab/render-diagnostic-agent) is reactive and browser-bound: you open the Dashboard, something looks broken, and you ask it a question. This workshop starts from the same product intuition, but it produces a fresh teaching repo instead of a fork or trimmed copy.

The workshop may adapt durable pieces from the diagnostic agent, including the read-only Render API client, tool descriptions, prompt guardrails, and stream event shape. The Chrome extension stays out of the room path. It can appear as a bonus pointer for attendees who want a daily-use personal diagnostic setup.

| Area | Diagnostic agent | This workshop |
|---|---|---|
| Primary surface | Chrome extension | Render web service + local TUI |
| Primary trigger | User prompt from the Dashboard | Manual `/run` in the room |
| Required setup | Extension + backend | One Blueprint stack |
| Memory | None in the main chat path | Postgres run and finding memory |
| Teaching focus | Productized diagnosis | Render primitives + agent loop |

### Why this is different from the Workflows session

The other conference workshop covers Render Workflows directly: durable tasks, fan-out, retries, and LLM calls as steps in a pipeline. This workshop keeps the main room path free of Workflows because Workflows do not yet have Blueprint support and would require manual Dashboard setup.

Workflows still fit the story. They become a take-home extension: move the analysis step into a durable Workflow task, then use a cron job to trigger that Workflow-backed path on a schedule.

## Learning outcomes

By the end of the 60-minute session, attendees can:

- Deploy a multi-service Render stack from a Blueprint.
- Explain the core agent loop: model call, tool call, tool result, repeat.
- Build read-only Render API tools for services, deploys, logs, and metrics.
- Use a GET-only HTTP wrapper to enforce read-only API access.
- Wire Postgres into a web service with `fromDatabase`.
- Run database migrations with `preDeployCommand`.
- Store agent run history and finding memory in Postgres.

Take-home extensions add:

- Workflow-backed analysis for durable, retryable runs.
- Cron scheduling for autonomous checks.
- Personal diagnostic setup against real services.

## Prerequisites

Attendees need the following:

- A Render account.
- A Render API key. Personal API keys are not yet read-only scoped, so attendees should understand that the workshop app enforces read-only access in code.
- A temporary shared Anthropic key from Render. These keys are revoked after the workshop.
- Node 20+, `git`, and basic TypeScript comfort.

Attendees use their own Render accounts. They do not need existing services because the Blueprint deploys `ops-target`, which gives the agent something to inspect.

## Architecture

```text
┌────────────────────────────────┐
│ ops-agent                      │
│ Hono web service               │
│ POST /run -> agent loop        │
│ GET /healthz                   │
└───────────────┬────────────────┘
                │ reads and writes
                ▼
┌────────────────────────────────┐
│ Postgres                       │
│ runs                           │
│ findings                       │
└────────────────────────────────┘

┌────────────────────────────────┐
│ Agent loop                     │
│ @anthropic-ai/sdk              │
│ Render tools                   │
└───────────────┬────────────────┘
                │ reads
                ▼
┌────────────────────────────────┐
│ Render API                     │
│ services, deploys, logs,       │
│ metrics                        │
└────────────────────────────────┘
                │ observes
                ▼
┌────────────────────────────────┐
│ ops-target                     │
│ Seeded target service          │
│ health, logs, controlled slow  │
│ and failing endpoints          │
└────────────────────────────────┘
```

All Render API calls are read-only. The agent cannot trigger deploys, change environment variables, or mutate infrastructure. This is enforced in the HTTP wrapper, not only in the prompt.

## Initial Blueprint stack

The initial Blueprint provisions all room-session infrastructure from the start:

- `ops-agent`, the web service attendees build.
- `ops-target`, a seeded target web service.
- `ops-agent-db`, a Postgres database for memory.

`ops-agent` can ignore `DATABASE_URL` until the memory segment, but the database exists from the first deploy so attendees do not wait on mid-workshop database provisioning.

### Seeded target behavior

`ops-target` should stay healthy by default and produce deterministic, low-risk signals:

- It logs heartbeat messages.
- It logs occasional warning-style messages.
- It exposes a controlled slow or memory-light endpoint.
- It exposes a controlled failing endpoint that returns `500` and logs a clear error.
- It does not crash or restart by default.

The workshop should not spend much teaching time on `ops-target`. It exists so the ops agent has meaningful services, deploys, logs, and metrics to inspect.

## Repo structure

```text
agent/
  loop.ts              # core Anthropic Messages API loop
  prompt.ts            # system prompt and memory injection
  render-api.ts        # GET-only Render API HTTP wrapper
  tools/
    services.ts        # list_services
    deploys.ts         # fetch_deploys
    logs.ts            # fetch_logs
    metrics.ts         # fetch_metrics
  memory.ts            # run history and finding memory
server/
  index.ts             # Hono server: POST /run, GET /healthz, stream events
target/
  index.ts             # seeded target service
tui/
  index.ts             # local terminal interface
migrations/
  001_memory.sql       # runs and findings tables
render.yaml            # ops-agent + ops-target + Postgres
.env.example
README.md
WORKSHOP.md            # step-by-step guide
```

Recommended branches:

- `starter`: scaffolded room path with TODOs.
- `main`: completed room workshop and reference implementation.

Take-home work lives in `WORKSHOP.md` appendix sections instead of a separate branch.

## Session breakdown

### Intro: Set the frame (5 min)

Show the Render Diagnostic Agent briefly as inspiration. Make the distinction clear: the workshop is a fresh teaching repo focused on Render primitives, not a Chrome extension workshop.

Orient attendees to the stack:

- `ops-agent` is the service they build.
- `ops-target` is the service they inspect.
- Postgres stores memory.
- The Render API supplies deploys, logs, and metrics.

### Segment 1: Deploy the stack (15 min)

**Goal**: Attendees deploy the initial Blueprint and get a live URL for `ops-agent`.

They apply the Blueprint, then configure required secrets:

- `RENDER_API_KEY`
- `ANTHROPIC_API_KEY`

The first deployed agent is intentionally boring. It can call `list_services` and summarize the services in the account, including `ops-agent` and `ops-target`.

**Verify**: Hit `/run` from the TUI or `curl`. The response should list the attendee's Render services in plain English.

**Teaching beat**: The first win is a real deployed web service reading real Render account data. The agent is not useful yet, but the Render loop is in place: build, deploy, observe, improve, redeploy.

### Segment 2: Add Render tools (20 min)

**Goal**: The agent reasons over operational evidence, not only service names.

Attendees wire three tools into the existing loop:

- `fetch_deploys`: fetches recent deploys for a service.
- `fetch_logs`: fetches recent app, build, or error logs for a service.
- `fetch_metrics`: fetches CPU, memory, or p95 HTTP latency time series.

The model decides when to call each tool based on the services it sees. The system prompt tells the model not to claim it has read logs or metrics unless a tool returned that data in the current run.

**Verify**: Run the agent against `ops-target`. It should inspect deploys, logs, or metrics when it sees a reason to dig deeper.

**Teaching beat**: Adding a tool means adding a function, a schema, and a description. The loop stays the same.

**Aha moment**: Render services are observable through APIs, logs, metrics, and deploy state. The agent composes those signals into an ops summary attendees could not get from one Dashboard page.

### Segment 3: Add Postgres memory (15 min)

**Goal**: The agent stops reporting the same findings as brand-new information.

Postgres is already provisioned by the Blueprint. `DATABASE_URL` is already wired into `ops-agent` with `fromDatabase`. Migrations run through `preDeployCommand`.

Attendees complete the memory layer:

- `runs`: one row per agent execution.
- `findings`: one row per stable finding fingerprint.

The agent loads recent findings before analysis, then writes the current run and findings afterward.

**Verify**: Run the agent twice. The second run should identify findings it has already seen instead of presenting them as new.

**Teaching beat**: Memory is a table. Render wires the database, runs the migration, and gives the app a connection string.

### Buffer and take-home preview (5 min)

Use this time for debugging, questions, and a short preview of the take-home appendix.

The take-home story:

1. Move the analysis step into a Render Workflow task.
2. Add a cron job that calls `ops-agent` on a schedule.
3. Point the setup at real services and explore the diagnostic-agent extension as a daily-use version.

## Agent loop

The room path uses the Anthropic Messages API through `@anthropic-ai/sdk`. It does not use the Vercel AI SDK and does not include a provider adapter.

```typescript
export async function runLoop(input: RunInput): Promise<RunResult> {
  const messages: MessageParam[] = input.messages
  let turns = 0

  while (turns < MAX_TURNS) {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      system: input.systemPrompt,
      tools: input.tools.map((tool) => tool.definition),
      messages,
    })

    if (response.stop_reason === "end_turn") {
      return buildRunResult(response)
    }

    if (response.stop_reason === "tool_use") {
      const toolUse = getToolUse(response)
      const result = await dispatchTool(input.tools, toolUse)
      messages.push({ role: "assistant", content: response.content })
      messages.push({ role: "user", content: toToolResult(toolUse.id, result) })
    }

    turns += 1
  }

  return { summary: "Max turns reached.", findings: [] }
}
```

The exact model should be selected close to launch. The workshop should use one Anthropic model path for everyone.

## Render API wrapper

The Render API helper should make the read-only boundary visible:

```typescript
async function renderFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? "GET").toUpperCase()

  if (method !== "GET") {
    throw new Error(`Render API mutation blocked: ${method} ${path}`)
  }

  const response = await fetch(`https://api.render.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.RENDER_API_KEY}`,
      Accept: "application/json",
      ...init?.headers,
    },
  })

  if (!response.ok) {
    throw new Error(`Render API ${response.status} on ${path}`)
  }

  return response.json() as Promise<T>
}
```

This wrapper is adapted from the diagnostic agent pattern, but the workshop repo should stay fresh and teaching-oriented.

## Memory schema

```sql
create table if not exists runs (
  id          bigserial primary key,
  status      text not null,
  summary     text,
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists findings (
  id          bigserial primary key,
  run_id      bigint references runs(id),
  service_id  text not null,
  severity    text not null,
  title       text not null,
  detail      text not null,
  fingerprint text not null unique,
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);
```

The model should return findings in a structured shape, or the app should build fingerprints from a constrained finding format. Avoid parsing freeform prose for memory if the Anthropic response can return structured content.

## System prompt

Starting system prompt for the room path:

```text
You are a Render infrastructure agent. You have read-only access to a Render account through tools.

Your job is to give the account owner a clear, honest summary of their Render infrastructure health.
Call tools to gather the data you need. Do not summarize API output verbatim. Reason over services,
deploys, logs, metrics, and recent memory.

Never claim you inspected logs, metrics, or deploys unless a tool returned that data in this run.
If everything looks healthy, say so clearly.

Be concise. The owner is a developer. Skip preamble.
```

Segment 2 adds tool-specific guidance. Segment 3 adds memory guidance.

## Token cost

The agent does no code generation. It reads structured Render API data and makes one synthesis pass per run.

Rough per-run cost across a small account:

| Phase | Tokens |
|---|---:|
| `list_services` result | ~300 |
| `fetch_deploys` x 2 services | ~500 |
| `fetch_logs` x 2 services | ~1,000 |
| `fetch_metrics` x 2 services | ~500 |
| Recent memory | ~400 |
| System prompt + messages | ~600 |
| Model output | ~500 |
| **Total** | **~3,800** |

A shared temporary Anthropic key with a strict cap should cover the room. Revoke the key after the workshop.

## Blueprint sketch

This sketch follows the public Render Blueprint schema at `https://render.com/schema/render.yaml.json`.

```yaml
services:
  - type: web
    name: ops-agent
    runtime: node
    buildCommand: npm ci && npm run build
    preDeployCommand: npm run db:migrate
    startCommand: node dist/server/index.js
    healthCheckPath: /healthz
    envVars:
      - key: RENDER_API_KEY
        sync: false
      - key: ANTHROPIC_API_KEY
        sync: false
      - key: DATABASE_URL
        fromDatabase:
          name: ops-agent-db
          property: connectionString

  - type: web
    name: ops-target
    runtime: node
    buildCommand: npm ci && npm run build
    startCommand: node dist/target/index.js
    healthCheckPath: /healthz

databases:
  - name: ops-agent-db
    databaseName: ops_agent
    user: ops_agent
```

The take-home appendix can add a cron service after Workflow-backed analysis is in place.

## Take-home appendix

The take-home path starts from the completed room solution on `main`.

### Extension 1: Move analysis into a Workflow

**Goal**: Make the heavier analysis step durable and retryable.

`ops-agent` remains the control plane for auth, orchestration, memory, and result storage. It starts a Render Workflow task for the analysis step, then stores the result in Postgres.

Workflows are not included in the main room path because they do not yet have Blueprint support. This extension should reference the Workflows session and use the Render Dashboard setup flow.

### Extension 2: Add cron scheduling

**Goal**: Turn the manual ops agent into the autonomous ops agent.

The cron job calls `ops-agent` on a schedule. `ops-agent` starts the Workflow-backed analysis path and writes results to Postgres.

```yaml
- type: cron
  name: ops-agent-cron
  schedule: "0 */6 * * *"
  buildCommand: npm ci && npm run build
  startCommand: node dist/cron/trigger.js
  envVars:
    - key: AGENT_URL
      fromService:
        name: ops-agent
        property: host
    - key: CRON_SECRET
      sync: false
```

### Extension 3: Use it on real services

**Goal**: Turn the workshop stack into a personal diagnostic setup.

Attendees can point the agent at their real Render services and explore the Render Diagnostic Agent as the more productized daily-use version, including its Chrome extension.

## TUI

The TUI is local-only.

Command:

```sh
npm run tui
```

Behavior:

- It sends `POST /run` to the local or deployed Hono server.
- It streams events to the terminal.
- It shows tool calls as they happen, such as `[tool] list_services()` and `[tool] fetch_logs(srv-abc123)`.
- It shows the model output when the loop ends.

Use plain Node readline unless there is a strong reason to add Ink.

## `WORKSHOP.md`

The repo ships a `WORKSHOP.md` that mirrors the session step by step. Attendees use it to self-pace and continue take-home extensions after the event.

The guide should include:

- Numbered steps.
- Short explanations of each Render primitive.
- Tips for common failures.
- Verify checkpoints after each segment.
- A clear split between room work and take-home work.

## Facilitator notes

- **Most common failure**: `RENDER_API_KEY` or `ANTHROPIC_API_KEY` is missing or set on the wrong service. Have attendees verify environment variables before Segment 2.
- **Second most common failure**: the model hits max turns without finishing. This usually means the prompt or tool result is too broad. Narrow the tool output before increasing `MAX_TURNS`.
- **Database failure**: if memory does not work, check `preDeployCommand` output and confirm `DATABASE_URL` is present on `ops-agent`.
- **Target confusion**: remind attendees that `ops-target` is only there to produce inspectable signals. They do not need to understand its code deeply.
- **API key concerns**: remind attendees that the Render API key is enforced as read-only in the HTTP wrapper. Show the guard that blocks non-GET requests.
- **The aha moment**: give the model output room to breathe. Let attendees compare raw Render signals with the agent's summary before moving on.