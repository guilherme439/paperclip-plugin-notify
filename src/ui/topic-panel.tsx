import { useState } from "react";
import type { Alert } from "../alerts.ts";
import type { TopicProblems } from "../problems.ts";
import { labelOf } from "../settings.ts";
import { AlertEditor } from "./alert-editor.tsx";
import { TextField } from "./fields.tsx";
import type { Choices } from "./paperclip.ts";

export interface Row {
  key: number;
  alert: Alert;
  isOpen: boolean;
}

/** A topic as the page has it while it is edited. */
export interface TopicRows {
  key: number;
  name: string;
  topic: string;
  rows: Row[];
}

interface Props {
  topic: TopicRows;
  problems: TopicProblems;
  insist: boolean;
  choices: Choices;
  /** Whether there are other topics, so that this one has a name and can be removed. */
  hasSiblings: boolean;
  isNew: boolean;
  onChange(changes: Partial<Pick<TopicRows, "name" | "topic">>): void;
  onChangeRow(key: number, changesTo: (row: Row) => Partial<Row>): void;
  onAddRow(): void;
  onRemoveRow(key: number): void;
  onRemove(): void;
}

const HOW_ALERTS_WORK = "https://github.com/guilherme439/paperclip-plugin-notify/blob/main/docs/alerts.md";
const TOPIC_HELP = "Subscribe to it in the ntfy app. Whoever knows it can read your alerts, so make it long and random.";

export function TopicPanel({ topic, problems, insist, choices, hasSiblings, isNew, onChange, onChangeRow, onAddRow, onRemoveRow, onRemove }: Props) {
  const { name, topic: ntfyTopic, rows } = topic;
  return (
    <div className="notify-topic">
      <div className={hasSiblings ? "notify-fields" : undefined}>
        {hasSiblings && (
          <TextField label="Name" value={name} placeholder={ntfyTopic} autoFocus={isNew} help="Only for this page." onChange={name => onChange({ name })} />
        )}
        <TextField label="Topic" value={ntfyTopic} problem={problems.topic} insist={insist} help={TOPIC_HELP} onChange={topic => onChange({ topic })} />
      </div>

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
            choices={choices}
            onToggle={isOpen => onChangeRow(key, () => ({ isOpen }))}
            onChange={changes => onChangeRow(key, row => ({ alert: { ...row.alert, ...changes } }))}
            onRemove={() => onRemoveRow(key)}
          />
        ))}
        <button type="button" onClick={onAddRow}>Add an alert</button>
      </section>

      {hasSiblings && <RemoveTopic topic={topic} onRemove={onRemove} />}
    </div>
  );
}

/** Asks before removing, since the alerts of the topic go with it. */
function RemoveTopic({ topic, onRemove }: Pick<Props, "topic" | "onRemove">) {
  const [isAsking, setIsAsking] = useState(false);
  const { length } = topic.rows;
  if (!isAsking) return <button type="button" className="notify-remove" onClick={() => setIsAsking(true)}>Remove this topic</button>;

  return (
    <div className="notify-confirm" role="group" aria-label="Remove this topic?">
      <p>Remove "{labelOf(topic)}" and its {length === 1 ? "alert" : `${length} alerts`}?</p>
      <button type="button" className="notify-remove" onClick={onRemove}>Remove</button>
      <button type="button" autoFocus onClick={() => setIsAsking(false)}>Keep</button>
    </div>
  );
}
