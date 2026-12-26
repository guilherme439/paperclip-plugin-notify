import type { EnvSecretRefBinding } from "@paperclipai/plugin-sdk";
import type { Alert } from "./alerts.ts";

/** An ntfy topic, with the alerts that go to it. Whoever subscribes to the topic gets those. */
export interface Topic {
  /** What the settings page calls it. */
  name: string;
  /** The ntfy topic itself, which is what a phone subscribes to. */
  topic: string;
  alerts: readonly Alert[];
}

export interface Settings {
  topics: readonly Topic[];
  server: string;
  accessToken: EnvSecretRefBinding | null;
  secondsBetweenAlerts: number;
  alertWhenAPersonMovesTasks: boolean;
}

/**
 * The settings as they are saved. Before there were topics, the main topic and
 * the alerts were at the top, and an alert could name a topic of its own. Those
 * are still read, so that nobody has to save their settings again.
 */
export interface Saved extends Partial<Omit<Settings, "topics">> {
  topics?: readonly Partial<Topic>[];
  topic?: string;
  alerts?: readonly (Alert & { topic?: string })[];
}

/** What somebody who fills in just a topic gets. */
export const DEFAULT_ALERTS: readonly Alert[] = [
  { when: "agent-writes", title: "{agent.name}", message: "wrote to you", importance: "normal" },
  { when: "agent-waits", title: "{agent.name}", message: "waits for your answer", importance: "normal" },
  { when: "agent-blocked", title: "{agent.name}", message: "is blocked", importance: "normal" },
];

export const NEW_TOPIC: Topic = { name: "", topic: "", alerts: DEFAULT_ALERTS };

export const DEFAULTS: Settings = {
  topics: [NEW_TOPIC],
  server: "https://ntfy.sh",
  accessToken: null,
  secondsBetweenAlerts: 60,
  alertWhenAPersonMovesTasks: false,
};

/** What the page calls a topic, since the name is optional. */
export function labelOf({ name, topic }: Pick<Topic, "name" | "topic">): string {
  return name || topic || "New topic";
}

/** The settings as they were saved, with what was left out filled in. There is always a topic. */
export function settingsFrom(saved: Saved | null): Settings {
  const { topics, topic, alerts, ...others } = withoutEmpty(saved ?? {}) as Saved;
  const hasTopics = Array.isArray(topics) && topics.length > 0;
  return { ...DEFAULTS, ...others, topics: hasTopics ? topics.map(topicFrom) : topicsFromBefore(topic, alerts) };
}

/** The settings as they get saved, without what was left empty, and always in the same order. */
export function toSave({ topics, server, accessToken, secondsBetweenAlerts, alertWhenAPersonMovesTasks }: Settings): Saved {
  const filledIn = topics.map(topic => ({ ...withoutEmpty(topic), alerts: topic.alerts.map(withoutEmpty) as Alert[] }));
  return withoutEmpty({ topics: filledIn, server, accessToken, secondsBetweenAlerts, alertWhenAPersonMovesTasks });
}

function topicFrom(saved: Partial<Topic>): Topic {
  return { ...NEW_TOPIC, ...withoutEmpty(saved) };
}

/**
 * What the settings saved before there were topics say, in topics: the main
 * topic is the first, with the alerts that have no topic of their own. Each
 * other topic that alerts name comes after it, in the order they are first
 * named, with those alerts. An alert that names the main topic is in it too.
 */
function topicsFromBefore(main = "", alerts: Saved["alerts"] = DEFAULT_ALERTS): Topic[] {
  const alertsOf = new Map<string, Alert[]>([[main, []]]);
  for (const { topic: own, ...alert } of alerts) {
    const topic = own || main;
    alertsOf.set(topic, [...(alertsOf.get(topic) ?? []), alert]);
  }
  return [...alertsOf].map(([topic, alerts]) => ({ name: topic === main ? "" : topic, topic, alerts }));
}

function withoutEmpty<T extends object>(values: T): Partial<T> {
  const filled = Object.entries(values).filter(([, value]) => value !== "" && value !== null && value !== undefined);
  return Object.fromEntries(filled) as Partial<T>;
}
