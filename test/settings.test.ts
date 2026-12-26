// What Paperclip lets through when settings are saved, which has to be what the page lets through,
// and how the settings saved before there were topics are read.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Ajv } from "ajv";
import formats from "ajv-formats";
import { type Alert, IMPORTANCE, idsOf, WHEN, WORDS } from "../src/alerts.ts";
import manifest from "../src/manifest.ts";
import { areThereProblems, problemsOf } from "../src/problems.ts";
import { DEFAULT_ALERTS, DEFAULTS, NEW_TOPIC, type Saved, settingsFrom, toSave } from "../src/settings.ts";

interface Field {
  pattern?: string;
  enum?: string[];
  required?: string[];
  properties: Record<string, Field>;
  items: Field;
}

const form = manifest.instanceConfigSchema as unknown as Field;
const { topics, topic, server, alerts: alertsBefore } = form.properties as Record<string, Field>;
const alert = topics!.items.properties.alerts!.items;

function takes(field: Field | undefined, value: string): boolean {
  return new RegExp(field!.pattern!, "u").test(value);
}

/** Paperclip's own check of what is saved: the same library, and the same view of a secret. */
function paperclipTakes(settings: object): boolean {
  const ajv = new Ajv({ allErrors: true });
  formats.default(ajv);
  ajv.addFormat("secret-ref", { validate: () => true });
  const { accessToken, ...others } = settings as Saved;
  return Boolean(ajv.compile(form)({ ...others, ...(accessToken && { accessToken: accessToken.secretId }) }));
}

const FIRST: Alert = { when: "agent-writes", title: "{agent.name}", message: "wrote to you", importance: "normal" };
const FAILED: Alert = { when: "run-failed", onlyFor: "ada", title: "{agent.name} failed", message: "{error}", link: "https://paperclip.example/{task.id}", importance: "high" };
const DONE: Alert = { when: "task-finished", message: "Done", importance: "low" };
const BUDGET: Alert = { when: "budget-out", importance: "urgent" };

test("a topic, and what an alert is about and how important, are all that is needed", () => {
  assert.deepEqual(topics!.items.required, ["topic"]);
  assert.deepEqual(alert.required, ["when", "importance"]);
  assert.deepEqual(alert.properties.when!.enum, idsOf(WHEN));
  assert.deepEqual(alert.properties.importance!.enum, idsOf(IMPORTANCE));
});

test("words are taken when they are spelled right", () => {
  for (const field of ["title", "message", "link"]) {
    for (const word of WORDS) assert.ok(takes(alert.properties[field], `Before {${word}}{${word}} } and\nafter`));
    for (const wrong of ["{agent.nme}", "{agentxname}", "{ agent.name }", "{agent.name", "{{agent.name}}", "{}"]) {
      assert.ok(!takes(alert.properties[field], `{agent.name} and ${wrong}`), wrong);
    }
  }
});

test("topics and servers are taken when ntfy would take them", () => {
  for (const field of [topics!.items.properties.topic, topic, alertsBefore!.items.properties.topic]) {
    assert.ok(takes(field, "garden-42_x"));
    assert.ok(!takes(field, "my garden"));
  }
  assert.ok(takes(server, "http://192.168.1.10:8080/"));
  assert.ok(!takes(server, "https://ntfy.sh/garden"));
});

test("Paperclip takes the topics, and the settings as they were saved before there were topics", () => {
  const secret = { type: "secret_ref", secretId: "secret-1" };
  assert.ok(paperclipTakes({ topics: [{ topic: "garden" }] }));
  assert.ok(paperclipTakes({ topics: [{ name: "Gui", topic: "garden", alerts: [FIRST, FAILED] }, { topic: "greenhouse", alerts: [] }], accessToken: secret }));
  assert.ok(paperclipTakes({ topic: "garden" }));
  assert.ok(paperclipTakes({ topic: "garden", alerts: [FIRST, { ...FAILED, topic: "greenhouse" }], secondsBetweenAlerts: 0 }));
});

test("Paperclip refuses what the page would not let through", () => {
  assert.ok(!paperclipTakes({}), "nothing to alert");
  assert.ok(!paperclipTakes({ topics: [] }), "no topic");
  assert.ok(!paperclipTakes({ topics: [{ name: "Gui" }] }), "no ntfy topic");
  assert.ok(!paperclipTakes({ topics: [{ topic: "my garden" }] }));
  assert.ok(!paperclipTakes({ topics: [{ topic: "garden", alerts: [{ ...FIRST, message: "{oops}" }] }] }));
  assert.ok(!paperclipTakes({ topics: [{ topic: "garden", alerts: [{ when: "run-failed" }] }] }), "no importance");
  assert.ok(!paperclipTakes({ topic: "garden", topics: [{ topic: "garden" }] }), "both ways at once");
  assert.ok(!paperclipTakes({ topic: "garden", alerts: [{ ...FIRST, topic: "my garden" }] }));
});

test("what the page saves is what Paperclip takes", () => {
  const settings = settingsFrom({ topics: [{ name: "Gui", topic: "garden" }, { name: "", topic: "greenhouse", alerts: [FAILED, BUDGET] }], accessToken: { type: "secret_ref", secretId: "secret-1" } });
  assert.ok(paperclipTakes(toSave(settings)));
  assert.ok(paperclipTakes(toSave(settingsFrom({ topic: "garden", alerts: [FAILED, { ...DONE, topic: "greenhouse" }] }))));
});

test("what was left out is filled in", () => {
  assert.deepEqual(settingsFrom(null), DEFAULTS);
  assert.deepEqual(settingsFrom({}), DEFAULTS);
  assert.deepEqual(settingsFrom({ topic: "garden", server: "" }), { ...DEFAULTS, topics: [{ ...NEW_TOPIC, topic: "garden" }] });
  assert.deepEqual(settingsFrom({ topics: [{ topic: "garden" }] }), { ...DEFAULTS, topics: [{ name: "", topic: "garden", alerts: DEFAULT_ALERTS }] });
  assert.deepEqual(settingsFrom({ topics: [{ topic: "garden", alerts: [] }] }).topics[0]?.alerts, []);
  assert.deepEqual(settingsFrom({ topics: [] }), DEFAULTS);
});

test("what is empty is not saved", () => {
  const settings = settingsFrom({ topics: [{ name: "", topic: "garden", alerts: [{ when: "run-failed", title: "", message: "{error}", importance: "high" }] }] });
  const { accessToken, ...others } = settings;
  assert.deepEqual(toSave(settings), { ...others, topics: [{ topic: "garden", alerts: [{ when: "run-failed", message: "{error}", importance: "high" }] }] });
});

test("the manifest has the package's version", async () => {
  const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, version);
});

// What was saved before there were topics has to go on working, with nobody saving it again.

const OTHERS = { server: "http://192.168.1.10:8080", accessToken: { type: "secret_ref", secretId: "secret-1" }, secondsBetweenAlerts: 5, alertWhenAPersonMovesTasks: true } as const;

test("a main topic with no alerts of its own saved is the first topic, with the first alerts", () => {
  assert.deepEqual(settingsFrom({ topic: "garden" }).topics, [{ name: "", topic: "garden", alerts: DEFAULT_ALERTS }]);
});

test("alerts that have no topic of their own are in the first topic, in the order they were", () => {
  const { topics } = settingsFrom({ topic: "garden", alerts: [FAILED, FIRST, DONE] });
  assert.deepEqual(topics, [{ name: "", topic: "garden", alerts: [FAILED, FIRST, DONE] }]);
});

test("an alert with a topic of its own moves to a topic for it, after the first, in the order they are first named", () => {
  const { topics } = settingsFrom({
    topic: "garden",
    alerts: [
      { ...FAILED, topic: "greenhouse" },
      FIRST,
      { ...DONE, topic: "shed" },
      { ...BUDGET, topic: "greenhouse" },
      { ...DONE, topic: "shed" },
    ],
  });
  assert.deepEqual(topics, [
    { name: "", topic: "garden", alerts: [FIRST] },
    { name: "greenhouse", topic: "greenhouse", alerts: [FAILED, BUDGET] },
    { name: "shed", topic: "shed", alerts: [DONE, DONE] },
  ]);
});

test("an alert that names the main topic, or an empty one, stays in the first topic", () => {
  const { topics } = settingsFrom({ topic: "garden", alerts: [{ ...FAILED, topic: "garden" }, { ...DONE, topic: "" }, FIRST] });
  assert.deepEqual(topics, [{ name: "", topic: "garden", alerts: [FAILED, DONE, FIRST] }]);
});

test("the first topic is there, with no alerts, when all of them name other topics", () => {
  const { topics } = settingsFrom({ topic: "garden", alerts: [{ ...FAILED, topic: "greenhouse" }] });
  assert.deepEqual(topics, [{ name: "", topic: "garden", alerts: [] }, { name: "greenhouse", topic: "greenhouse", alerts: [FAILED] }]);
});

test("no alerts saved is no alerts, and not the first three", () => {
  assert.deepEqual(settingsFrom({ topic: "garden", alerts: [] }).topics, [{ name: "", topic: "garden", alerts: [] }]);
});

test("the other settings are the same as they were", () => {
  const { topics, ...others } = settingsFrom({ topic: "garden", alerts: [FIRST, { ...DONE, topic: "shed" }], ...OTHERS });
  assert.deepEqual(others, OTHERS);
  assert.equal(topics.length, 2);
});

test("the topics read from older settings never share a topic, so the page has no problem with them", () => {
  const settings = settingsFrom({ topic: "garden", alerts: [{ ...FAILED, topic: "greenhouse" }, { ...DONE, topic: "garden" }, { ...DONE, topic: "shed" }, { ...DONE, topic: "greenhouse" }], ...OTHERS });
  assert.ok(!areThereProblems(problemsOf(settings, new Set(["ada", "secret-1"]))));
});

test("saving what was read gives the same topics when it is read again", () => {
  const before: Saved = { topic: "garden", alerts: [{ ...FAILED, topic: "greenhouse" }, FIRST, { ...DONE, topic: "shed" }, { ...BUDGET, topic: "garden" }], ...OTHERS };
  const settings = settingsFrom(before);
  const saved = toSave(settings);
  assert.deepEqual(settingsFrom(saved), settings);
  assert.deepEqual(toSave(settingsFrom(saved)), saved);
  assert.ok(!("topic" in saved) && !("alerts" in saved));
});

test("when it is saved both ways, the topics are what counts", () => {
  const { topics } = settingsFrom({ topic: "garden", alerts: [FIRST], topics: [{ topic: "greenhouse", alerts: [DONE] }] });
  assert.deepEqual(topics, [{ name: "", topic: "greenhouse", alerts: [DONE] }]);
});
