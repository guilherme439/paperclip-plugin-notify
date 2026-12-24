import type { EnvSecretRefBinding } from "@paperclipai/plugin-sdk";
import type { Alert } from "./alerts.ts";

export interface Settings {
  topic: string;
  alerts: readonly Alert[];
  server: string;
  accessToken: EnvSecretRefBinding | null;
  secondsBetweenAlerts: number;
  alertWhenAPersonMovesTasks: boolean;
}

/** What somebody who fills in just a topic gets. */
export const DEFAULTS: Settings = {
  topic: "",
  alerts: [
    { when: "agent-writes", title: "{agent.name}", message: "wrote to you", importance: "normal" },
    { when: "agent-waits", title: "{agent.name}", message: "waits for your answer", importance: "normal" },
    { when: "agent-blocked", title: "{agent.name}", message: "is blocked", importance: "normal" },
  ],
  server: "https://ntfy.sh",
  accessToken: null,
  secondsBetweenAlerts: 60,
  alertWhenAPersonMovesTasks: false,
};

/** The settings as they were saved, with what was left out filled in. */
export function settingsFrom(saved: Partial<Settings> | null): Settings {
  const filledIn = withoutEmpty(saved ?? {});
  return { ...DEFAULTS, ...filledIn };
}

/** The settings as they get saved, without what was left empty. */
export function toSave(settings: Settings): Partial<Settings> {
  return { ...withoutEmpty(settings), alerts: settings.alerts.map(withoutEmpty) as Alert[] };
}

function withoutEmpty<T extends object>(values: T): Partial<T> {
  const filled = Object.entries(values).filter(([, value]) => value !== "" && value !== null && value !== undefined);
  return Object.fromEntries(filled) as Partial<T>;
}
