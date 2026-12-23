import type { EnvSecretRefBinding } from "@paperclipai/plugin-sdk";
import { FIRST_ALERTS, type IMPORTANCES, NTFY_SH, ONE_MINUTE_SECONDS, type TRIGGERS } from "./manifest.ts";

export type When = (typeof TRIGGERS)[number];
export type Importance = (typeof IMPORTANCES)[number];

export interface Alert {
  when: When;
  about?: string;
  title?: string;
  message?: string;
  openLink?: string;
  importance: Importance;
  otherTopic?: string;
}

export interface Settings {
  topic: string;
  alerts: readonly Alert[];
  server: string;
  accessToken: EnvSecretRefBinding | null;
  secondsBetweenAlerts: number;
  alertWhenAPersonMovesTasks: boolean;
}

/** The settings as the page saved them, with what was left empty filled in. */
export function settingsFrom(saved: Partial<Settings>): Settings {
  return {
    topic: saved.topic ?? "",
    alerts: saved.alerts ?? FIRST_ALERTS,
    server: saved.server || NTFY_SH,
    accessToken: saved.accessToken || null,
    secondsBetweenAlerts: saved.secondsBetweenAlerts ?? ONE_MINUTE_SECONDS,
    alertWhenAPersonMovesTasks: saved.alertWhenAPersonMovesTasks ?? false,
  };
}
