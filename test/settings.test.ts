// What the settings page refuses to save, and what it says about it.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import manifest, { WORDS } from "../src/manifest.ts";

interface Field {
  pattern?: string;
  required?: string[];
  properties: Record<string, Field>;
  items: Field;
}

const form = manifest.instanceConfigSchema as unknown as Field;
const { topic, alerts, server, accessToken } = form.properties as Record<string, Field>;
const { title, message, openLink, otherTopic } = alerts!.items.properties as Record<string, Field>;

const REAL_WORDS = "agent.name, agent.id, task.title, task.id, task.status, project.name, goal.title, company.name, company.key, comment.text, error";

/** What the page shows under a field: Paperclip words it, and lets empty fields through. */
function errorOf(field: Field | undefined, value: string): string | null {
  const pattern = field?.pattern ?? "";
  const matches = [new RegExp(pattern), new RegExp(pattern, "u")].map(expression => expression.test(value));   // the page's way, and the server's
  assert.equal(matches[0], matches[1]);
  return matches[0] ? null : `Must match pattern: ${pattern}`;
}

function assertRefused(field: Field | undefined, value: string, explanation: string): void {
  const error = errorOf(field, value) ?? "";
  assert.ok(error.startsWith(`Must match pattern: ${explanation}|`), `"${value}" gives "${error}"`);
}

test("a topic and one whole alert are all that has to be filled in", () => {
  assert.deepEqual(form.required, ["topic"]);
  assert.deepEqual(alerts!.items.required, ["when", "importance"]);
});

for (const word of WORDS) {
  test(`{${word}} is taken in a title, a message and a link`, () => {
    for (const field of [title, message, openLink]) {
      assert.equal(errorOf(field, `{${word}}`), null);
      assert.equal(errorOf(field, `Before {${word}}{${word}} } and\nafter`), null);
    }
  });
}

test("a misspelled word is refused, and the error lists the real ones", () => {
  for (const wrong of ["{agent.nme}", "{agent_name}", "{agent}", "{Agent.name}", "{ agent.name }", "{agent.name", "{{agent.name}}", "{}", "{"]) {
    for (const field of [title, message, openLink]) {
      assertRefused(field, wrong, `only these words in braces: ${REAL_WORDS}`);
      assertRefused(field, `{agent.name} and ${wrong}`, `only these words in braces: ${REAL_WORDS}`);
    }
  }
});

test("a topic that ntfy would not take is refused", () => {
  for (const field of [topic, otherTopic]) {
    assert.equal(errorOf(field, "garden-42_x"), null);
    assert.equal(errorOf(field, "x".repeat(64)), null);
    for (const wrong of ["my garden", "garden/42", "gärten", "x".repeat(65)]) {
      assertRefused(field, wrong, "only letters, digits, - and _, up to 64");
    }
  }
});

test("a server is an address with nothing after its name", () => {
  for (const right of ["https://ntfy.sh", "https://ntfy.sh/", "http://192.168.1.10:8080", ""]) {
    assert.equal(errorOf(server, right), null);
  }
  for (const wrong of ["ntfy.sh", "ftp://ntfy.sh", "https://ntfy.sh/garden"]) {
    assertRefused(server, wrong, "an address such as https://ntfy.example.com");
  }
});

test("an access token is a secret, and never the token itself", () => {
  assert.equal(errorOf(accessToken, "0c0f1c9e-2f0a-4b6e-9d55-0a1b2c3d4e5f"), null);
  assert.equal(errorOf(accessToken, ""), null);
  assertRefused(accessToken, "tk_not_a_secret", "a secret from the list, or a new one made with the + button");
});

test("the page can show every pattern", () => {
  const longestShown = 512;
  for (const field of [topic, server, accessToken, title, message, openLink, otherTopic]) {
    assert.ok(field!.pattern!.length <= longestShown);
  }
});

test("the manifest has the package's version, and imports nothing", async () => {
  const { version } = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(manifest.version, version);

  const source = await readFile(new URL("../src/manifest.ts", import.meta.url), "utf8");
  assert.deepEqual(source.match(/^import (?!type).*/gm), null);
});
