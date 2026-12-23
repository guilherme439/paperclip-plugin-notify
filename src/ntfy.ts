import type { Importance } from "./settings.ts";

/** ntfy's own numbers for how important a notification is. */
export const PRIORITIES: Record<Importance, number> = {
  Urgent: 5,
  High: 4,
  Normal: 3,
  Low: 2,
  Lowest: 1,
};

const TIMEOUT_MS = 15_000;

/** A notification, as https://docs.ntfy.sh/publish/#publish-as-json has it. */
export interface Notification {
  topic: string;
  title?: string;
  message: string;
  click?: string;
  priority: number;
}

/**
 * Throws when the server cannot be reached, or does not take the notification.
 * It does without `ctx.http`, which refuses the private addresses where people
 * run servers of their own.
 */
export async function publish(server: string, token: string | null, notification: Notification): Promise<void> {
  const response = await fetch(server, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: JSON.stringify(notification),
    redirect: "manual",   // following one turns the POST into a GET, which publishes nothing
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(error => {
    throw new Error(`${server} cannot be reached: ${error.cause?.message ?? error.message}`);
  });
  if (response.ok) return;

  const { error = response.statusText } = await response.json().catch(() => ({}));
  throw new Error(`${server} refused it: ${response.status} ${error}`);
}
