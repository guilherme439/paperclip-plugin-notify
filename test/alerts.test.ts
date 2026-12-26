// What reaches ntfy once a trigger goes off, and what is held back.
import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import type { Alert, Importance } from "../src/alerts.ts";
import { type Saved, settingsFrom, toSave } from "../src/settings.ts";
import { ADA, BOB, budget, comment, goal, move, PERSON, run } from "./events.ts";
import { Ntfy, Paperclip } from "./stand-ins.ts";

let ntfy: Ntfy;

before(() => (ntfy = new Ntfy()).start());
beforeEach(() => {
  ntfy.requests.length = 0;
  ntfy.answer = { status: 200 };
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
});
after(() => ntfy.stop());

/** An alert as the settings saved before there were topics have it, which could name a topic of its own. */
type SavedAlert = Alert & { topic?: string };

async function paperclipWith(settings: Saved): Promise<Paperclip> {
  return Paperclip.withPlugin({ topic: "garden", server: ntfy.address, ...settings });
}

const onComment = (alert: Partial<SavedAlert> = {}): SavedAlert => ({ when: "task-commented", message: "New comment", importance: "normal", ...alert });
const onBlocked = (alert: Partial<SavedAlert> = {}): SavedAlert => ({ when: "agent-blocked", message: "Blocked", importance: "normal", ...alert });
const messages = () => ntfy.texts.map(({ message }) => message);
const topics = () => ntfy.requests.map(({ body }) => body.topic);

test("with only a topic, three alerts work, and say nothing of what was said", async () => {
  const paperclip = await paperclipWith({ secondsBetweenAlerts: 0 });
  const fromAda = { topic: "garden", priority: 3, title: "Ada" };
  const expected = [
    { ...fromAda, message: "wrote to you" },
    { ...fromAda, message: "waits for your answer" },
    { ...fromAda, message: "is blocked" },
  ];

  await paperclip.happens(comment(ADA, "chat"));
  await paperclip.happens(move(ADA, "task", "in_progress", "in_review"));
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(ntfy.requests.map(({ body }) => body), expected);
});

test("an alert is posted as JSON to the server's root, without a token when there is none", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment()] });
  await paperclip.happens(comment(ADA, "task"));

  const [{ method, url, headers } = {}] = ntfy.requests as [Partial<Ntfy["requests"][number]>];
  assert.deepEqual([method, url, headers?.authorization], ["POST", "/", undefined]);
});

test("the access token is the secret's value in that company", async () => {
  const secret = { type: "secret_ref", secretId: "secret-1" } as const;
  const paperclip = await paperclipWith({ accessToken: secret, alerts: [onComment()] });
  await paperclip.happens(comment(ADA, "task"));
  assert.equal(ntfy.requests[0]?.headers.authorization, `Bearer ${JSON.stringify(secret)} of company-1`);
});

test("nothing is sent without a topic, without alerts, or for a company with no settings", async () => {
  const event = comment(ADA, "chat");
  await (await paperclipWith({ topic: undefined })).happens(event);
  await (await paperclipWith({ alerts: [] })).happens(event);
  await (await paperclipWith({})).happens(event, "company-2");
  assert.deepEqual(ntfy.requests, []);
});

test("a task that Paperclip hides from plugins is never alerted", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment(), { ...onComment(), when: "run-failed" }] });
  await paperclip.happens(comment(ADA, "private-task"));
  await paperclip.happens(run("agent.run.failed", "private-task", { error: "It has a name in it" }));
  assert.deepEqual(ntfy.requests, []);
});

test("fields that were emptied count as left out", async () => {
  const paperclip = await paperclipWith({
    accessToken: "" as never,
    alerts: [onComment({ onlyFor: "", title: "", message: "", link: "", topic: "" })],
  });
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(ntfy.requests[0]?.body, { topic: "garden", priority: 3, message: "A task gets a comment" });
});

test("a title or message whose words are all empty is left out", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment({ title: "{agent.name}", message: " {error} " })] });
  await paperclip.happens(comment(PERSON, "task"));
  assert.deepEqual(ntfy.texts, [{ message: "A task gets a comment" }]);
});

test("a long title or message is cut, and never in the middle of a character", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment({ title: "{comment.text}", message: "{comment.text}" })] });
  await paperclip.happens(comment(BOB, "bobs-task"));
  assert.deepEqual(ntfy.texts, [{ title: `${"🌹".repeat(200)}…`, message: `${"🌹".repeat(1000)}…` }]);
});

test("the values in a link are encoded, and the link itself is not", async () => {
  const link = "https://paperclip.example/{company.key}/issues/{task.id}?from={company.name}&about={task.title}";
  const paperclip = await paperclipWith({ alerts: [onComment({ link })] });
  await paperclip.happens(comment(ADA, "task"));
  assert.equal(ntfy.requests[0]?.body.click, "https://paperclip.example/ACM/issues/ACM-12?from=Acme%20%26%20Sons&about=Fix%20the%20login%20page");
});

const PRIORITIES: Record<Importance, number> = { urgent: 5, high: 4, normal: 3, low: 2, lowest: 1 };

for (const [importance, priority] of Object.entries(PRIORITIES)) {
  test(`${importance} is ntfy's priority ${priority}`, async () => {
    const paperclip = await paperclipWith({ alerts: [onComment({ importance: importance as Importance })] });
    await paperclip.happens(comment(ADA, "task"));
    assert.equal(ntfy.requests[0]?.body.priority, priority);
  });
}

for (const onlyFor of ["ada", "website"]) {
  test(`an alert only for "${onlyFor}" is for what is about it`, async () => {
    const paperclip = await paperclipWith({ alerts: [onComment({ onlyFor })], secondsBetweenAlerts: 0 });
    await paperclip.happens(comment(ADA, "task"));
    await paperclip.happens(comment(BOB, "bobs-task"));
    assert.equal(ntfy.requests.length, 1);
  });
}

test("an alert only for a project is also for what people do in it, and one for an agent is not", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment({ onlyFor: "website", message: "project" }), onComment({ onlyFor: "ada", message: "agent" })] });
  await paperclip.happens(comment(PERSON, "task"));
  assert.deepEqual(messages(), ["project"]);
});

test("a burst from one agent is one alert, and later ones are others", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment(), onBlocked()] });
  await paperclip.happens(comment(ADA, "task"));
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  mock.timers.tick(59_999);
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(messages(), ["New comment"]);

  mock.timers.tick(1);
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  assert.deepEqual(messages(), ["New comment", "Blocked"]);
});

test("the wait is the one in the settings, and 0 is none", async () => {
  const patient = await paperclipWith({ alerts: [onComment()], secondsBetweenAlerts: 120 });
  await patient.happens(comment(ADA, "task"));
  mock.timers.tick(119_999);
  await patient.happens(comment(ADA, "task"));
  assert.equal(ntfy.requests.length, 1);

  const eager = await paperclipWith({ alerts: [onComment()], secondsBetweenAlerts: 0 });
  await eager.happens(comment(ADA, "task"));
  await eager.happens(comment(ADA, "task"));
  assert.equal(ntfy.requests.length, 3);
});

test("agents do not hold each other back, and neither do topics", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment(), onBlocked({ topic: "greenhouse" })] });
  await paperclip.happens(comment(ADA, "task"));
  await paperclip.happens(comment(BOB, "bobs-task"));
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  assert.deepEqual(topics(), ["garden", "garden", "greenhouse"]);
});

test("what no agent is behind is not held back", async () => {
  const onGoal: Alert = { when: "goal-created", message: "New goal", importance: "normal" };
  const onBudget: Alert = { when: "budget-low", message: "Low budget", importance: "normal" };
  const paperclip = await paperclipWith({ alerts: [onGoal, onBudget] });
  await paperclip.happens(goal("goal.created"));
  await paperclip.happens(budget("company", "company-1"));
  assert.deepEqual(messages(), ["New goal", "Low budget"]);
});

test("a more important alert does not wait, and a less important one does after it", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment(), onBlocked({ importance: "high" })] });
  await paperclip.happens(comment(ADA, "task"));
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(messages(), ["New comment", "Blocked"]);
});

test("of the alerts about one event, the most important is sent, once to each topic", async () => {
  const onAnyMove: Alert = { when: "task-moved", message: "Moved", importance: "low" };
  const paperclip = await paperclipWith({ alerts: [onAnyMove, onBlocked(), onBlocked({ topic: "greenhouse" })] });
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  assert.deepEqual(messages(), ["Blocked", "Blocked"]);
  assert.deepEqual(topics(), ["garden", "greenhouse"]);
});

test("when ntfy refuses an alert the log says why, and the next one does not wait", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment()] });
  ntfy.answer = { status: 403, body: '{"code":40301,"http":403,"error":"forbidden"}' };
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(paperclip.errors, [`An alert was not sent. ${ntfy.address} refused it: 403 forbidden`]);

  ntfy.answer = { status: 200 };
  await paperclip.happens(comment(ADA, "task"));
  assert.equal(ntfy.requests.length, 2);
  assert.equal(paperclip.errors.length, 1);
});

test("a refused alert does not stop the others about the same event", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment(), onComment({ topic: "greenhouse" })] });
  ntfy.answer = { status: 500 };
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(topics(), ["garden", "greenhouse"]);
  assert.deepEqual(paperclip.errors, Array(2).fill(`An alert was not sent. ${ntfy.address} refused it: 500 Internal Server Error`));
});

test("a server that sends elsewhere has not taken the alert", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment()] });
  ntfy.answer = { status: 301, headers: { location: `${ntfy.address}/elsewhere` } };
  await paperclip.happens(comment(ADA, "task"));
  assert.equal(ntfy.requests.length, 1);
  assert.deepEqual(paperclip.errors, [`An alert was not sent. ${ntfy.address} refused it: 301 Moved Permanently`]);
});

test("when ntfy cannot be reached the log says so", async () => {
  const stopped = new Ntfy();
  await stopped.start();
  const server = stopped.address;
  stopped.stop();

  const paperclip = await paperclipWith({ server, alerts: [onComment()] });
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(paperclip.errors, [`An alert was not sent. ${server} cannot be reached: connect ECONNREFUSED ${server.replace("http://", "")}`]);
});

// Topics: each has the alerts that go to it.

const onBlockedFor = (message: string, importance: Importance = "normal"): Alert => ({ when: "agent-blocked", message, importance });

test("a topic has alerts of its own, which go to its own ntfy topic", async () => {
  const paperclip = await paperclipWith({
    topics: [
      { name: "Gui", topic: "gui", alerts: [onBlockedFor("For Gui")] },
      { name: "Backend team", topic: "backend", alerts: [onBlockedFor("For the team"), onComment()] },
    ],
  });
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  await paperclip.happens(comment(BOB, "bobs-task"));
  assert.deepEqual(ntfy.requests.map(({ body }) => [body.topic, body.message]), [["gui", "For Gui"], ["backend", "For the team"], ["backend", "New comment"]]);
});

test("an event that is for alerts in several topics gives each topic its own notification", async () => {
  const paperclip = await paperclipWith({
    topics: [
      { name: "Gui", topic: "gui", alerts: [onBlockedFor("Blocked", "high")] },
      { name: "Backend team", topic: "backend", alerts: [onBlockedFor("Blocked", "low"), onBlockedFor("Blocked again", "low")] },
      { name: "Nobody", topic: "nobody", alerts: [onComment()] },
    ],
  });
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  assert.deepEqual(ntfy.requests.map(({ body }) => [body.topic, body.priority, body.message]), [["gui", 4, "Blocked"], ["backend", 2, "Blocked"]]);
});

test("the most important alerts go first, whatever the topic", async () => {
  const paperclip = await paperclipWith({
    topics: [{ topic: "gui", alerts: [onBlockedFor("Low", "low")] }, { topic: "backend", alerts: [onBlockedFor("Urgent", "urgent")] }],
  });
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  assert.deepEqual(messages(), ["Urgent", "Low"]);
});

test("the wait between alerts about an agent is for each topic", async () => {
  const paperclip = await paperclipWith({ topics: [{ topic: "gui", alerts: [onComment()] }, { topic: "backend", alerts: [onComment()] }] });
  await paperclip.happens(comment(ADA, "task"));
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(topics(), ["gui", "backend"]);

  mock.timers.tick(60_000);
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(topics(), ["gui", "backend", "gui", "backend"]);
});

test("a topic with no ntfy topic sends nothing, and the others do", async () => {
  const paperclip = await paperclipWith({ topics: [{ name: "Not yet", topic: "", alerts: [onComment()] }, { topic: "backend", alerts: [onComment()] }] });
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(topics(), ["backend"]);
});

test("a topic that was saved with only its ntfy topic has the first three alerts, and one saved with none has none", async () => {
  const paperclip = await paperclipWith({ topics: [{ topic: "gui" }, { topic: "backend", alerts: [] }], secondsBetweenAlerts: 0 });
  await paperclip.happens(comment(ADA, "chat"));
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  assert.deepEqual(ntfy.requests.map(({ body }) => [body.topic, body.message]), [["gui", "wrote to you"], ["gui", "is blocked"]]);
});

test("one topic's alerts only for an agent do not hold back another topic's", async () => {
  const paperclip = await paperclipWith({
    topics: [
      { topic: "gui", alerts: [onComment({ onlyFor: "ada" })] },
      { topic: "backend", alerts: [onComment({ onlyFor: "bob" })] },
    ],
  });
  await paperclip.happens(comment(ADA, "task"));
  await paperclip.happens(comment(BOB, "bobs-task"));
  assert.deepEqual(topics(), ["gui", "backend"]);
});

test("two topics saved with the same ntfy topic are as one list of alerts, which the page does not let happen", async () => {
  const paperclip = await paperclipWith({ topics: [{ topic: "gui", alerts: [onBlockedFor("Low", "low")] }, { topic: "gui", alerts: [onBlockedFor("High", "high")] }] });
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  assert.deepEqual(messages(), ["High"]);
});

// Settings saved before there were topics: what they send is what their topics send.

const BEFORE: Saved = {
  topic: "garden",
  secondsBetweenAlerts: 0,
  alerts: [
    onComment({ message: "A comment" }),
    onBlocked({ importance: "high" }),
    onBlocked({ message: "Blocked, for the greenhouse", topic: "greenhouse" }),
    onComment({ message: "A comment for Bob", onlyFor: "bob", topic: "greenhouse", importance: "low" }),
    onComment({ message: "Same topic as the main one", topic: "garden", importance: "urgent" }),
    { when: "run-failed", title: "{agent.name} failed", message: "{error}", importance: "urgent", topic: "shed" },
    { when: "task-finished", importance: "lowest" },
    { when: "goal-created", message: "New goal", importance: "normal", topic: "" },
  ],
};

const HAPPENINGS = [
  comment(ADA, "task"),
  comment(BOB, "bobs-task"),
  comment(PERSON, "task"),
  move(ADA, "task", "in_progress", "blocked"),
  move(BOB, "bobs-task", "in_progress", "blocked"),
  move(ADA, "task", "in_progress", "done"),
  run("agent.run.failed", "task", { error: "Out of coffee" }),
  goal("goal.created"),
];

async function sentFor(settings: Saved): Promise<string[]> {
  ntfy.requests.length = 0;
  const paperclip = await paperclipWith(settings);
  for (const happening of HAPPENINGS) await paperclip.happens(happening);
  return ntfy.requests.map(({ body }) => JSON.stringify(body)).sort();
}

/** What these settings sent when there were no topics: the output of the version before them, for these same events. */
const EXPECTED_FROM_BEFORE = [
  { topic: "garden", priority: 1, message: "A task is finished" },
  { topic: "garden", priority: 3, message: "A comment" },
  { topic: "garden", priority: 3, message: "A comment" },
  { topic: "garden", priority: 3, message: "A comment" },
  { topic: "garden", priority: 3, message: "New goal" },
  { topic: "garden", priority: 4, message: "Blocked" },
  { topic: "garden", priority: 4, message: "Blocked" },
  { topic: "garden", priority: 5, message: "Same topic as the main one" },
  { topic: "garden", priority: 5, message: "Same topic as the main one" },
  { topic: "garden", priority: 5, message: "Same topic as the main one" },
  { topic: "greenhouse", priority: 2, message: "A comment for Bob" },
  { topic: "greenhouse", priority: 3, message: "Blocked, for the greenhouse" },
  { topic: "greenhouse", priority: 3, message: "Blocked, for the greenhouse" },
  { topic: "shed", priority: 5, title: "Ada failed", message: "Out of coffee" },
].map(notification => JSON.stringify(notification)).sort();

test("settings saved before there were topics send what they always did", async () => {
  assert.deepEqual(await sentFor(BEFORE), EXPECTED_FROM_BEFORE);
});

test("and so do the same settings saved again by the page", async () => {
  const before = await sentFor(BEFORE);
  const saved = toSave(settingsFrom({ ...BEFORE, server: ntfy.address }));
  assert.ok(!("topic" in saved) && !("alerts" in saved));
  assert.deepEqual(await sentFor(saved), before);
});

test("an older alert with a topic of its own is sent to it, and one without goes to the main topic", async () => {
  const paperclip = await paperclipWith({ topic: "garden", alerts: [onComment({ message: "Main" }), onComment({ message: "Own", topic: "greenhouse" })] });
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(ntfy.requests.map(({ body }) => [body.topic, body.message]), [["garden", "Main"], ["greenhouse", "Own"]]);
});
