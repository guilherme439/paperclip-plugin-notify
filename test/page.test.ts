// The settings page as Paperclip loads it, which is the built one: what a person does on it, and what gets saved.
import "./browser.ts";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createElement } from "react";
import { DEFAULT_ALERTS, DEFAULTS, NEW_TOPIC, type Saved, toSave } from "../src/settings.ts";

const BUILT = new URL("../dist/ui/index.js", import.meta.url).href;
const { SettingsPage }: typeof import("../src/ui/index.tsx") = await import(BUILT);

const CONTEXT = { companyId: "company-1", companyPrefix: "ACM", projectId: null, entityId: null, entityType: null, userId: null };
const GARDEN = { ...NEW_TOPIC, topic: "garden" };
const SAVED: Saved = { ...toSave({ ...DEFAULTS, topics: [GARDEN] }), accessToken: { type: "secret_ref", secretId: "secret-1" } };
const TYPO = "There is no {agent.nme}. Did you mean {agent.name}?";

interface Answers {
  saved?: Saved | null;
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

function saving(settings: Saved): unknown[] {
  return [["/api/plugins/paperclip-plugin-notify/config", { companyId: "company-1", configJson: settings }]];
}

function type(field: HTMLElement, value: string): void {
  fireEvent.focus(field);
  fireEvent.change(field, { target: { value } });
}

const alertsShown = () => [...document.querySelectorAll<HTMLElement>(".notify-alert")];
const inAlert = (index: number) => within(alertsShown()[index]!);
const topic = () => screen.getByLabelText<HTMLInputElement>("Topic");
const saveButton = () => screen.getByRole<HTMLButtonElement>("button", { name: "Save" });
const hasFocus = (field: HTMLElement) => document.activeElement === field;
const optionsOf = (field: HTMLElement) => [...(field as HTMLSelectElement).options].map(({ text }) => text);

afterEach(cleanup);

test("somebody new fills in a topic, and gets the first alerts", async () => {
  const posted = await openPage({ saved: null });
  const expected = saving(toSave({ ...DEFAULTS, topics: [GARDEN] }));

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
  const posted = await openPage({ saved: { ...SAVED, topics: [{ topic: "garden", alerts: [...DEFAULT_ALERTS, { when: "run-failed", title: "{agent.nme}", importance: "high" }] }] } });
  type(topic(), "greenhouse");
  assert.deepEqual(alertsShown().map(alert => (alert as HTMLDetailsElement).open), [false, false, false, false]);

  fireEvent.click(saveButton());
  assert.deepEqual(alertsShown().map(alert => (alert as HTMLDetailsElement).open), [false, false, false, true]);
  assert.ok(hasFocus(inAlert(3).getByLabelText("Title")));
  assert.deepEqual(posted, []);
});

const headerOf = (index: number) => alertsShown()[index]!.querySelector("summary")!;
const isOpen = (index: number) => (alertsShown()[index] as HTMLDetailsElement).open;
const done = (index: number) => fireEvent.click(inAlert(index).getByRole("button", { name: "Done" }));

test("Done closes the alert, takes the person to its header, and does not save", async () => {
  const posted = await openPage();
  fireEvent.click(screen.getByRole("button", { name: "Add an alert" }));
  fireEvent.click(screen.getByRole("button", { name: "Add an alert" }));
  const added = { when: "task-finished", title: "{agent.name}", message: "finished {task.title}", importance: "normal" } as const;
  const expected = saving({ ...SAVED, topics: [{ topic: "garden", alerts: [...DEFAULT_ALERTS, { ...added, title: "Ada" }, added] }] });
  assert.deepEqual(alertsShown().map((_, index) => isOpen(index)), [false, false, false, true, true]);

  type(inAlert(3).getByLabelText("Title"), "Ada");
  done(3);
  assert.deepEqual(alertsShown().map((_, index) => isOpen(index)), [false, false, false, false, true]);
  assert.ok(hasFocus(headerOf(3)));
  assert.deepEqual(posted, []);
  assert.ok(!saveButton().disabled);

  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, expected);
});

test("Done leaves an alert with a problem open, shows it, and takes the person to it", async () => {
  const posted = await openPage();
  fireEvent.click(screen.getByRole("button", { name: "Add an alert" }));
  const message = inAlert(3).getByLabelText("Message");
  const problem = () => message.parentElement!.querySelector(".notify-problem")?.textContent;

  type(message, "{agent.nme}");
  assert.equal(problem(), undefined);
  done(3);
  assert.ok(isOpen(3));
  assert.equal(problem(), TYPO);
  assert.ok(hasFocus(message));

  type(message, "{agent.name}");
  assert.equal(problem(), undefined);
  done(3);
  assert.ok(!isOpen(3));
  assert.ok(hasFocus(headerOf(3)));
  assert.deepEqual(posted, []);
});

test("Done shows the problems of its own alert only", async () => {
  await openPage();
  fireEvent.click(screen.getByRole("button", { name: "Add an alert" }));
  fireEvent.click(screen.getByRole("button", { name: "Add an alert" }));
  const problemIn = (index: number) => inAlert(index).getByLabelText("Title").parentElement!.querySelector(".notify-problem")?.textContent;
  for (const index of [3, 4]) type(inAlert(index).getByLabelText("Title"), "{agent.nme}");

  done(4);
  assert.equal(problemIn(4), "There is no {agent.nme}. Did you mean {agent.name}?");
  assert.equal(problemIn(3), undefined);
  assert.ok(isOpen(3) && isOpen(4));
  assert.ok(hasFocus(inAlert(4).getByLabelText("Title")));
});

test("an alert is for an agent or a project from the list", async () => {
  const posted = await openPage();
  const onlyFor = inAlert(0).getByLabelText("Only for");
  const expected = saving({ ...SAVED, topics: [{ topic: "garden", alerts: DEFAULT_ALERTS.map((alert, index) => (index === 0 ? { ...alert, onlyFor: "website" } : alert)) }] });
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
  assert.deepEqual(posted, saving({ ...SAVED, topics: [{ topic: "garden", alerts: [DEFAULT_ALERTS[2]!] }] }));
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

test("beside Save the page says when it differs from what is saved, in place of Saved.", async () => {
  await openPage();
  const message = () => screen.queryAllByRole("status").map(({ textContent }) => textContent);
  assert.deepEqual(message(), []);

  type(topic(), "greenhouse");
  assert.deepEqual(message(), ["Unsaved changes"]);

  type(topic(), "garden");
  assert.deepEqual(message(), []);

  type(topic(), "greenhouse");
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(message(), ["Saved."]);

  type(topic(), "shed");
  assert.deepEqual(message(), ["Unsaved changes"]);

  type(topic(), "greenhouse");
  assert.deepEqual(message(), ["Saved."]);
});

test("a page that was never saved says it is unsaved, and a refused Save keeps saying so", async () => {
  await openPage({ saved: null, onSave: Response.json({ error: "Only an admin can do this" }, { status: 403 }) });
  assert.ok(screen.getByText("Unsaved changes"));

  type(topic(), "greenhouse");
  fireEvent.click(saveButton());
  await screen.findByRole("alert");
  assert.ok(screen.getByText("Unsaved changes"));
  assert.ok(!screen.queryByText("Saved."));
});

test("when the settings cannot be read, the page says so in place of the form", async () => {
  await openPage({ onLoad: new Response("Bad gateway", { status: 502 }) });
  assert.equal(screen.getByRole("alert").textContent, "The settings did not load. Paperclip answered 502.");
  assert.ok(!screen.queryByRole("button"));
});

// Topics

const TEAM = { name: "Backend team", topic: "backend", alerts: [DEFAULT_ALERTS[1]!] };
const SEVERAL: Saved = { ...SAVED, topics: [{ name: "Gui", topic: "garden", alerts: DEFAULT_ALERTS }, TEAM] };

const tabs = () => screen.queryAllByRole("tab");
const tabNames = () => tabs().map(({ textContent }) => textContent);
const openTab = () => tabs().find(tab => tab.getAttribute("aria-selected") === "true");
const tab = (name: string) => tabs().find(each => each.firstElementChild?.textContent === name)!;
const addTopic = () => fireEvent.click(screen.getByRole("button", { name: "Add a topic" }));
const alertLabels = () => alertsShown().map(alert => alert.querySelector("summary > span")?.textContent);

test("one topic is a tab like the others, with a name, and without a topic in the alerts", async () => {
  await openPage();
  assert.equal(tabs().length, 1);
  assert.equal(openTab(), tabs()[0]);
  assert.equal(screen.getByRole("tabpanel").getAttribute("aria-labelledby"), tabs()[0]!.id);
  assert.ok(screen.getByLabelText("Name"));
  assert.ok(!screen.queryByRole("button", { name: "Remove this topic" }), "there is always one topic");
  assert.deepEqual(screen.getAllByLabelText("Topic").length, 1);

  fireEvent.click(alertsShown()[0]!.querySelector("summary")!);
  assert.ok(!inAlert(0).queryByLabelText("Topic"));
  assert.ok(screen.getByRole("button", { name: "Add a topic" }));
});

test("each topic is a tab, with its own alerts, and the first is open", async () => {
  await openPage({ saved: SEVERAL });
  assert.deepEqual(tabNames(), ["Gui", "Backend team"]);
  assert.equal(openTab(), tab("Gui"));
  assert.equal(alertsShown().length, 3);
  assert.equal(topic().value, "garden");
  assert.equal(screen.getByLabelText<HTMLInputElement>("Name").value, "Gui");

  fireEvent.click(tab("Backend team"));
  assert.equal(openTab(), tab("Backend team"));
  assert.equal(alertsShown().length, 1);
  assert.equal(topic().value, "backend");
  assert.equal(screen.getByRole("tabpanel").getAttribute("aria-labelledby"), tab("Backend team").id);
});

const FOLLOWING = 4; // DOCUMENT_POSITION_FOLLOWING

test("a line separates the topic's settings from the shared ones", async () => {
  await openPage();
  const advanced = screen.getByText("Advanced");
  const alone = screen.getByRole("separator");
  assert.ok(screen.getByRole("button", { name: "Add an alert" }).compareDocumentPosition(alone) & FOLLOWING, "after the alerts");
  assert.ok(alone.compareDocumentPosition(advanced) & FOLLOWING, "before Advanced");

  cleanup();
  await openPage({ saved: SEVERAL });
  const line = screen.getByRole("separator");
  const remove = screen.getByRole("button", { name: "Remove this topic" });
  assert.ok(remove.compareDocumentPosition(line) & FOLLOWING, "after Remove this topic");
  assert.ok(line.compareDocumentPosition(screen.getByText("Advanced")) & FOLLOWING, "before Advanced");
});

test("a topic with no name is called by its ntfy topic", async () => {
  await openPage({ saved: { ...SAVED, topics: [{ topic: "garden" }, { name: "Backend team", topic: "backend" }] } });
  assert.deepEqual(tabNames(), ["garden", "Backend team"]);
  assert.equal(screen.getByLabelText<HTMLInputElement>("Name").placeholder, "garden");
});

test("the arrow keys go from one tab to the next", async () => {
  await openPage({ saved: { ...SAVED, topics: [{ topic: "a" }, { topic: "b" }, { topic: "c" }] } });
  fireEvent.keyDown(tab("a"), { key: "ArrowRight" });
  assert.equal(openTab(), tab("b"));
  assert.ok(hasFocus(tab("b")));
  fireEvent.keyDown(tab("b"), { key: "End" });
  assert.equal(openTab(), tab("c"));
  fireEvent.keyDown(tab("c"), { key: "ArrowRight" });
  assert.equal(openTab(), tab("a"));
  fireEvent.keyDown(tab("a"), { key: "ArrowLeft" });
  assert.equal(openTab(), tab("c"));
});

test("a new topic is a tab with the first alerts, and the person starts with its name", async () => {
  await openPage();
  addTopic();
  assert.deepEqual(tabNames(), ["garden", "New topic"]);
  assert.equal(openTab(), tab("New topic"));
  assert.deepEqual(alertLabels(), ["An agent writes in a chat", "An agent waits for an answer", "An agent is blocked"]);
  assert.ok(hasFocus(screen.getByLabelText("Name")));
});

test("what is typed in a new topic is saved, with the other topics and the shared settings, in one go", async () => {
  const posted = await openPage();
  addTopic();
  type(screen.getByLabelText("Name"), "Backend team");
  type(topic(), "backend");
  assert.deepEqual(tabNames(), ["garden", "Backend team"]);

  fireEvent.click(tab("garden"));
  type(screen.getByLabelText("Seconds between alerts about the same agent"), "5");
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, saving({ ...SAVED, secondsBetweenAlerts: 5, topics: [{ topic: "garden", alerts: DEFAULT_ALERTS }, { name: "Backend team", topic: "backend", alerts: DEFAULT_ALERTS }] }));
});

test("the advanced settings are the same in every tab", async () => {
  await openPage({ saved: SEVERAL });
  const server = () => screen.getByLabelText<HTMLInputElement>("Server");
  type(server(), "http://192.168.1.10:8080");
  fireEvent.click(tab("Backend team"));
  assert.equal(server().value, "http://192.168.1.10:8080");
});

test("alerts are added to the open topic", async () => {
  const posted = await openPage({ saved: SEVERAL });
  fireEvent.click(tab("Backend team"));
  fireEvent.click(screen.getByRole("button", { name: "Add an alert" }));
  assert.equal(alertsShown().length, 2);
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  const [[, { configJson }]] = posted as [[string, { configJson: Saved }]];
  assert.deepEqual(configJson.topics?.map(({ alerts }) => alerts?.length), [3, 2]);
});

test("a topic is removed after asking, with its alerts, and one topic is always left", async () => {
  const posted = await openPage({ saved: SEVERAL });
  fireEvent.click(tab("Backend team"));
  fireEvent.click(screen.getByRole("button", { name: "Remove this topic" }));
  assert.ok(screen.getByText('Remove "Backend team" and its alert?'));
  assert.ok(hasFocus(screen.getByRole("button", { name: "Keep" })));
  assert.equal(tabs().length, 2);

  fireEvent.click(screen.getByRole("button", { name: "Keep" }));
  assert.ok(!screen.queryByText(/^Remove "/));
  assert.equal(tabs().length, 2);

  fireEvent.click(tab("Gui"));
  fireEvent.click(screen.getByRole("button", { name: "Remove this topic" }));
  assert.ok(screen.getByText('Remove "Gui" and its 3 alerts?'));
  fireEvent.click(within(screen.getByRole("group", { name: "Remove this topic?" })).getByRole("button", { name: "Remove" }));
  assert.equal(tabs().length, 1);
  assert.equal(topic().value, "backend");
  assert.ok(!screen.queryByRole("button", { name: "Remove this topic" }));

  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, saving({ ...SAVED, topics: [TEAM] }));
});

test("the same ntfy topic in two topics is not saved, and both tabs say so", async () => {
  const posted = await openPage({ saved: SEVERAL });
  fireEvent.click(tab("Backend team"));
  type(topic(), "garden");
  assert.ok(tab("Gui").querySelector(".notify-tab-problem"));

  fireEvent.click(saveButton());
  assert.equal(topic().parentElement!.querySelector(".notify-problem")?.textContent, '"Gui" has this topic too. Each one needs its own.');
  assert.ok(hasFocus(topic()));
  assert.deepEqual(posted, []);

  type(topic(), "backend");
  fireEvent.click(tab("Gui"));
  assert.ok(!tab("Backend team").querySelector(".notify-tab-problem"));
});

test("a problem in a tab that is not open is shown on the tab, and saving takes the person there", async () => {
  const posted = await openPage({ saved: { ...SAVED, topics: [{ name: "Gui", topic: "garden" }, { name: "Backend team", topic: "backend", alerts: [{ when: "run-failed", title: "{agent.nme}", importance: "high" }] }] } });
  assert.equal(openTab(), tab("Gui"));
  assert.ok(tab("Backend team").querySelector(".notify-tab-problem"));
  assert.ok(!tab("Gui").querySelector(".notify-tab-problem"));
  assert.equal(tab("Backend team").textContent, "Backend team!");

  type(screen.getByLabelText("Name"), "Guilherme");
  fireEvent.click(saveButton());
  assert.equal(openTab(), tab("Backend team"));
  assert.deepEqual(alertsShown().map(alert => (alert as HTMLDetailsElement).open), [true]);
  assert.ok(hasFocus(inAlert(0).getByLabelText("Title")));
  assert.ok(!tab("Backend team").querySelector(".notify-tab-problem"));
  assert.deepEqual(posted, []);
});

test("saving stays where the problem is when it is in the open tab", async () => {
  await openPage({ saved: { ...SAVED, topics: [{ name: "Gui", topic: "garden" }, { name: "Backend team", topic: "" }, { name: "Third", topic: "" }] } });
  fireEvent.click(tab("Third"));
  type(screen.getByLabelText("Name"), "Third one");
  fireEvent.click(saveButton());
  assert.equal(openTab(), tab("Third one"));
  assert.ok(hasFocus(topic()));
});

test("a topic that has nothing in it is a problem for its tab, and for saving", async () => {
  const posted = await openPage();
  addTopic();
  fireEvent.click(tab("garden"));
  assert.ok(tab("New topic").querySelector(".notify-tab-problem"));

  fireEvent.click(saveButton());
  assert.equal(openTab(), tab("New topic"));
  assert.ok(screen.getByText("Fill in a topic."));
  assert.ok(hasFocus(topic()));
  assert.deepEqual(posted, []);
});

test("a problem in the advanced settings opens them, whichever tab is open", async () => {
  const posted = await openPage({ saved: SEVERAL });
  fireEvent.click(tab("Backend team"));
  type(screen.getByLabelText("Server"), "ntfy.sh");
  fireEvent.click(saveButton());
  assert.ok(hasFocus(screen.getByLabelText("Server")));
  assert.deepEqual(posted, []);
});

// Settings saved before there were topics

const BEFORE: Saved = {
  topic: "garden",
  alerts: [...DEFAULT_ALERTS, { when: "run-failed", title: "{agent.name}", importance: "high", topic: "greenhouse" }, { when: "budget-out", importance: "urgent", topic: "greenhouse" }],
  server: "https://ntfy.sh",
  secondsBetweenAlerts: 60,
  alertWhenAPersonMovesTasks: false,
};

test("settings saved before there were topics open as they were: one topic, with its alerts", async () => {
  const posted = await openPage({ saved: { topic: "garden", alerts: DEFAULT_ALERTS } });
  assert.deepEqual(tabNames(), ["garden"]);
  assert.equal(topic().value, "garden");
  assert.equal(alertsShown().length, 3);
  assert.ok(saveButton().disabled);

  type(topic(), "gardens");
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, saving({ topics: [{ topic: "gardens", alerts: DEFAULT_ALERTS }], server: "https://ntfy.sh", secondsBetweenAlerts: 60, alertWhenAPersonMovesTasks: false }));
});

test("an alert that had a topic of its own is in a tab of that topic, and the first tab is the main topic", async () => {
  const posted = await openPage({ saved: BEFORE });
  assert.deepEqual(tabNames(), ["garden", "greenhouse"]);
  assert.equal(openTab(), tab("garden"));
  assert.equal(alertsShown().length, 3);
  assert.ok(saveButton().disabled);

  fireEvent.click(tab("greenhouse"));
  assert.equal(topic().value, "greenhouse");
  assert.equal(screen.getByLabelText<HTMLInputElement>("Name").value, "greenhouse");
  assert.equal(alertsShown().length, 2);
  assert.ok(!inAlert(0).queryByLabelText("Topic"));

  type(screen.getByLabelText("Name"), "The greenhouse");
  fireEvent.click(saveButton());
  await screen.findByText("Saved.");
  assert.deepEqual(posted, saving({
    topics: [
      { topic: "garden", alerts: DEFAULT_ALERTS },
      { name: "The greenhouse", topic: "greenhouse", alerts: [BEFORE.alerts![3]!, BEFORE.alerts![4]!].map(({ topic: _, ...alert }) => alert) },
    ],
    server: "https://ntfy.sh",
    secondsBetweenAlerts: 60,
    alertWhenAPersonMovesTasks: false,
  }));
});
