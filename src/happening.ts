import type { Agent, Goal, Issue, PluginContext, PluginEvent, Project } from "@paperclipai/plugin-sdk";

export type EventType = PluginEvent["eventType"];

/** The events that can say a task has gone to another status. */
export const TASK_MOVED: EventType[] = ["issue.updated", "issue.checked_out"];

interface Change {
  from?: string | null;
  to?: string | null;
}

/** What Paperclip says about an event, as far as the plugin reads it. */
export interface Details {
  agentId?: string | null;
  issueId?: string | null;
  issueIds?: string[];
  error?: string | null;

  commentId?: string;
  bodySnippet?: string;
  origin?: string;

  status?: string;
  fromStatus?: string;
  toStatus?: string;
  previousStatus?: string;
  changes?: { status?: Change; assigneeAgentId?: Change };
  patch?: { status?: string };
  _previous?: { status?: string };

  scopeType?: "company" | "agent" | "project";
  scopeId?: string;
  approvalId?: string | null;
}

/** An event, with who and what it is about. */
export interface Happening {
  event: PluginEvent<Details>;
  agent: Agent | null;
  task: Issue | null;
  project: Project | null;
  goal: Goal | null;
  /** Paperclip hides the task from plugins, because only some people may see it. */
  isPrivate: boolean;
}

export async function lookUp(ctx: PluginContext, event: PluginEvent<Details>): Promise<Happening> {
  const taskId = taskIdOf(event);
  const task = taskId ? await ctx.issues.get(taskId, event.companyId) : null;

  const agentId = agentIdOf(event, task);
  const projectId = projectIdOf(event, task);
  const goalId = event.entityType === "goal" ? event.entityId : null;
  const [agent, project, goal] = await Promise.all([
    agentId ? ctx.agents.get(agentId, event.companyId) : null,
    projectId ? ctx.projects.get(projectId, event.companyId) : null,
    goalId ? ctx.goals.get(goalId, event.companyId) : null,
  ]);
  return { event, agent, task, project, goal, isPrivate: Boolean(taskId && !task) };
}

/**
 * The status a task has just moved to, if it moved. Paperclip says it in a
 * different way depending on what moved the task, and also names the status of
 * a task that was edited and stayed where it was.
 */
export function newStatus({ event }: Happening): string | null {
  const { changes, patch, _previous, ...details } = event.payload;
  if (!TASK_MOVED.includes(event.eventType)) return null;

  const before = details.fromStatus ?? details.previousStatus ?? changes?.status?.from ?? _previous?.status;
  const after = details.toStatus ?? changes?.status?.to ?? patch?.status ?? (changes ? null : details.status);
  return after && after !== before ? after : null;
}

function taskIdOf({ entityType, entityId, payload }: PluginEvent<Details>): string | null {
  if (entityType === "issue") return entityId ?? null;
  return payload.issueId ?? payload.issueIds?.[0] ?? null;
}

function projectIdOf({ entityType, entityId, payload }: PluginEvent<Details>, task: Issue | null): string | null {
  if (entityType === "project") return entityId ?? null;
  if (payload.scopeType === "project") return payload.scopeId ?? null;
  return task?.projectId ?? null;
}

/** The agent whose budget or task it is, or else the one that acted. */
function agentIdOf(event: PluginEvent<Details>, task: Issue | null): string | null {
  const { scopeType, scopeId, changes, agentId = null } = event.payload;
  if (scopeType === "agent") return scopeId ?? null;
  if (event.eventType === "issue.created") return task?.assigneeAgentId ?? null;
  if (TASK_MOVED.includes(event.eventType)) return changes?.assigneeAgentId?.from ?? task?.assigneeAgentId ?? agentId;
  return agentId;
}
