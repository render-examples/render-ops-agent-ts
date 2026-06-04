import type { AgentEvent, RunLoopResult } from "./loop.js";
import {
  completeRun,
  createRun,
  loadRecentFindings,
  type Queryable,
  upsertFindings,
} from "./memory.js";

export interface RunAgentWithMemoryInput {
  db: Queryable | null;
  prompt: string;
  runLoop(prompt: string, memoryContext: string): Promise<RunLoopResult>;
  onEvent?: (event: AgentEvent) => void;
}

function formatMemoryContext(
  findings: Awaited<ReturnType<typeof loadRecentFindings>>,
): string {
  if (findings.length === 0) return "Recent findings: none";

  return [
    "Recent findings:",
    ...findings.map(
      (finding) =>
        `- [${finding.severity}] ${finding.title} (${finding.serviceId}, last seen ${finding.lastSeen}): ${finding.detail}`,
    ),
  ].join("\n");
}

export async function runAgentWithMemory(
  input: RunAgentWithMemoryInput,
): Promise<RunLoopResult> {
  if (!input.db) {
    return input.runLoop(input.prompt, formatMemoryContext([]));
  }

  const runId = await createRun(input.db);

  try {
    const recentFindings = await loadRecentFindings(input.db);
    const result = await input.runLoop(
      input.prompt,
      formatMemoryContext(recentFindings),
    );

    await upsertFindings(input.db, runId, result.findings ?? []);
    await completeRun(input.db, runId, "completed", result.summary);

    return result;
  } catch (error) {
    const summary =
      error instanceof Error ? error.message : "Agent run failed unexpectedly.";
    await completeRun(input.db, runId, "failed", summary);
    throw error;
  }
}
