export interface Queryable {
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: T[] }>;
}

export type RunStatus = "running" | "completed" | "failed";

export interface StoredFinding {
  serviceId: string;
  severity: string;
  title: string;
  detail: string;
  fingerprint: string;
}

export interface RecentFinding extends StoredFinding {
  lastSeen: string;
}

export async function createRun(db: Queryable): Promise<number> {
  const result = await db.query<{ id: string | number }>(
    `
      insert into runs (status)
      values ($1)
      returning id
    `,
    ["running"],
  );

  return Number(result.rows[0]?.id);
}

export async function completeRun(
  db: Queryable,
  runId: number,
  status: RunStatus,
  summary: string,
): Promise<void> {
  await db.query(
    `
      update runs
      set status = $2,
          summary = $3,
          finished_at = now()
      where id = $1
    `,
    [runId, status, summary],
  );
}

export async function loadRecentFindings(
  db: Queryable,
): Promise<RecentFinding[]> {
  const result = await db.query<{
    service_id: string;
    severity: string;
    title: string;
    detail: string;
    fingerprint: string;
    last_seen: string;
  }>(
    `
      select service_id, severity, title, detail, fingerprint, last_seen
      from findings
      where last_seen > now() - interval '7 days'
      order by last_seen desc
      limit 50
    `,
  );

  return result.rows.map((row) => ({
    serviceId: row.service_id,
    severity: row.severity,
    title: row.title,
    detail: row.detail,
    fingerprint: row.fingerprint,
    lastSeen: row.last_seen,
  }));
}

export async function upsertFindings(
  db: Queryable,
  runId: number,
  findings: StoredFinding[],
): Promise<void> {
  for (const finding of findings) {
    await db.query(
      `
        insert into findings (
          run_id,
          service_id,
          severity,
          title,
          detail,
          fingerprint
        )
        values ($1, $2, $3, $4, $5, $6)
        on conflict (fingerprint)
        do update set
          run_id = excluded.run_id,
          severity = excluded.severity,
          title = excluded.title,
          detail = excluded.detail,
          last_seen = now()
      `,
      [
        runId,
        finding.serviceId,
        finding.severity,
        finding.title,
        finding.detail,
        finding.fingerprint,
      ],
    );
  }
}
