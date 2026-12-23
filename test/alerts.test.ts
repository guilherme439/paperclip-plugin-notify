// What reaches ntfy once a trigger goes off, and what is held back.
import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import type { Alert, Importance, Settings } from "../src/settings.ts";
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

async function paperclipWith(settings: Partial<Settings>): Promise<Paperclip> {
  return Paperclip.withPlugin({ topic: "garden", server: ntfy.address, ...settings });
}

const onComment = (alert: Partial<Alert> = {}): Alert => ({ when: "A task gets a comment", message: "New comment", importance: "Normal", ...alert });
const onBlocked = (alert: Partial<Alert> = {}): Alert => ({ when: "An agent is blocked", message: "Blocked", importance: "Normal", ...alert });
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
  const paperclip = await paperclipWith({ alerts: [onComment(), { ...onComment(), when: "A run fails" }] });
  await paperclip.happens(comment(ADA, "private-task"));
  await paperclip.happens(run("agent.run.failed", "private-task", { error: "It has a name in it" }));
  assert.deepEqual(ntfy.requests, []);
});

test("fields that were emptied count as left out", async () => {
  const paperclip = await paperclipWith({
    accessToken: "" as never,
    alerts: [onComment({ about: "", title: "", message: "", openLink: "", otherTopic: "" })],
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
  const openLink = "https://paperclip.example/{company.key}/issues/{task.id}?from={company.name}&about={task.title}";
  const paperclip = await paperclipWith({ alerts: [onComment({ openLink })] });
  await paperclip.happens(comment(ADA, "task"));
  assert.equal(ntfy.requests[0]?.body.click, "https://paperclip.example/ACM/issues/ACM-12?from=Acme%20%26%20Sons&about=Fix%20the%20login%20page");
});

const PRIORITIES: Record<Importance, number> = { Urgent: 5, High: 4, Normal: 3, Low: 2, Lowest: 1 };

for (const [importance, priority] of Object.entries(PRIORITIES)) {
  test(`${importance} is ntfy's priority ${priority}`, async () => {
    const paperclip = await paperclipWith({ alerts: [onComment({ importance: importance as Importance })] });
    await paperclip.happens(comment(ADA, "task"));
    assert.equal(ntfy.requests[0]?.body.priority, priority);
  });
}

for (const about of ["Ada", " ada ", "Website", "website"]) {
  test(`an alert only for "${about}" is for what is about it`, async () => {
    const paperclip = await paperclipWith({ alerts: [onComment({ about })], secondsBetweenAlerts: 0 });
    await paperclip.happens(comment(ADA, "task"));
    await paperclip.happens(comment(BOB, "bobs-task"));
    assert.equal(ntfy.requests.length, 1);
  });
}

test("an alert only for a project is also for what people do in it, and one for an agent is not", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment({ about: "Website", message: "project" }), onComment({ about: "Ada", message: "agent" })] });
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
  const paperclip = await paperclipWith({ alerts: [onComment(), onBlocked({ otherTopic: "greenhouse" })] });
  await paperclip.happens(comment(ADA, "task"));
  await paperclip.happens(comment(BOB, "bobs-task"));
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  assert.deepEqual(topics(), ["garden", "garden", "greenhouse"]);
});

test("what no agent is behind is not held back", async () => {
  const onGoal: Alert = { when: "A goal is created", message: "New goal", importance: "Normal" };
  const onBudget: Alert = { when: "A budget runs low", message: "Low budget", importance: "Normal" };
  const paperclip = await paperclipWith({ alerts: [onGoal, onBudget] });
  await paperclip.happens(goal("goal.created"));
  await paperclip.happens(budget("company", "company-1"));
  assert.deepEqual(messages(), ["New goal", "Low budget"]);
});

test("a more important alert does not wait, and a less important one does after it", async () => {
  const paperclip = await paperclipWith({ alerts: [onComment(), onBlocked({ importance: "High" })] });
  await paperclip.happens(comment(ADA, "task"));
  await paperclip.happens(move(ADA, "task", "in_progress", "blocked"));
  await paperclip.happens(comment(ADA, "task"));
  assert.deepEqual(messages(), ["New comment", "Blocked"]);
});

test("of the alerts about one event, the most important is sent, once to each topic", async () => {
  const onAnyMove: Alert = { when: "A task changes status", message: "Moved", importance: "Low" };
  const paperclip = await paperclipWith({ alerts: [onAnyMove, onBlocked(), onBlocked({ otherTopic: "greenhouse" })] });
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
  const paperclip = await paperclipWith({ alerts: [onComment(), onComment({ otherTopic: "greenhouse" })] });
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
