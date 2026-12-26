// What is wrong with some settings, in the words the page says it in.
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Alert, idsOf, WHEN, type When } from "../src/alerts.ts";
import { areThereProblems, isThereAProblemIn, problemsOf } from "../src/problems.ts";
import { DEFAULT_ALERTS, DEFAULTS, NEW_TOPIC, type Settings, type Topic } from "../src/settings.ts";

const IDS = new Set(["ada", "website", "secret-1"]);
const NO_WORD = "Pick one of the words below.";
const NO_TOPIC = "Fill in a topic.";
const BAD_TOPIC = "Use only letters, numbers, - and _, up to 64.";

function topicWith(changes: Partial<Topic>): Topic {
  return { ...NEW_TOPIC, topic: "garden", ...changes };
}

function problemsWith(changes: Partial<Settings>) {
  return problemsOf({ ...DEFAULTS, topics: [topicWith({})], ...changes }, IDS);
}

function problemsWithAlert(changes: Partial<Alert>) {
  const alert: Alert = { when: "task-commented", importance: "normal", ...changes };
  return problemsWith({ topics: [topicWith({ alerts: [alert] })] }).topics[0]!.alerts[0];
}

test("the first settings only lack a topic", () => {
  const problems = problemsOf(DEFAULTS, IDS);
  assert.deepEqual(problems, { topics: [{ topic: NO_TOPIC, alerts: [{}, {}, {}] }] });
  assert.ok(areThereProblems(problems));
  assert.ok(!areThereProblems(problemsWith({})));
});

test("a problem in one alert is a problem", () => {
  assert.ok(areThereProblems(problemsWith({ topics: [topicWith({ alerts: [...DEFAULT_ALERTS, { when: "run-failed", message: "{oops}", importance: "low" }] })] })));
});

test("a problem in another topic is a problem, and is told apart", () => {
  const alerts: Alert[] = [{ when: "run-failed", message: "{oops}", importance: "low" }];
  const problems = problemsWith({ topics: [topicWith({}), topicWith({ name: "Team", topic: "team", alerts }), topicWith({ topic: "" })] });
  assert.ok(areThereProblems(problems));
  assert.deepEqual(problems.topics.map(isThereAProblemIn), [false, true, true]);
  assert.deepEqual(problems.topics[1]?.alerts, [{ message: `There is no {oops}. ${NO_WORD}` }]);
  assert.deepEqual(problems.topics[2]?.topic, NO_TOPIC);
});

for (const topic of ["garden-42_x", "x".repeat(64)]) {
  test(`"${topic}" is a topic`, () => {
    assert.equal(problemsWith({ topics: [topicWith({ topic })] }).topics[0]?.topic, undefined);
  });
}

for (const topic of ["my garden", "garden/42", "gärten", "x".repeat(65)]) {
  test(`"${topic}" is not a topic`, () => {
    assert.equal(problemsWith({ topics: [topicWith({ topic })] }).topics[0]?.topic, BAD_TOPIC);
  });
}

test("two topics cannot have the same ntfy topic, and both are told", () => {
  const { topics } = problemsWith({ topics: [topicWith({ name: "Gui" }), topicWith({ name: "Team", topic: "team" }), topicWith({ name: "" })] });
  assert.deepEqual(topics.map(({ topic }) => topic), [
    "Another topic has this topic too. Each one needs its own.",
    undefined,
    '"Gui" has this topic too. Each one needs its own.',
  ]);
});

test("a topic is the same as another only when it is written the same", () => {
  const { topics } = problemsWith({ topics: [topicWith({ topic: "Garden" }), topicWith({ topic: "garden" }), topicWith({ topic: "" }), topicWith({ topic: "" })] });
  assert.deepEqual(topics.map(({ topic }) => topic), [undefined, undefined, NO_TOPIC, NO_TOPIC]);
});

test("a server is an address with nothing after its name", () => {
  for (const server of ["https://ntfy.sh", "https://ntfy.sh/", "http://192.168.1.10:8080"]) {
    assert.equal(problemsWith({ server }).server, undefined);
  }
  for (const server of ["", "ntfy.sh", "ftp://ntfy.sh", "https://ntfy.sh/garden", "https://my server"]) {
    assert.equal(problemsWith({ server }).server, "Write an address such as https://ntfy.example.com.");
  }
});

test("the seconds between alerts are a number from 0", () => {
  assert.equal(problemsWith({ secondsBetweenAlerts: 0 }).secondsBetweenAlerts, undefined);
  assert.equal(problemsWith({ secondsBetweenAlerts: -1 }).secondsBetweenAlerts, "Write 0 or more.");
  assert.equal(problemsWith({ secondsBetweenAlerts: NaN }).secondsBetweenAlerts, "Write 0 or more.");
});

test("agents, projects and secrets have to exist", () => {
  assert.deepEqual(problemsWithAlert({ onlyFor: "ada" }), {});
  assert.deepEqual(problemsWithAlert({ onlyFor: "website" }), {});
  assert.deepEqual(problemsWithAlert({ onlyFor: "bob" }), { onlyFor: "This agent or project is gone. Pick another." });

  assert.equal(problemsWith({ accessToken: { type: "secret_ref", secretId: "secret-1" } }).accessToken, undefined);
  assert.equal(problemsWith({ accessToken: { type: "secret_ref", secretId: "secret-2" } }).accessToken, "This secret is gone. Pick another.");
});

const WRONG_WORDS: Record<string, string> = {
  "{task.titel}": "There is no {task.titel}. Did you mean {task.title}?",
  "{agent_name}": "There is no {agent_name}. Did you mean {agent.name}?",
  "{Agent.Name}": "There is no {Agent.Name}. Did you mean {agent.name}?",
  "{ agent.name }": "There is no { agent.name }. Did you mean {agent.name}?",
  "{agent.name": "There is no {agent.name. Did you mean {agent.name}?",
  "{weather}": `There is no {weather}. ${NO_WORD}`,
  "{}": `There is no {}. ${NO_WORD}`,
  "{": `There is no {. ${NO_WORD}`,
  "{error}": '{error} has nothing to say when "A task gets a comment".',
};

for (const [wrong, expected] of Object.entries(WRONG_WORDS)) {
  test(`"${wrong}" is explained`, () => {
    for (const field of ["title", "message", "link"] as const) {
      assert.deepEqual(problemsWithAlert({ [field]: wrong }), { [field]: expected });
      assert.deepEqual(problemsWithAlert({ [field]: `{agent.name} and ${wrong}` }), { [field]: expected });
    }
  });
}

test("every word an alert offers is taken", () => {
  for (const when of idsOf(WHEN) as When[]) {
    const text = WHEN[when].words.map(word => `{${word}}`).join(" ");
    assert.deepEqual(problemsWithAlert({ when, title: text, message: `${text} } and\nmore`, link: text }), {});
  }
});
