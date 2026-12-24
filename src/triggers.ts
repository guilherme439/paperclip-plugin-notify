import type { When } from "./alerts.ts";
import { type EventType, type Happening, newStatus, TASK_MOVED } from "./happening.ts";
import type { Settings } from "./settings.ts";

interface Trigger {
  events: EventType[];
  happened(happening: Happening, settings: Settings): boolean;
}

const COMMENT_WRITTEN: EventType[] = ["issue.comment.created"];
const BUDGET_CROSSED: EventType[] = ["budget.incident.opened"];

/** Which of Paperclip's events make each trigger go off. */
export const TRIGGERS: Record<When, Trigger> = {
  "agent-writes": {
    events: COMMENT_WRITTEN,
    happened: happening => isChat(happening) && isByAgent(happening) && !isReceipt(happening),
  },
  "agent-waits": {
    events: TASK_MOVED,
    happened: (happening, settings) => wasLeft(happening, "in_review", settings) && !isWithAnotherAgent(happening),
  },
  "agent-blocked": {
    events: TASK_MOVED,
    happened: (happening, settings) => wasLeft(happening, "blocked", settings),
  },
  "agent-asks-approval": {
    events: ["approval.created"],
    happened: isByAgent,
  },

  "task-created": {
    events: ["issue.created"],
    happened: isTask,
  },
  "task-finished": {
    events: TASK_MOVED,
    happened: happening => isTask(happening) && newStatus(happening) === "done",
  },
  "task-moved": {
    events: TASK_MOVED,
    happened: happening => isTask(happening) && newStatus(happening) !== null,
  },
  "task-commented": {
    events: COMMENT_WRITTEN,
    happened: happening => isTask(happening) && !isReceipt(happening),
  },

  "run-started": { events: ["agent.run.started"], happened: always },
  "run-finished": { events: ["agent.run.finished"], happened: always },
  "run-failed": { events: ["agent.run.failed"], happened: always },

  "budget-low": { events: BUDGET_CROSSED, happened: happening => !stopsTheWork(happening) },
  "budget-out": { events: BUDGET_CROSSED, happened: stopsTheWork },

  "goal-created": { events: ["goal.created"], happened: always },
  "goal-changed": { events: ["goal.updated"], happened: always },
  "project-created": { events: ["project.created"], happened: always },
  "project-changed": { events: ["project.updated"], happened: always },
};

function always(): boolean {
  return true;
}

function isChat({ task }: Happening): boolean {
  return task?.scope === "chat";
}

function isTask({ task }: Happening): boolean {
  return task !== null && task.scope !== "chat";
}

function isByAgent({ event }: Happening): boolean {
  return event.actorType === "agent";
}

/** Whether it is Paperclip's own "on it", posted before the agent has read anything. */
function isReceipt({ event }: Happening): boolean {
  return event.payload.origin === "fast_response";
}

/** Whether a task was left in a status. A person who did it knows already, so it counts only if the settings say so. */
function wasLeft(happening: Happening, status: string, { alertWhenAPersonMovesTasks }: Settings): boolean {
  const counts = alertWhenAPersonMovesTasks || happening.event.actorType !== "user";
  return counts && isTask(happening) && newStatus(happening) === status;
}

/** Whether the task was handed to another agent, so that the answer is not up to a person. */
function isWithAnotherAgent({ task, agent }: Happening): boolean {
  return Boolean(task?.assigneeAgentId && task.assigneeAgentId !== agent?.id);
}

/** Paperclip only says so by naming the approval that lets the work go on, even when there is none. */
function stopsTheWork({ event }: Happening): boolean {
  return "approvalId" in event.payload;
}
