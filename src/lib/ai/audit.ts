import "server-only";

import { randomUUID } from "node:crypto";

import { db } from "@/lib/db";
import { agentAuditEvents } from "@/lib/db/schema";

export async function writeAgentAuditEvent(input: {
  requestId: string;
  actorUserId: string | null;
  eventType: "request" | "tool" | "response" | "error";
  outcome: string;
  toolName?: string;
  durationMs?: number;
  metadata?: Record<string, string | number | boolean>;
}) {
  await db.insert(agentAuditEvents).values({
    id: randomUUID(),
    requestId: input.requestId,
    actorUserId: input.actorUserId,
    eventType: input.eventType,
    toolName: input.toolName ?? null,
    outcome: input.outcome,
    durationMs: input.durationMs ?? null,
    metadata: input.metadata ?? {},
  }).run();
}
