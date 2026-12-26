// A stand-in for an ntfy server, and Paperclip's own stand-in for Paperclip.
import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import type { Agent, Company, Goal, Issue, IssueComment, Project } from "@paperclipai/plugin-sdk";
import { createTestHarness, type TestHarness } from "@paperclipai/plugin-sdk/testing";
import manifest from "../src/manifest.ts";
import { DEFAULTS, type Saved } from "../src/settings.ts";
import plugin from "../src/worker.ts";
import type { Happened } from "./events.ts";

export const companyId = "company-1";

const companies = [{ id: companyId, name: "Acme & Sons", issuePrefix: "ACM" }];
const agents = [
  { id: "ada", companyId, name: "Ada" },
  { id: "bob", companyId, name: "Bob" },
];
const projects = [
  { id: "website", companyId, name: "Website" },
];
const goals = [
  { id: "goal-1", companyId, title: "Open the shop" },
];
const issues: Partial<Issue>[] = [
  { id: "chat", companyId, scope: "chat", title: "Chat with Ada", identifier: null, status: "in_progress", conversationAgentId: "ada", assigneeAgentId: "ada" },
  { id: "task", companyId, scope: "board", title: "Fix the login page", identifier: "ACM-12", status: "in_progress", assigneeAgentId: "ada", projectId: "website" },
  { id: "bobs-task", companyId, scope: "board", title: "Write the docs", identifier: "ACM-13", status: "in_progress", assigneeAgentId: "bob" },
  { id: "persons-task", companyId, scope: "board", title: "Pick a colour", identifier: "ACM-14", status: "in_review", assigneeAgentId: null, assigneeUserId: "person" },
];
const issueComments = [
  { id: "chat-comment", companyId, issueId: "chat", body: "Shall I start?" },
  { id: "task-comment", companyId, issueId: "task", body: "Found it: the form shows {error} & stops." },
  { id: "bobs-task-comment", companyId, issueId: "bobs-task", body: "🌹".repeat(1200) },
];

export interface Request {
  method?: string;
  url?: string;
  headers: IncomingHttpHeaders;
  body: Record<string, unknown>;
}

export class Ntfy {
  readonly requests: Request[] = [];
  answer: { status: number; headers?: Record<string, string>; body?: string } = { status: 200 };

  private readonly server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const { method, url, headers } = request;
    this.requests.push({ method, url, headers, body: JSON.parse(body) });
    response.writeHead(this.answer.status, this.answer.headers).end(this.answer.body);
  });

  get address(): string {
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  /** What was sent, without the topic and the priority. */
  get texts(): Record<string, unknown>[] {
    return this.requests.map(({ body: { topic, priority, ...text } }) => text);
  }

  async start(): Promise<void> {
    await new Promise<void>(resolve => this.server.listen(0, "127.0.0.1", resolve));
  }

  stop(): void {
    this.server.close();
  }
}

export class Paperclip {
  private readonly harness: TestHarness;

  private constructor(settings: Saved) {
    // What is not said is ntfy.sh, which is the real one, and a test must never send there.
    if ((settings.server || DEFAULTS.server) === DEFAULTS.server) throw new Error("A test has to say which server it sends to: ntfy.address");
    this.harness = createTestHarness({ manifest });
    this.harness.seed({
      companies: companies as Company[],
      agents: agents as Agent[],
      projects: projects as Project[],
      goals: goals as Goal[],
      issues: issues as Issue[],
      issueComments: issueComments as IssueComment[],
    });
    this.harness.ctx.config.get = async company => (company === companyId ? { ...settings } : {});
    this.harness.ctx.secrets.resolve = async (secret, options) => `${JSON.stringify(secret)} of ${options?.companyId}`;
  }

  /** One with the plugin installed, and these settings saved. */
  static async withPlugin(settings: Saved): Promise<Paperclip> {
    const paperclip = new Paperclip(settings);
    await plugin.definition.setup(paperclip.harness.ctx);
    return paperclip;
  }

  get errors(): string[] {
    return this.harness.logs.filter(({ level }) => level === "error").map(({ message }) => message);
  }

  async happens({ eventType, payload, ...about }: Happened, company = companyId): Promise<void> {
    await this.harness.emit(eventType, payload, { companyId: company, occurredAt: "2026-03-04T05:06:07.890Z", ...about });
  }
}
