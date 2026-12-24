import type { Settings } from "../settings.ts";

const PLUGIN = "/plugins/paperclip-plugin-notify";

export interface Named {
  id: string;
  name: string;
}

interface Secret extends Named {
  scope: string;
  status: string;
}

/** What an alert can be for, and the secrets a token can come from. */
export interface Choices {
  agents: Named[];
  projects: Named[];
  secrets: Named[];
}

export interface Loaded {
  saved: Partial<Settings> | null;
  choices: Choices;
}

/** Everything the page starts from, for one company. */
export async function load(companyId: string): Promise<Loaded> {
  const company = `/companies/${companyId}`;
  const [config, agents, projects, secrets] = await Promise.all([
    ask<{ configJson: Partial<Settings> } | null>(`${PLUGIN}/config?companyId=${companyId}`),
    ask<Named[]>(`${company}/agents`),
    ask<Named[]>(`${company}/projects`),
    ask<Secret[]>(`${company}/secrets`),
  ]);
  const usable = secrets.filter(({ scope, status }) => scope === "company" && status === "active");
  return { saved: config?.configJson ?? null, choices: { agents, projects, secrets: usable } };
}

export async function save(companyId: string, settings: Partial<Settings>): Promise<void> {
  await ask(`${PLUGIN}/config`, { companyId, configJson: settings });
}

/** Throws with Paperclip's own words when it refuses. */
async function ask<Answer>(address: string, body?: object): Promise<Answer> {
  const request = body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  const response = await fetch(`/api${address}`, request);
  const answer = await response.json().catch(() => null);
  if (!response.ok) throw new Error(answer?.error ?? `Paperclip answered ${response.status}.`);
  return answer as Answer;
}
