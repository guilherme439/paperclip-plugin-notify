// What an alert can be made of. The ids are what gets saved, so changing one
// breaks the alerts people have. The labels can change freely.

const AGENT = ["agent.name", "agent.id"] as const;
const TASK = ["task.title", "task.id", "task.status", "project.name"] as const;
const COMPANY = ["company.name", "company.key"] as const;

export const WORDS = [...AGENT, ...TASK, "goal.title", ...COMPANY, "comment.text", "error"] as const;

export type Word = (typeof WORDS)[number];

interface Kind {
  group: string;
  label: string;
  words: readonly Word[];
}

/** What can set an alert off, and the magic words that mean something then. */
export const WHEN = {
  "agent-writes": { group: "Needs you", label: "An agent writes in a chat", words: [...AGENT, "comment.text", "task.title", "task.status", ...COMPANY] },
  "agent-waits": { group: "Needs you", label: "An agent waits for an answer", words: [...AGENT, ...TASK, ...COMPANY] },
  "agent-blocked": { group: "Needs you", label: "An agent is blocked", words: [...AGENT, ...TASK, ...COMPANY] },
  "agent-asks-approval": { group: "Needs you", label: "An agent asks for approval", words: [...AGENT, ...TASK, ...COMPANY] },

  "task-created": { group: "Tasks", label: "A task is created", words: [...AGENT, ...TASK, ...COMPANY] },
  "task-finished": { group: "Tasks", label: "A task is finished", words: [...AGENT, ...TASK, ...COMPANY] },
  "task-moved": { group: "Tasks", label: "A task changes status", words: [...AGENT, ...TASK, ...COMPANY] },
  "task-commented": { group: "Tasks", label: "A task gets a comment", words: [...AGENT, ...TASK, "comment.text", ...COMPANY] },

  "run-started": { group: "Runs", label: "A run starts", words: [...AGENT, ...TASK, ...COMPANY] },
  "run-finished": { group: "Runs", label: "A run finishes", words: [...AGENT, ...TASK, ...COMPANY] },
  "run-failed": { group: "Runs", label: "A run fails", words: [...AGENT, ...TASK, "error", ...COMPANY] },

  "budget-low": { group: "Budgets", label: "A budget runs low", words: [...AGENT, "project.name", ...COMPANY] },
  "budget-out": { group: "Budgets", label: "A budget runs out", words: [...AGENT, "project.name", ...COMPANY] },

  "goal-created": { group: "Goals and projects", label: "A goal is created", words: [...AGENT, "goal.title", ...COMPANY] },
  "goal-changed": { group: "Goals and projects", label: "A goal changes", words: [...AGENT, "goal.title", ...COMPANY] },
  "project-created": { group: "Goals and projects", label: "A project is created", words: [...AGENT, "project.name", ...COMPANY] },
  "project-changed": { group: "Goals and projects", label: "A project changes", words: [...AGENT, "project.name", ...COMPANY] },
} satisfies Record<string, Kind>;

export const IMPORTANCE = {
  urgent: "Urgent",
  high: "High",
  normal: "Normal",
  low: "Low",
  lowest: "Lowest",
};

export type When = keyof typeof WHEN;
export type Importance = keyof typeof IMPORTANCE;

export interface Alert {
  when: When;
  /** The id of an agent or a project. */
  onlyFor?: string;
  title?: string;
  message?: string;
  link?: string;
  importance: Importance;
  topic?: string;
}

export function idsOf<Id extends string>(choices: Record<Id, unknown>): Id[] {
  return Object.keys(choices) as Id[];
}
