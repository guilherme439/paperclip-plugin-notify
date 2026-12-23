// What makes each trigger go off, and what does not.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { TRIGGERS } from "../src/manifest.ts";
import type { Settings, When } from "../src/settings.ts";
import {
  ADA, approval, BOB, budget, comment, edit, goal, handOver, type Happened, move, PAPERCLIP, PERSON, project, receipt, run, taskCreated,
} from "./events.ts";
import { Ntfy, Paperclip } from "./stand-ins.ts";

interface Expected {
  goesOff: Record<string, Happened>;
  staysQuiet: Record<string, Happened>;
}

const EXPECTED: Record<When, Expected> = {
  "An agent writes in a chat": {
    goesOff: {
      "an agent writes in its chat": comment(ADA, "chat"),
    },
    staysQuiet: {
      "a person writes in the chat": comment(PERSON, "chat"),
      "Paperclip says that the message arrived": receipt("chat"),
      "an agent comments on a task": comment(ADA, "task"),
    },
  },
  "An agent waits for an answer": {
    goesOff: {
      "an agent puts its task in review": move(ADA, "task", "in_progress", "in_review"),
      "Paperclip puts it there": edit(PAPERCLIP, "task", { fromStatus: "in_progress", toStatus: "in_review" }),
      "an agent hands it to a person": handOver(ADA, "persons-task", "ada", null),
    },
    staysQuiet: {
      "a person puts the task in review": move(PERSON, "task", "in_progress", "in_review"),
      "an agent hands it to another agent": handOver(ADA, "bobs-task", "ada", "bob"),
      "a task in review is edited": edit(ADA, "task", { status: "in_review", changes: {} }),
      "a chat goes back to waiting": edit(PAPERCLIP, "chat", { status: "in_review" }),
      "a task is blocked": move(ADA, "task", "in_progress", "blocked"),
    },
  },
  "An agent is blocked": {
    goesOff: {
      "an agent blocks its task": move(ADA, "task", "in_progress", "blocked"),
      "Paperclip blocks it": edit(PAPERCLIP, "task", { status: "blocked", previousStatus: "in_progress" }),
    },
    staysQuiet: {
      "a person blocks the task": move(PERSON, "task", "in_progress", "blocked"),
      "a blocked task is edited": edit(ADA, "task", { status: "blocked", changes: {} }),
      "a task is put in review": move(ADA, "task", "in_progress", "in_review"),
    },
  },
  "An agent asks for approval": {
    goesOff: {
      "an agent asks": approval(ADA),
      "an agent asks, about a task": approval(ADA, ["task"]),
    },
    staysQuiet: {
      "a person asks": approval(PERSON),
    },
  },

  "A task is created": {
    goesOff: {
      "a person creates one": taskCreated(PERSON, "task"),
      "an agent creates one": taskCreated(BOB, "persons-task"),
    },
    staysQuiet: {
      "a chat is created": taskCreated(PERSON, "chat"),
      "a task is edited": edit(PERSON, "task", { changes: {} }),
    },
  },
  "A task is finished": {
    goesOff: {
      "an agent finishes it": move(ADA, "task", "in_progress", "done"),
      "a person finishes it": move(PERSON, "task", "in_review", "done"),
    },
    staysQuiet: {
      "a finished task is edited": edit(PERSON, "task", { status: "done", changes: {} }),
      "a task is cancelled": move(PERSON, "task", "in_progress", "cancelled"),
    },
  },
  "A task changes status": {
    goesOff: {
      "it is changed through the API": edit(PERSON, "task", { status: "todo", changes: { status: { from: "backlog", to: "todo" } } }),
      "Paperclip decides it": edit(PAPERCLIP, "task", { fromStatus: "in_progress", toStatus: "done", changes: { assigneeAgentId: { from: "ada" } } }),
      "Paperclip recovers it": edit(PAPERCLIP, "task", { status: "todo", previousStatus: "blocked" }),
      "a comment reopens it": edit(PERSON, "task", { status: "todo" }),
      "another plugin changes it": edit(PAPERCLIP, "task", { patch: { status: "todo" }, _previous: { status: "backlog" } }),
      "an agent takes it": { ...edit(ADA, "task", { status: "in_progress", _previous: { status: "todo" } }), eventType: "issue.checked_out" },
    },
    staysQuiet: {
      "only its title changes": edit(PERSON, "task", { changes: {} }),
      "it is given the status it has": edit(PERSON, "task", { status: "todo", changes: {}, _previous: {} }),
      "another plugin gives it the status it has": edit(PAPERCLIP, "task", { patch: { status: "todo" }, _previous: { status: "todo" } }),
      "Paperclip decides to leave it": edit(PAPERCLIP, "task", { fromStatus: "todo", toStatus: "todo" }),
      "a chat changes status": edit(PAPERCLIP, "chat", { status: "in_review" }),
    },
  },
  "A task gets a comment": {
    goesOff: {
      "an agent comments": comment(ADA, "task"),
      "a person comments": comment(PERSON, "task"),
    },
    staysQuiet: {
      "Paperclip says that a comment arrived": receipt("task"),
      "an agent writes in a chat": comment(ADA, "chat"),
    },
  },

  "A run starts": {
    goesOff: {
      "a run starts on a task": run("agent.run.started", "task"),
      "a run starts on nothing": run("agent.run.started", null),
    },
    staysQuiet: {
      "a run finishes": run("agent.run.finished", "task"),
      "a run is cancelled": run("agent.run.cancelled", "task"),
    },
  },
  "A run finishes": {
    goesOff: {
      "a run finishes": run("agent.run.finished", "task"),
    },
    staysQuiet: {
      "a run fails": run("agent.run.failed", "task"),
      "a run is cancelled": run("agent.run.cancelled", "task"),
    },
  },
  "A run fails": {
    goesOff: {
      "a run fails": run("agent.run.failed", "task", { error: "Process exited with code 1" }),
    },
    staysQuiet: {
      "a run finishes": run("agent.run.finished", "task"),
      "a run is cancelled": run("agent.run.cancelled", "task"),
    },
  },

  "A budget runs low": {
    goesOff: {
      "an agent's budget crosses its warning": budget("agent", "ada"),
      "the company's does": budget("company", "company-1"),
    },
    staysQuiet: {
      "a budget stops the work": budget("agent", "ada", "approval-1"),
    },
  },
  "A budget runs out": {
    goesOff: {
      "a budget stops the work until somebody approves": budget("agent", "ada", "approval-1"),
      "a budget stops the work": budget("project", "website", null),
    },
    staysQuiet: {
      "a budget crosses its warning": budget("agent", "ada"),
    },
  },

  "A goal is created": {
    goesOff: { "a goal is created": goal("goal.created") },
    staysQuiet: { "a goal changes": goal("goal.updated") },
  },
  "A goal changes": {
    goesOff: { "a goal changes": goal("goal.updated") },
    staysQuiet: { "a goal is created": goal("goal.created") },
  },
  "A project is created": {
    goesOff: { "a project is created": project("project.created") },
    staysQuiet: { "a project changes": project("project.updated") },
  },
  "A project changes": {
    goesOff: { "a project changes": project("project.updated") },
    staysQuiet: { "a project is created": project("project.created") },
  },
};

let ntfy: Ntfy;

before(() => (ntfy = new Ntfy()).start());
beforeEach(() => { ntfy.requests.length = 0; });
after(() => ntfy.stop());

async function paperclipThatAlerts(when: When, settings: Partial<Settings> = {}): Promise<Paperclip> {
  return Paperclip.withPlugin({
    topic: "garden",
    server: ntfy.address,
    alerts: [{ when, message: "It happened", importance: "Normal" }],
    ...settings,
  });
}

for (const when of TRIGGERS) {
  for (const [what, happened] of Object.entries(EXPECTED[when].goesOff)) {
    test(`"${when}" goes off when ${what}`, async () => {
      const paperclip = await paperclipThatAlerts(when);
      await paperclip.happens(happened);
      assert.deepEqual(ntfy.texts, [{ message: "It happened" }]);
      assert.deepEqual(paperclip.errors, []);
    });
  }

  for (const [what, happened] of Object.entries(EXPECTED[when].staysQuiet)) {
    test(`"${when}" stays quiet when ${what}`, async () => {
      const paperclip = await paperclipThatAlerts(when);
      await paperclip.happens(happened);
      assert.deepEqual(ntfy.requests, []);
      assert.deepEqual(paperclip.errors, []);
    });
  }
}

for (const [when, status] of [["An agent waits for an answer", "in_review"], ["An agent is blocked", "blocked"]] as const) {
  test(`"${when}" goes off for what a person does too, if the settings say so`, async () => {
    const paperclip = await paperclipThatAlerts(when, { alertWhenAPersonMovesTasks: true });
    await paperclip.happens(move(PERSON, "task", "in_progress", status));
    assert.deepEqual(ntfy.texts, [{ message: "It happened" }]);
  });
}
