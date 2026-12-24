// What Paperclip lets through when settings are saved, which has to be what the page lets through.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { IMPORTANCE, idsOf, WHEN, WORDS } from "../src/alerts.ts";
import manifest from "../src/manifest.ts";
import { DEFAULTS, settingsFrom, toSave } from "../src/settings.ts";

interface Field {
  pattern?: string;
  enum?: string[];
  required?: string[];
  properties: Record<string, Field>;
  items: Field;
}

const form = manifest.instanceConfigSchema as unknown as Field;
const { topic, alerts, server } = form.properties as Record<string, Field>;
const alert = alerts!.items;

function takes(field: Field | undefined, value: string): boolean {
  return new RegExp(field!.pattern!, "u").test(value);
}

test("a topic, and what an alert is about and how important, are all that is needed", () => {
  assert.deepEqual(form.required, ["topic"]);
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
  for (const field of [topic, alert.properties.topic]) {
    assert.ok(takes(field, "garden-42_x"));
    assert.ok(!takes(field, "my garden"));
  }
  assert.ok(takes(server, "http://192.168.1.10:8080/"));
  assert.ok(!takes(server, "https://ntfy.sh/garden"));
});

test("what was left out is filled in", () => {
  assert.deepEqual(settingsFrom(null), DEFAULTS);
  assert.deepEqual(settingsFrom({ topic: "garden", server: "" }), { ...DEFAULTS, topic: "garden" });
  assert.deepEqual(settingsFrom({ alerts: [] }).alerts, []);
});

test("what is empty is not saved", () => {
  const settings = settingsFrom({ topic: "garden", alerts: [{ when: "run-failed", title: "", message: "{error}", topic: "", importance: "high" }] });
  const { accessToken, ...others } = settings;
  assert.deepEqual(toSave(settings), { ...others, alerts: [{ when: "run-failed", message: "{error}", importance: "high" }] });
});

test("the manifest has the package's version", async () => {
  const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, version);
});
