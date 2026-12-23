// Paperclip's events, with what a real one says that the plugin reads.
import type { PluginEventType } from "@paperclipai/plugin-sdk";
import type { Details } from "../src/happening.ts";

export interface Happened {
  eventType: PluginEventType;
  actorType: "agent" | "user" | "system";
  entityType: string;
  entityId: string;
  payload: Details;
}

type Actor = Pick<Happened, "actorType"> & { payload: Pick<Details, "agentId"> };

export const ADA: Actor = { actorType: "agent", payload: { agentId: "ada" } };
export const BOB: Actor = { actorType: "agent", payload: { agentId: "bob" } };
export const PERSON: Actor = { actorType: "user", payload: { agentId: null } };
export const PAPERCLIP: Actor = { actorType: "system", payload: { agentId: null } };

function by(actor: Actor, eventType: PluginEventType, entityType: string, entityId: string, details: Details = {}): Happened {
  return { eventType, actorType: actor.actorType, entityType, entityId, payload: { ...actor.payload, ...details } };
}

export function comment(actor: Actor, issue: string, details: Details = {}): Happened {
  return by(actor, "issue.comment.created", "issue", issue, { commentId: `${issue}-comment`, bodySnippet: "First words", ...details });
}

export function receipt(issue: string): Happened {
  return by(PAPERCLIP, "issue.comment.created", "issue", issue, { commentId: "receipt", origin: "fast_response" });
}

export function taskCreated(actor: Actor, issue: string): Happened {
  return by(actor, "issue.created", "issue", issue, { status: "todo" });
}

/** A change made through the API, by a person or an agent. */
export function edit(actor: Actor, issue: string, details: Details): Happened {
  return by(actor, "issue.updated", "issue", issue, details);
}

export function move(actor: Actor, issue: string, from: string, to: string): Happened {
  return edit(actor, issue, { status: to, changes: { status: { from, to } }, _previous: { status: from } });
}

export function handOver(actor: Actor, issue: string, fromAgent: string, toAgent: string | null): Happened {
  const changes = { status: { from: "in_progress", to: "in_review" }, assigneeAgentId: { from: fromAgent, to: toAgent } };
  return edit(actor, issue, { status: "in_review", changes });
}

export function run(eventType: PluginEventType, issueId: string | null, details: Details = {}): Happened {
  return by(ADA, eventType, "heartbeat_run", "run-1", { issueId, error: null, ...details });
}

export function approval(actor: Actor, issueIds?: string[]): Happened {
  return by(actor, "approval.created", "approval", "approval-1", { issueIds });
}

/** Paperclip warns of a budget first, and names an approval once it stops the work. */
export function budget(scopeType: "company" | "agent" | "project", scopeId: string, approvalId?: string | null): Happened {
  const details = approvalId === undefined ? {} : { approvalId };
  return by(PAPERCLIP, "budget.incident.opened", "budget_incident", "incident-1", { scopeType, scopeId, ...details });
}

export function goal(eventType: PluginEventType, actor: Actor = PERSON): Happened {
  return by(actor, eventType, "goal", "goal-1");
}

export function project(eventType: PluginEventType, actor: Actor = PERSON): Happened {
  return by(actor, eventType, "project", "website");
}
