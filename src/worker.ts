import { definePlugin, type PluginContext, type PluginEvent, runWorker } from "@paperclipai/plugin-sdk";
import { type Alert, WHEN } from "./alerts.ts";
import { type Details, type Happening, lookUp } from "./happening.ts";
import { Limit } from "./limit.ts";
import { type Notification, PRIORITIES, publish } from "./ntfy.ts";
import { type Settings, settingsFrom } from "./settings.ts";
import { TRIGGERS } from "./triggers.ts";
import { fill, type Values, valuesOf } from "./words.ts";

const LONGEST_TITLE = 200;
const LONGEST_MESSAGE = 1000;   // ntfy turns more than 4096 bytes into an attached file

const plugin = definePlugin({
  multiCompanyConfig: true,

  async setup(ctx) {
    const limit = new Limit();
    const eventTypes = new Set(Object.values(TRIGGERS).flatMap(trigger => trigger.events));
    for (const eventType of eventTypes) {
      ctx.events.on(eventType, event => alertAbout(ctx, limit, event as PluginEvent<Details>));
    }
  },
});

export default plugin;
runWorker(plugin, import.meta.url);

/** An alert, and the ntfy topic it goes to. */
interface Delivery {
  topic: string;
  alert: Alert;
}

async function alertAbout(ctx: PluginContext, limit: Limit, event: PluginEvent<Details>): Promise<void> {
  const settings = settingsFrom(await ctx.config.get(event.companyId));
  const candidates = settings.topics.flatMap(({ topic, alerts }) => (topic ? alerts.map(alert => ({ topic, alert })) : []))
    .filter(({ alert }) => TRIGGERS[alert.when].events.includes(event.eventType));
  if (candidates.length === 0) return;

  const happening = await lookUp(ctx, event);
  if (happening.isPrivate) return;

  const deliveries = candidates.filter(({ alert }) => TRIGGERS[alert.when].happened(happening, settings) && isAbout(alert, happening));
  for (const delivery of deliveries.sort(mostImportantFirst)) {
    await send(ctx, limit, settings, delivery, happening);
  }
}

function isAbout({ onlyFor }: Alert, { agent, project }: Happening): boolean {
  return !onlyFor || onlyFor === agent?.id || onlyFor === project?.id;
}

/** The order that leaves the limit to hold back the less important ones. */
function mostImportantFirst(one: Delivery, other: Delivery): number {
  return PRIORITIES[other.alert.importance] - PRIORITIES[one.alert.importance];
}

async function send(ctx: PluginContext, limit: Limit, settings: Settings, { topic, alert }: Delivery, happening: Happening): Promise<void> {
  const { event, agent } = happening;
  const priority = PRIORITIES[alert.importance];
  const burst = `${agent?.id} ${topic}`;
  if (agent && !limit.allows(burst, priority, settings.secondsBetweenAlerts)) return;

  try {
    const token = settings.accessToken && await ctx.secrets.resolve(settings.accessToken, { companyId: event.companyId });
    const text = textOf(alert, await valuesOf(ctx, happening));
    await publish(settings.server, token, { topic, priority, ...text });
  } catch (error) {
    limit.forget(burst);
    ctx.logger.error(`An alert was not sent. ${(error as Error).message}`);
  }
}

function textOf(alert: Alert, values: Values): Pick<Notification, "title" | "message" | "click"> {
  const { when, title = "", message = "", link = "" } = alert;
  return {
    title: shorten(fill(title, values), LONGEST_TITLE) || undefined,
    message: shorten(fill(message, values), LONGEST_MESSAGE) || WHEN[when].label,
    click: fill(link, values, encodeURIComponent) || undefined,
  };
}

function shorten(text: string, longest: number): string {
  const characters = [...text];
  return characters.length > longest ? `${characters.slice(0, longest).join("")}…` : text;
}
