import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { Alert } from "../alerts.ts";
import { areThereProblems, isThereAProblemIn, problemsOf } from "../problems.ts";
import { DEFAULT_ALERTS, labelOf, type Settings, settingsFrom, toSave } from "../settings.ts";
import { Advanced } from "./advanced.tsx";
import { type Loaded, save } from "./paperclip.ts";
import { type Row, TopicPanel, type TopicRows } from "./topic-panel.tsx";
import { TopicTabs } from "./topic-tabs.tsx";

interface Props extends Loaded {
  companyId: string;
  secretsPage: string;
}

const NEW_ALERT: Alert = { when: "task-finished", title: "{agent.name}", message: "finished {task.title}", importance: "normal" };

export function SettingsForm({ companyId, secretsPage, saved, choices }: Props) {
  const keys = useRef(0);
  const nextKey = () => keys.current++;
  const [initial] = useState(() => settingsFrom(saved));
  const [topics, setTopics] = useState<TopicRows[]>(() => initial.topics.map(({ name, topic, alerts }) => ({
    key: nextKey(),
    name,
    topic,
    rows: alerts.map(alert => ({ key: nextKey(), alert, isOpen: false })),
  })));
  const [others, setOthers] = useState<Omit<Settings, "topics">>(() => {
    const { topics: _, ...shared } = initial;
    return shared;
  });
  const [currentKey, setCurrentKey] = useState(() => topics[0]!.key);
  const [newKey, setNewKey] = useState<number | null>(null);
  const [lastSaved, setLastSaved] = useState(() => saved && JSON.stringify(toSave(initial)));
  const [progress, setProgress] = useState<"editing" | "saving" | "saved">("editing");
  const [error, setError] = useState<string | null>(null);
  const [refusals, setRefusals] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const id = useId();

  const settings: Settings = {
    ...others,
    topics: topics.map(({ name, topic, rows }) => ({ name, topic, alerts: rows.map(({ alert }) => alert) })),
  };
  const ids = new Set(Object.values(choices).flat().map(({ id }) => id));
  const problems = problemsOf(settings, ids);
  const hasChanged = JSON.stringify(toSave(settings)) !== lastSaved;
  const insist = refusals > 0;
  /** One message beside Save, so "Unsaved changes" and "Saved." can never show together. */
  const state = hasChanged ? "Unsaved changes" : progress === "saved" ? "Saved." : null;

  const index = Math.max(0, topics.findIndex(({ key }) => key === currentKey));
  const current = topics[index]!;
  const hasSiblings = topics.length > 1;

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [refusals]);

  function change(changes: Partial<Omit<Settings, "topics">>): void {
    setOthers(current => ({ ...current, ...changes }));
  }

  function changeTopic(key: number, changes: Partial<Pick<TopicRows, "name" | "topic">>): void {
    setTopics(current => current.map(topic => (topic.key === key ? { ...topic, ...changes } : topic)));
  }

  function changeRows(key: number, changesTo: (rows: Row[]) => Row[]): void {
    setTopics(current => current.map(topic => (topic.key === key ? { ...topic, rows: changesTo(topic.rows) } : topic)));
  }

  function select(key: number): void {
    setCurrentKey(key);
    setNewKey(null);
  }

  function addTopic(): void {
    const key = nextKey();
    const rows = DEFAULT_ALERTS.map(alert => ({ key: nextKey(), alert, isOpen: false }));
    setTopics([...topics, { key, name: "", topic: "", rows }]);
    setCurrentKey(key);
    setNewKey(key);
  }

  function removeTopic(key: number): void {
    const remaining = topics.filter(topic => topic.key !== key);
    setTopics(remaining);
    setCurrentKey((remaining[Math.min(index, remaining.length - 1)] ?? remaining[0]!).key);
  }

  function addRow(key: number): void {
    changeRows(key, rows => [...rows, { key: nextKey(), alert: NEW_ALERT, isOpen: true }]);
  }

  /** Opens what has to be fixed, and takes the person to the first of it. */
  function refuse(): void {
    const wrong = problems.topics.map(isThereAProblemIn);
    if (!wrong[index]) setCurrentKey(topics[wrong.indexOf(true)]?.key ?? currentKey);
    setTopics(topics.map((topic, at) => ({
      ...topic,
      rows: topic.rows.map((row, atRow) => ({ ...row, isOpen: row.isOpen || Object.keys(problems.topics[at]!.alerts[atRow]!).length > 0 })),
    })));
    setRefusals(refusals + 1);
  }

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setError(null);
    if (areThereProblems(problems)) return refuse();

    const filledIn = toSave(settings);
    setProgress("saving");
    try {
      await save(companyId, filledIn);
      setLastSaved(JSON.stringify(filledIn));
      setRefusals(0);
      setProgress("saved");
    } catch (refusal) {
      setError((refusal as Error).message);
      setProgress("editing");
    }
  }

  const tabs = topics.map((topic, at) => ({ key: topic.key, label: labelOf(topic), hasProblem: isThereAProblemIn(problems.topics[at]!) }));
  return (
    <form ref={form} onSubmit={submit} noValidate>
      <div className="notify-topics">
        <TopicTabs tabs={tabs} currentKey={current.key} id={id} onSelect={select} onAdd={addTopic} />
        <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${current.key}`}>
          <TopicPanel
            key={current.key}
            topic={current}
            problems={problems.topics[index]!}
            insist={insist}
            choices={choices}
            hasSiblings={hasSiblings}
            isNew={current.key === newKey}
            onChange={changes => changeTopic(current.key, changes)}
            onChangeRow={(key, changesTo) => changeRows(current.key, rows => rows.map(row => (row.key === key ? { ...row, ...changesTo(row) } : row)))}
            onAddRow={() => addRow(current.key)}
            onRemoveRow={key => changeRows(current.key, rows => rows.filter(row => row.key !== key))}
            onRemove={() => removeTopic(current.key)}
          />
        </div>
      </div>

      <hr className="notify-rule" />
      <Advanced settings={settings} problems={problems} insist={insist} secrets={choices.secrets} secretsPage={secretsPage} onChange={change} />

      <footer>
        <button className="notify-save" disabled={!hasChanged || progress === "saving"}>Save</button>
        {state && <p role="status" className="notify-quiet">{state}</p>}
        {error && <p role="alert" className="notify-problem">Not saved. {error}</p>}
      </footer>
    </form>
  );
}
