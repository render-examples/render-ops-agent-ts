# Context Glossary

## Manual ops agent

The in-room workshop artifact: a deployed, read-only Render web service that can be triggered manually through `/run` or the local TUI to inspect services, logs, and metrics, then return a concise infrastructure health summary.

## Autonomous ops agent

The take-home artifact: the manual ops agent extended with Postgres-backed memory and a Render cron job so it can run on a schedule and avoid repeating already-seen findings.

## Workshop purpose

The workshop is for Render's first developer conference. Its primary purpose is Render-centric learning: attendees should understand how Render web services, cron jobs, Postgres, Blueprints, and operational APIs fit together. Agent-loop concepts are taught as the vehicle for that Render experience, not as an abstract agent framework lesson.

## Render-native aha moment

Attendees should leave with the realization that a Render app is observable through APIs, logs, metrics, and deploy state, and that they can compose those primitives into their own ops surface in under an hour.

## Personal diagnostic setup

An optional bonus path for attendees who want to keep using the project after the workshop: connect the agent experience to a local or browser-based workflow that points at their own Render account. This is not part of the required room-session artifact.

## Workshop repo origin

The workshop repo should be a fresh teaching repo. It may adapt proven patterns from the Render Diagnostic Agent, including the read-only Render API client, tool schemas, prompt guardrails, and stream event shape, but it should not be a fork or trimmed copy of that project.

## LLM implementation dependency

The workshop should avoid Vercel-owned AI SDK dependencies and use exactly one LLM provider path: Anthropic's Messages API through `@anthropic-ai/sdk`. Provider flexibility is out of scope for this workshop repo. The code should not include an adapter layer until there is a real need for one.

## Render API access

The workshop should use small raw HTTP helpers for the Render API instead of the official SDK. The helper layer should make the exact endpoints, auth header, and GET-only read guard visible to attendees.

## Room data set

The in-room agent should inspect services, recent deploys, logs, and metrics. Deploy history is part of the core path because it teaches Render operations and lets the agent correlate symptoms with recent changes. Service events are optional and should not be required for the 60-minute path.

## Room deployment arc

The room path should deploy early. Segment 1 produces a boring but real manual ops agent that lists Render services and runs as a Render web service. Segment 2 improves that already-live agent with deploys, logs, and metrics, then redeploys it. This teaches the Render loop of build, deploy, observe, improve, and redeploy.

## Workshop account model

Attendees should use their own Render accounts for the workshop. Render provides temporary shared LLM keys through a shared link and revokes them after the workshop. Attendees may not have prior services; that is acceptable because the agent can inspect the services they build during the workshop.

## Seeded target service

The Blueprint should include a small seeded target service that deploys easily, runs on its own, and emits inspectable operational signals. The workshop should not spend much teaching time on the target itself; it exists so the ops agent has meaningful Render services, logs, deploys, and metrics to inspect.

## Seeded target behavior

The seeded target should produce deterministic, low-risk signals. It should stay healthy by default, log heartbeat and warning-style messages, expose a controlled slow or memory-light endpoint, and expose a controlled failing endpoint that returns `500` with a clear log message. It should not crash or restart by default.

## Blueprint service shape

The workshop should use one repo and one Blueprint. The core Blueprint should create two web services: `ops-agent`, which attendees build and run, and `ops-target`, a mostly prebuilt seeded target for inspection.

## Agent memory

Durable agent memory should live in Postgres, not on disk. Memory should include run history and finding memory: a `runs` record for each agent execution and `findings` records keyed by stable fingerprints so the agent can avoid repeating already-seen findings.

## Memory deployment

Postgres memory can be part of the main workshop path if the Blueprint automates most of the wiring. The Blueprint should provision Postgres, wire `DATABASE_URL` into `ops-agent` with `fromDatabase`, and run migrations with `preDeployCommand`. This teaches Render's database wiring and pre-deploy lifecycle without making attendees perform manual database setup.

## Room extension split

Postgres memory belongs in the main 60-minute room path. Cron scheduling remains the take-home extension that turns the manual ops agent into the autonomous ops agent.

## Initial Blueprint resources

The initial Blueprint should provision `ops-agent`, `ops-target`, and Postgres from the start. `ops-agent` may ignore `DATABASE_URL` until the memory segment, but the database should already exist so attendees do not wait on mid-workshop database provisioning.

## Room success state

Attendees should leave the room with a live Render Blueprint stack they own: an `ops-agent` web service, an `ops-target` web service, and Postgres-backed run and finding memory. They can manually trigger the agent to inspect their Render services, correlate deploys, logs, and metrics, and avoid repeating already-seen findings. Cron scheduling is the take-home step that turns it into the autonomous ops agent.

## Workflows boundary

The main workshop path should not require Render Workflows because Workflows are covered in another conference session and are not yet supported by Blueprints. Workflows can be mentioned as a take-home or bonus direction for moving the analysis step into a durable, retryable Workflow task.

## Take-home branch

The repo can include a take-home branch for post-room extensions. The main branch should stay focused on the room path. The take-home branch can add cron scheduling, optional Workflow-based analysis, and personal diagnostic setup guidance.

## Take-home extension order

The take-home path should progress from Workflow-backed analysis to cron scheduling to personal diagnostic setup. `ops-agent` should remain the control plane for auth, orchestration, memory, and result storage. In the take-home branch, `ops-agent` can start a Render Workflow task for durable analysis, and the cron job can call `ops-agent` on a schedule to trigger that Workflow-backed analysis.

## Language tracks

The workshop can support both TypeScript and Python, but the live room should facilitate one language path. TypeScript is the primary facilitated path because the current brief, Hono server, TUI, Anthropic examples, and diagnostic-agent reference are TypeScript-shaped. Python should be a parallel self-serve repo with the same architecture, Blueprint shape, seeded target behavior, memory schema, and workshop steps. Each repo should deploy only its own stack; do not put both language variants in one Blueprint.
