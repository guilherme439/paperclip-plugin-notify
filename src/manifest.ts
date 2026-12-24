import type { PaperclipPluginManifestV1 } from "@paperclipai/plugin-sdk";
import { IMPORTANCE, idsOf, WHEN, WORDS } from "./alerts.ts";
import { DEFAULTS } from "./settings.ts";

const WITH_WORDS = `^([^{]|\\{(${WORDS.join("|").replaceAll(".", "\\.")})\\})*$`;
const TOPIC = "^[-_A-Za-z0-9]{1,64}$";

const manifest: PaperclipPluginManifestV1 = {
  id: "paperclip-plugin-notify",
  apiVersion: 1,
  version: "0.1.0",
  displayName: "Phone notifications",
  description: "Push notifications on your phone, with ntfy, when an agent needs you.",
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
    "instance.settings.register",
  ],
  entrypoints: { worker: "./dist/worker.js", ui: "./dist/ui" },
  ui: {
    slots: [{ type: "settingsPage", id: "settings", displayName: "Settings", exportName: "SettingsPage" }],
  },

  // What Paperclip lets through when the settings are saved, by the page or by its API.
  // The page says what is wrong before it comes to this: src/problems.ts.
  instanceConfigSchema: {
    type: "object",
    required: ["topic"],
    properties: {
      topic: { type: "string", pattern: TOPIC },
      alerts: {
        type: "array",
        default: DEFAULTS.alerts,
        items: {
          type: "object",
          required: ["when", "importance"],
          properties: {
            when: { type: "string", enum: idsOf(WHEN) },
            onlyFor: { type: "string" },
            title: { type: "string", pattern: WITH_WORDS },
            message: { type: "string", pattern: WITH_WORDS },
            link: { type: "string", pattern: WITH_WORDS },
            importance: { type: "string", enum: idsOf(IMPORTANCE) },
            topic: { type: "string", pattern: TOPIC },
          },
        },
      },
      server: { type: "string", default: DEFAULTS.server, pattern: "^https?://[^/\\s]+/?$" },
      accessToken: { type: "string", format: "secret-ref" },
      secondsBetweenAlerts: { type: "number", default: DEFAULTS.secondsBetweenAlerts, minimum: 0 },
      alertWhenAPersonMovesTasks: { type: "boolean", default: DEFAULTS.alertWhenAPersonMovesTasks },
    },
  },
};

export default manifest;
