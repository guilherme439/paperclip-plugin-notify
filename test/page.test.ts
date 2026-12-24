// The settings page as Paperclip loads it, which is the built one: what a person does on it, and what gets saved.
import "./browser.ts";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { DEFAULTS, type Settings } from "../src/settings.ts";

const BUILT = new URL("../dist/ui/index.js", import.meta.url).href;
const { SettingsPage }: typeof import("../src/ui/index.tsx") = await import(BUILT);

const CONTEXT = { companyId: "company-1", companyPrefix: "ACM", projectId: null, entityId: null, entityType: null, userId: null };
const SAVED: Partial<Settings> = { ...DEFAULTS, topic: "garden", accessToken: { type: "secret_ref", secretId: "secret-1" } };
const TYPO = "There is no {agent.nme}. Did you mean {agent.name}?";

interface Answers {
  saved?: Partial<Settings> | null;
  onSave?: Response;
  onLoad?: Response;
}

/** Opens the page on a Paperclip that answers this, and gives what is posted to it. */
async function openPage({ saved = SAVED, onSave = Response.json({}), onLoad }: Answers = {}): Promise<unknown[]> {
  const lists: Record<string, object[]> = {
    agents: [{ id: "ada", name: "Ada" }, { id: "bob", name: "Bob" }],
    projects: [{ id: "website", name: "Website" }],
    secrets: [
      { id: "secret-1", name: "ntfy token", scope: "company", status: "active" },
      { id: "secret-2", name: "old token", scope: "company", status: "archived" },
      { id: "secret-3", name: "somebody's token", scope: "user", status: "active" },
    ],
  };
  const posted: unknown[] = [];

  globalThis.fetch = async (address, request) => {
    if (request?.body) {
      posted.push([address, JSON.parse(request.body as string)]);
      return onSave;
    }
    if (address === "/api/plugins/paperclip-plugin-notify/config?companyId=company-1") return onLoad ?? Response.json(saved && { configJson: saved });
    return Response.json(lists[String(address).replace("/api/companies/company-1/", "")]);
  };

  render(createElement(SettingsPage, { context: CONTEXT }));
  await waitFor(() => assert.ok(!screen.queryByText("Loading")));
  return posted;
}

function saving(settings: Partial<Settings>): unknown[] {
  return [["/api/plugins/paperclip-plugin-notify/config", { companyId: "company-1", configJson: settings }]];
}

function type(field: HTMLElement, value: string): void {
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value } });
}

const alertsShown = () => [...document.querySelectorAll<HTMLElement>(".notify-alert")];
const inAlert = (index: number) => within(alertsShown()[index]!);
const topic = () => screen.getAllByLabelText<HTMLInputElement>("Topic")[0]!;
const saveButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
const hasFocus = (field: HTMLElement) => document.activeElement === field;
const optionsOf = (field: HTMLElement) => [...(field as HTMLSelectElement).options].map(({ text }) => text);

afterEach(cleanup);

test("somebody new fills in a topic, and gets the first alerts", async () => {
  const posted = await openPage({ saved: null });
  const { accessToken, ...others } = DEFAULTS;
  const expected = saving({ ...others, topic: "garden" });

  type(topic(), "garden");
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, expected);
  assert.ok(saveButton().disabled);
});

test("without a topic nothing is saved, and the person is taken to it", async () => {
  const posted = await openPage({ saved: null });
  assert.ok(!screen.queryByText("Fill in a topic."));

  fireEvent.click(saveButton());
  assert.ok(screen.getByText("Fill in a topic."));
  assert.ok(hasFocus(topic()));
  assert.deepEqual(posted, []);
});

test("a typo is pointed out once the field is left, and stays until it is right", async () => {
  await openPage();
  const message = inAlert(0).getByLabelText("Message");
  const problem = () => message.parentElement!.querySelector(".notify-problem")?.textContent;

  type(message, "{agent.nme}");
  assert.equal(problem(), undefined);
  fireEvent.blur(message);
  assert.equal(problem(), TYPO);

  type(message, "{agent.nam}");
  assert.equal(problem(), "There is no {agent.nam}. Did you mean {agent.name}?");
  type(message, "{agent.name}");
  assert.equal(problem(), undefined);
});

test("an alert with a typo is not saved, and opens to show it", async () => {
  const posted = await openPage({ saved: { ...SAVED, alerts: [...DEFAULTS.alerts, { when: "run-failed", title: "{agent.nme}", importance: "high" }] } });
  type(topic(), "greenhouse");
  assert.deepEqual(alertsShown().map(alert => (alert as HTMLDetailsElement).open), [false, false, false, false]);

  fireEvent.click(saveButton());
  assert.deepEqual(alertsShown().map(alert => (alert as HTMLDetailsElement).open), [false, false, false, true]);
  assert.ok(hasFocus(inAlert(3).getByLabelText("Title")));
  assert.deepEqual(posted, []);
});

test("an alert is for an agent or a project from the list", async () => {
  const posted = await openPage();
  const onlyFor = inAlert(0).getByLabelText("Only for");
  const expected = saving({ ...SAVED, alerts: DEFAULTS.alerts.map((alert, index) => (index === 0 ? { ...alert, onlyFor: "website" } : alert)) });
  assert.deepEqual(optionsOf(onlyFor), ["Every agent and project", "Ada", "Bob", "Website"]);

  fireEvent.change(onlyFor, { target: { value: "website" } });
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, expected);
});

test("a word goes where the person was typing", async () => {
  await openPage();
  const title = inAlert(0).getByLabelText<HTMLInputElement>("Title");
  const message = inAlert(0).getByLabelText<HTMLTextAreaElement>("Message");

  type(title, "From  today");
  title.setSelectionRange(5, 5);
  fireEvent.select(title);
  fireEvent.click(inAlert(0).getByRole("button", { name: "{agent.name}" }));
  assert.equal(title.value, "From {agent.name} today");
  assert.equal(message.value, "wrote to you");
});

test("the words are those of what the alert is about", async () => {
  await openPage();
  const offered = () => within(inAlert(0).getByRole("group", { name: "Words to insert" })).getAllByRole("button").map(({ textContent }) => textContent);
  assert.ok(offered().includes("{comment.text}"));

  fireEvent.change(inAlert(0).getByLabelText("When"), { target: { value: "budget-low" } });
  assert.deepEqual(offered(), ["{agent.name}", "{agent.id}", "{project.name}", "{company.name}", "{company.key}"]);
});

test("alerts are added open, and removed", async () => {
  const posted = await openPage();
  fireEvent.click(screen.getByRole("button", { name: "Add an alert" }));
  assert.equal(alertsShown().length, 4);
  assert.ok((alertsShown()[3] as HTMLDetailsElement).open);

  for (const index of [3, 0, 0]) fireEvent.click(inAlert(index).getByRole("button", { name: "Remove", hidden: true }));
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, saving({ ...SAVED, alerts: [DEFAULTS.alerts[2]!] }));
});

test("the other settings are saved as they were filled in", async () => {
  const posted = await openPage();
  const { accessToken, ...others } = SAVED;
  const expected = saving({ ...others, server: "http://192.168.1.10:8080", secondsBetweenAlerts: 0, alertWhenAPersonMovesTasks: true });
  assert.deepEqual(optionsOf(screen.getByLabelText("Access token")), ["None", "ntfy token"]);

  type(screen.getByLabelText("Server"), "http://192.168.1.10:8080");
  type(screen.getByLabelText("Seconds between alerts about the same agent"), "0");
  fireEvent.change(screen.getByLabelText("Access token"), { target: { value: "" } });
  fireEvent.click(screen.getByLabelText("Also alert when a person moves the task"));
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, expected);
});

test("when Paperclip refuses, the page says why and keeps what was typed", async () => {
  await openPage({ onSave: Response.json({ error: "Only an admin can do this" }, { status: 403 }) });
  type(topic(), "greenhouse");
  fireEvent.click(saveButton());
  assert.equal((await screen.findByRole("alert")).textContent, "Not saved. Only an admin can do this");
  assert.equal(topic().value, "greenhouse");
  assert.ok(!saveButton().disabled);
});

test("when the settings cannot be read, the page says so in place of the form", async () => {
  await openPage({ onLoad: new Response("Bad gateway", { status: 502 }) });
  assert.equal(screen.getByRole("alert").textContent, "The settings did not load. Paperclip answered 502.");
  assert.ok(!screen.queryByRole("button"));
});
