import { type EventType, type Happening, newStatus, TASK_MOVED } from "./happening.ts";
import type { Settings, When } from "./settings.ts";

interface Trigger {
  events: EventType[];
  happened(happening: Happening, settings: Settings): boolean;
}

const COMMENT_WRITTEN: EventType[] = ["issue.comment.created"];
const BUDGET_CROSSED: EventType[] = ["budget.incident.opened"];

/** Which of Paperclip's events make each trigger go off. */
export const TRIGGERS: Record<When, Trigger> = {
  "An agent writes in a chat": {
    events: COMMENT_WRITTEN,
    happened: happening => isChat(happening) && isByAgent(happening) && !isReceipt(happening),
  },
  "An agent waits for an answer": {
    events: TASK_MOVED,
    happened: (happening, settings) => wasLeft(happening, "in_review", settings) && !isWithAnotherAgent(happening),
  },
  "An agent is blocked": {
    events: TASK_MOVED,
    happened: (happening, settings) => wasLeft(happening, "blocked", settings),
  },
  "An agent asks for approval": {
    events: ["approval.created"],
    happened: isByAgent,
  },

  "A task is created": {
    events: ["issue.created"],
    happened: isTask,
  },
  "A task is finished": {
    events: TASK_MOVED,
    happened: happening => isTask(happening) && newStatus(happening) === "done",
  },
  "A task changes status": {
    events: TASK_MOVED,
    happened: happening => isTask(happening) && newStatus(happening) !== null,
  },
  "A task gets a comment": {
    events: COMMENT_WRITTEN,
    happened: happening => isTask(happening) && !isReceipt(happening),
  },

  "A run starts": { events: ["agent.run.started"], happened: always },
  "A run finishes": { events: ["agent.run.finished"], happened: always },
  "A run fails": { events: ["agent.run.failed"], happened: always },

  "A budget runs low": { events: BUDGET_CROSSED, happened: happening => !stopsTheWork(happening) },
  "A budget runs out": { events: BUDGET_CROSSED, happened: stopsTheWork },

  "A goal is created": { events: ["goal.created"], happened: always },
  "A goal changes": { events: ["goal.updated"], happened: always },
  "A project is created": { events: ["project.created"], happened: always },
  "A project changes": { events: ["project.updated"], happened: always },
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
