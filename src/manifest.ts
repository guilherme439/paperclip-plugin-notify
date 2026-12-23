// Paperclip reads this file again when the plugin is updated, but not the files it
// imports, so everything the settings page shows is here and nothing is imported.
import type { PaperclipPluginManifestV1 } from "@paperclipai/plugin-sdk";

export const TRIGGERS = [
  "An agent writes in a chat",
  "An agent waits for an answer",
  "An agent is blocked",
  "An agent asks for approval",
  "A task is created",
  "A task is finished",
  "A task changes status",
  "A task gets a comment",
  "A run starts",
  "A run finishes",
  "A run fails",
  "A budget runs low",
  "A budget runs out",
  "A goal is created",
  "A goal changes",
  "A project is created",
  "A project changes",
] as const;

/** What can be written between braces in an alert. */
export const WORDS = [
  "agent.name",
  "agent.id",
  "task.title",
  "task.id",
  "task.status",
  "project.name",
  "goal.title",
  "company.name",
  "company.key",
  "comment.text",
  "error",
] as const;

export const IMPORTANCES = ["Urgent", "High", "Normal", "Low", "Lowest"] as const;

export const NTFY_SH = "https://ntfy.sh";
export const ONE_MINUTE_SECONDS = 60;
export const FIRST_ALERTS = [
  {
    when: "An agent writes in a chat",
    title: "{agent.name}",
    message: "wrote to you",
    importance: "Normal",
  },
  {
    when: "An agent waits for an answer",
    title: "{agent.name}",
    message: "waits for your answer",
    importance: "Normal",
  },
  {
    when: "An agent is blocked",
    title: "{agent.name}",
    message: "is blocked",
    importance: "Normal",
  },
] as const;

const TOPIC = explained("only letters, digits, - and _, up to 64", "^[-_A-Za-z0-9]{0,64}$");
const SERVER = explained("an address such as https://ntfy.example.com", "^(https?://[^/]+/?)?$");
const SECRET_ID = explained("a secret from the list, or a new one made with the + button", "^([-0-9a-f]{36})?$");
const WITH_WORDS = explained(
  `only these words in braces: ${WORDS.join(", ")}`,
  `^([^{]|\\{(${WORDS.join("|").replaceAll(".", "\\.")})\\})*$`,
);

const manifest: PaperclipPluginManifestV1 = {
  id: "paperclip-plugin-notify",
  apiVersion: 1,
  version: "0.1.0",
  displayName: "Phone notifications",
  description: "Push alerts on your phone, through ntfy, when an agent needs you or anything else you choose happens.",
  author: "guilherme439",
  categories: ["connector"],
  capabilities: [
    "events.subscribe",
    "http.outbound",
    "secrets.read-ref",
    "agents.read",
    "companies.read",
    "issues.read",
    "issue.comments.read",
    "projects.read",
    "goals.read",
  ],
  entrypoints: { worker: "./dist/worker.js" },

  // The page shows the fields with the shortest keys first, so the keys are also the order.
  instanceConfigSchema: {
    type: "object",
    required: ["topic"],
    properties: {
      topic: {
        type: "string",
        title: "Topic",
        description: "The ntfy topic your phone subscribes to. Whoever knows it can read the alerts, so make it long and random.",
        pattern: TOPIC,
        minLength: 1,
      },
      alerts: {
        type: "array",
        title: "Alerts",
        description: `A title, message or link can have ${WORDS.map(word => `{${word}}`).join(", ")}. Nothing else about your work reaches ntfy.`,
        default: FIRST_ALERTS,
        items: {
          type: "object",
          required: ["when", "importance"],
          properties: {
            when: { type: "string", title: "When", enum: TRIGGERS },
            about: { type: "string", title: "Only for this agent or project" },
            title: { type: "string", title: "Title", default: "{agent.name}", pattern: WITH_WORDS },
            message: { type: "string", title: "Message", pattern: WITH_WORDS },
            openLink: { type: "string", title: "Link to open on a tap", pattern: WITH_WORDS },
            importance: { type: "string", title: "Importance", enum: IMPORTANCES, default: "Normal" },
            otherTopic: { type: "string", title: "Topic, if not the one above", pattern: TOPIC },
          },
        },
      },
      server: {
        type: "string",
        title: "Server",
        default: NTFY_SH,
        pattern: SERVER,
      },
      accessToken: {
        type: "string",
        format: "secret-ref",
        title: "Access token",
        description: "Only for an ntfy server that asks for one.",
        pattern: SECRET_ID,
      },
      secondsBetweenAlerts: {
        type: "integer",
        title: "Seconds between alerts about the same agent",
        description: "So that a burst is one alert. A more important alert does not wait.",
        default: ONE_MINUTE_SECONDS,
        minimum: 0,
      },
      alertWhenAPersonMovesTasks: {
        type: "boolean",
        title: "Also alert when a person moves the task",
        description: "For an agent that waits or is blocked, which is when its task goes to In review or Blocked. Off, it only counts when an agent or Paperclip moved it there.",
        default: false,
      },
    },
  },
};

export default manifest;

/**
 * A pattern that says what it is for. Paperclip shows a wrong value's pattern as
 * the whole error, so the explanation goes in it, as one more thing that matches.
 */
function explained(explanation: string, pattern: string): string {
  return `${explanation}|${pattern}`;
}
