import { type Alert, WHEN, WORDS } from "./alerts.ts";
import { type Settings, type Topic } from "./settings.ts";

/** What is wrong with each field, in words for the person who fills it in. */
export type AlertProblems = Partial<Record<keyof Alert, string>>;
export type TopicProblems = { topic?: string; alerts: AlertProblems[] };
export type Problems = Partial<Record<"server" | "accessToken" | "secondsBetweenAlerts", string>> & { topics: TopicProblems[] };

const TOPIC = /^[-_A-Za-z0-9]{1,64}$/;
const SERVER = /^https?:\/\/[^/\s]+\/?$/;
const BRACES = /\{[^{}]*\}?/g;
const MOST_LETTERS_WRONG = 3;

/** Everything to fix before saving. The ids are those of the agents, projects and secrets there are. */
export function problemsOf(settings: Settings, ids: ReadonlySet<string>): Problems {
  const { topics, server, accessToken, secondsBetweenAlerts } = settings;
  return withoutUndefined({
    server: SERVER.test(server) ? undefined : "Write an address such as https://ntfy.example.com.",
    accessToken: accessToken && !ids.has(accessToken.secretId) ? "This secret is gone. Pick another." : undefined,
    secondsBetweenAlerts: secondsBetweenAlerts >= 0 ? undefined : "Write 0 or more.",
    topics: topics.map((topic, index) => problemsOfTopic(topic, topics.filter((_, other) => other !== index), ids)),
  });
}

export function areThereProblems({ topics, ...others }: Problems): boolean {
  return Object.keys(others).length > 0 || topics.some(isThereAProblemIn);
}

export function isThereAProblemIn({ alerts, ...others }: TopicProblems): boolean {
  return Object.keys(others).length > 0 || alerts.some(alert => Object.keys(alert).length > 0);
}

function problemsOfTopic({ topic, alerts }: Topic, others: readonly Topic[], ids: ReadonlySet<string>): TopicProblems {
  return withoutUndefined({
    topic: problemOfTopic(topic, others),
    alerts: alerts.map(alert => problemsOfAlert(alert, ids)),
  });
}

function problemOfTopic(topic: string, others: readonly Topic[]): string | undefined {
  if (!topic) return "Fill in a topic.";
  if (!TOPIC.test(topic)) return "Use only letters, numbers, - and _, up to 64.";

  const same = others.find(other => other.topic === topic);
  if (!same) return undefined;
  return `${same.name ? `"${same.name}"` : "Another topic"} has this topic too. Each one needs its own.`;
}

function problemsOfAlert(alert: Alert, ids: ReadonlySet<string>): AlertProblems {
  const { onlyFor, title = "", message = "", link = "" } = alert;
  return withoutUndefined({
    onlyFor: onlyFor && !ids.has(onlyFor) ? "This agent or project is gone. Pick another." : undefined,
    title: problemOfText(title, alert),
    message: problemOfText(message, alert),
    link: problemOfText(link, alert),
  });
}

/** The first word in it that is misspelled, or that means nothing for this alert. */
function problemOfText(text: string, { when }: Alert): string | undefined {
  const { words, label }: { words: readonly string[]; label: string } = WHEN[when];
  const wrong = (text.match(BRACES) ?? []).find(written => !words.includes(written.slice(1, -1)) || !written.endsWith("}"));
  if (!wrong) return undefined;

  const word = wrong.replace(/[{}]/g, "").trim();
  if (wrong === `{${word}}` && (WORDS as readonly string[]).includes(word)) return `${wrong} has nothing to say when "${label}".`;

  const meant = closest(word, words);
  return `There is no ${wrong}. ${meant ? `Did you mean {${meant}}?` : "Pick one of the words below."}`;
}

function closest(word: string, words: readonly string[]): string | undefined {
  const [nearest] = words
    .map(candidate => ({ candidate, distance: distanceBetween(word.toLowerCase(), candidate) }))
    .sort((one, other) => one.distance - other.distance);
  return nearest && nearest.distance <= MOST_LETTERS_WRONG ? nearest.candidate : undefined;
}

/** How many letters have to be added, removed or replaced to get from one to the other (Levenshtein). */
function distanceBetween(one: string, other: string): number {
  let previous = Array.from({ length: other.length + 1 }, (_, index) => index);
  for (const [row, letter] of [...one].entries()) {
    const current = [row + 1];
    for (const [column, otherLetter] of [...other].entries()) {
      const replaced = previous[column]! + (letter === otherLetter ? 0 : 1);
      current.push(Math.min(replaced, previous[column + 1]! + 1, current[column]! + 1));
    }
    previous = current;
  }
  return previous.at(-1)!;
}

function withoutUndefined<T extends object>(values: { [Key in keyof T]: T[Key] | undefined }): T {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as T;
}
