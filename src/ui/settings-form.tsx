import { type FormEvent, useEffect, useRef, useState } from "react";
import type { Alert } from "../alerts.ts";
import { areThereProblems, problemsOf } from "../problems.ts";
import { type Settings, settingsFrom, toSave } from "../settings.ts";
import { Advanced } from "./advanced.tsx";
import { AlertEditor } from "./alert-editor.tsx";
import { TextField } from "./fields.tsx";
import { type Loaded, save } from "./paperclip.ts";

interface Props extends Loaded {
  companyId: string;
  secretsPage: string;
}

interface Row {
  key: number;
  alert: Alert;
  isOpen: boolean;
}

const HOW_ALERTS_WORK = "https://github.com/guilherme439/paperclip-plugin-notify/blob/main/docs/alerts.md";
const NEW_ALERT: Alert = { when: "task-finished", title: "{agent.name}", message: "finished {task.title}", importance: "normal" };

export function SettingsForm({ companyId, secretsPage, saved, choices }: Props) {
  const [others, setOthers] = useState(() => settingsFrom(saved));
  const [rows, setRows] = useState<Row[]>(() => others.alerts.map((alert, key) => ({ key, alert, isOpen: false })));
  const [lastSaved, setLastSaved] = useState(() => saved && JSON.stringify(toSave(others)));
  const [progress, setProgress] = useState<"editing" | "saving" | "saved">("editing");
  const [error, setError] = useState<string | null>(null);
  const [refusals, setRefusals] = useState(0);
  const form = useRef<HTMLFormElement>(null);

  const settings: Settings = { ...others, alerts: rows.map(({ alert }) => alert) };
  const ids = new Set(Object.values(choices).flat().map(({ id }) => id));
  const problems = problemsOf(settings, ids);
  const hasChanged = JSON.stringify(toSave(settings)) !== lastSaved;
  const insist = refusals > 0;

  useEffect(() => {
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [refusals]);

  function change(changes: Partial<Settings>): void {
    setOthers(current => ({ ...current, ...changes }));
  }

  function changeRow(key: number, changesTo: (row: Row) => Partial<Row>): void {
    setRows(current => current.map(row => (row.key === key ? { ...row, ...changesTo(row) } : row)));
  }

  function addRow(): void {
    const key = Math.max(-1, ...rows.map(row => row.key)) + 1;
    setRows([...rows, { key, alert: NEW_ALERT, isOpen: true }]);
  }

  /** Opens what has to be fixed, and takes the person to the first of it. */
  function refuse(): void {
    setRows(rows.map((row, index) => ({ ...row, isOpen: row.isOpen || Object.keys(problems.alerts[index]!).length > 0 })));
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

  return (
    <form ref={form} onSubmit={submit} noValidate>
      <TextField
        label="Topic"
        value={settings.topic}
        problem={problems.topic}
        insist={insist}
        help="Subscribe to it in the ntfy app. Whoever knows it can read your alerts, so make it long and random."
        onChange={topic => change({ topic })}
      />

      <section>
        <header>
          <h3>Alerts</h3>
          <a className="notify-quiet" href={HOW_ALERTS_WORK} target="_blank" rel="noreferrer">How they work</a>
        </header>
        {rows.map(({ key, alert, isOpen }, index) => (
          <AlertEditor
            key={key}
            alert={alert}
            problems={problems.alerts[index]!}
            insist={insist}
            isOpen={isOpen}
            mainTopic={settings.topic}
            choices={choices}
            onToggle={isOpen => changeRow(key, () => ({ isOpen }))}
            onChange={changes => changeRow(key, row => ({ alert: { ...row.alert, ...changes } }))}
            onRemove={() => setRows(rows.filter(row => row.key !== key))}
          />
        ))}
        <button type="button" onClick={addRow}>Add an alert</button>
      </section>

      <Advanced settings={settings} problems={problems} insist={insist} secrets={choices.secrets} secretsPage={secretsPage} onChange={change} />

      <footer>
        <button className="notify-save" disabled={!hasChanged || progress === "saving"}>Save</button>
        {progress === "saved" && !hasChanged && <p role="status" className="notify-quiet">Saved.</p>}
        {error && <p role="alert" className="notify-problem">Not saved. {error}</p>}
      </footer>
    </form>
  );
}
