// What each magic word becomes, for every kind of event.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { WHEN, type When, type Word, WORDS } from "../src/alerts.ts";
import type { Values } from "../src/words.ts";
import { ADA, approval, BOB, budget, comment, goal, handOver, type Happened, move, PERSON, project, run, taskCreated } from "./events.ts";
import { Ntfy, Paperclip } from "./stand-ins.ts";

interface Case {
  when: When;
  happened: Happened;
  values: Partial<Values>;
}

const ADA_WORDS = { "agent.name": "Ada", "agent.id": "ada" };
const BOB_WORDS = { "agent.name": "Bob", "agent.id": "bob" };
const TASK_WORDS = { "task.title": "Fix the login page", "task.id": "ACM-12", "task.status": "in progress", "project.name": "Website" };

const CASES: Record<string, Case> = {
  "a chat has the agent, the chat's title and what was written": {
    when: "agent-writes",
    happened: comment(ADA, "chat"),
    values: { ...ADA_WORDS, "task.title": "Chat with Ada", "task.status": "in progress", "comment.text": "Shall I start?" },
  },
  "a comment has its whole text, as it was written": {
    when: "task-commented",
    happened: comment(ADA, "task"),
    values: { ...ADA_WORDS, ...TASK_WORDS, "comment.text": "Found it: the form shows {error} & stops." },
  },
  "a comment that is gone has its first words": {
    when: "task-commented",
    happened: comment(ADA, "task", { commentId: "deleted", bodySnippet: "Found it" }),
    values: { ...ADA_WORDS, ...TASK_WORDS, "comment.text": "Found it" },
  },
  "a person's comment has no agent": {
    when: "task-commented",
    happened: comment(PERSON, "task", { bodySnippet: "Found it" }),
    values: { ...TASK_WORDS, "comment.text": "Found it: the form shows {error} & stops." },
  },
  "a new task has the agent it is for": {
    when: "task-created",
    happened: taskCreated(BOB, "task"),
    values: { ...ADA_WORDS, ...TASK_WORDS },
  },
  "a new task for nobody has no agent": {
    when: "task-created",
    happened: taskCreated(BOB, "persons-task"),
    values: { "task.title": "Pick a colour", "task.id": "ACM-14", "task.status": "in review" },
  },
  "a task that moves has its new status, and the agent whose task it is": {
    when: "task-moved",
    happened: move(BOB, "task", "in_progress", "in_review"),
    values: { ...ADA_WORDS, ...TASK_WORDS, "task.status": "in review" },
  },
  "a task handed over has the agent it was with": {
    when: "agent-waits",
    happened: handOver(ADA, "persons-task", "ada", null),
    values: { ...ADA_WORDS, "task.title": "Pick a colour", "task.id": "ACM-14", "task.status": "in review" },
  },
  "an unassigned task that an agent moves has that agent": {
    when: "task-finished",
    happened: move(BOB, "persons-task", "in_review", "done"),
    values: { ...BOB_WORDS, "task.title": "Pick a colour", "task.id": "ACM-14", "task.status": "done" },
  },
  "an approval has the agent that asks, and the task it is about": {
    when: "agent-asks-approval",
    happened: approval(BOB, ["task"]),
    values: { ...BOB_WORDS, ...TASK_WORDS },
  },
  "an approval about no task has the agent only": {
    when: "agent-asks-approval",
    happened: approval(BOB),
    values: BOB_WORDS,
  },
  "a failed run has its error": {
    when: "run-failed",
    happened: run("agent.run.failed", "task", { error: "Process exited with code 1" }),
    values: { ...ADA_WORDS, ...TASK_WORDS, "error": "Process exited with code 1" },
  },
  "a run on no task has the agent only": {
    when: "run-started",
    happened: run("agent.run.started", null),
    values: ADA_WORDS,
  },
  "an agent's budget has the agent": {
    when: "budget-low",
    happened: budget("agent", "bob"),
    values: BOB_WORDS,
  },
  "a project's budget has the project": {
    when: "budget-out",
    happened: budget("project", "website", null),
    values: { "project.name": "Website" },
  },
  "the company's budget has the company only": {
    when: "budget-low",
    happened: budget("company", "company-1"),
    values: {},
  },
  "a goal has its title, and the agent that changed it": {
    when: "goal-changed",
    happened: goal("goal.updated", ADA),
    values: { ...ADA_WORDS, "goal.title": "Open the shop" },
  },
  "a project has its name": {
    when: "project-created",
    happened: project("project.created"),
    values: { "project.name": "Website" },
  },
};

let ntfy: Ntfy;

before(() => (ntfy = new Ntfy()).start());
beforeEach(() => { ntfy.requests.length = 0; });
after(() => ntfy.stop());

function everyWord(values: Partial<Values>): string {
  const everyValue: Partial<Values> = { "company.name": "Acme & Sons", "company.key": "ACM", ...values };
  return WORDS.map(word => `${word}: <${everyValue[word] ?? ""}>`).join("\n");
}

for (const [what, { when, happened, values }] of Object.entries(CASES)) {
  test(what, async () => {
    const paperclip = await Paperclip.withPlugin({
      topic: "garden",
      server: ntfy.address,
      alerts: [{ when, message: WORDS.map(word => `${word}: <{${word}}>`).join("\n"), importance: "normal" }],
    });
    const expected = everyWord(values);

    await paperclip.happens(happened);
    assert.deepEqual(ntfy.texts, [{ message: expected }]);
  });

  test(`${what}, and the page offers those words`, () => {
    const offered: readonly Word[] = WHEN[when].words;
    for (const word of Object.keys(values) as Word[]) assert.ok(offered.includes(word), word);
  });
}
