import type { PluginContext } from "@paperclipai/plugin-sdk";
import { type Happening, newStatus } from "./happening.ts";
import type { WORDS } from "./manifest.ts";

export type Word = (typeof WORDS)[number];
export type Values = Record<Word, string>;

/** Puts what each magic word stands for in its place. */
export function fill(text: string, values: Values, encode = (value: string) => value): string {
  const filled = text.replace(/\{([^{}]*)\}/g, (_, word: Word) => encode(values[word]));
  return filled.trim();
}

/** What each magic word stands for in an event. It is empty when the event has no such thing. */
export async function valuesOf(ctx: PluginContext, happening: Happening): Promise<Values> {
  const { event, agent, task, project } = happening;
  const company = await ctx.companies.get(event.companyId);
  return {
    "agent.name": agent?.name ?? "",
    "agent.id": agent?.id ?? "",
    "task.title": task?.title ?? "",
    "task.id": task?.identifier ?? "",
    "task.status": (newStatus(happening) ?? task?.status ?? "").replaceAll("_", " "),
    "project.name": project?.name ?? "",
    "company.name": company?.name ?? "",
    "company.key": company?.issuePrefix ?? "",
    "comment.text": await commentText(ctx, happening),
    "error": event.payload.error ?? "",
    "time": `${event.occurredAt.slice(0, 16).replace("T", " ")} UTC`,
  };
}

/** The whole comment: the event has its first words at most. */
async function commentText(ctx: PluginContext, { event }: Happening): Promise<string> {
  const { commentId, bodySnippet = "" } = event.payload;
  if (event.eventType !== "issue.comment.created" || !event.entityId) return "";

  const comments = await ctx.issues.listComments(event.entityId, event.companyId);
  return comments.find(comment => comment.id === commentId)?.body ?? bodySnippet;
}
