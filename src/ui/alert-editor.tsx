import { type SyntheticEvent, useEffect, useRef, useState } from "react";
import { type Alert, type Importance, IMPORTANCE, idsOf, WHEN, type When, type Word } from "../alerts.ts";
import type { AlertProblems } from "../problems.ts";
import { SelectField, type TextControl, TextField } from "./fields.tsx";
import type { Choices, Named } from "./paperclip.ts";

type TextWithWords = "title" | "message" | "link";

interface Props {
  alert: Alert;
  problems: AlertProblems;
  insist: boolean;
  isOpen: boolean;
  choices: Choices;
  onToggle(isOpen: boolean): void;
  onChange(changes: Partial<Alert>): void;
  onRemove(): void;
}

const GROUPS = [...new Set(Object.values(WHEN).map(({ group }) => group))];

export function AlertEditor({ alert, problems, insist: insistAll, isOpen, choices, onToggle, onChange, onRemove }: Props) {
  const { when, onlyFor = "", title = "", message = "", link = "", importance } = alert;
  const { label, words } = WHEN[when];
  const lastText = useRef<{ field: TextWithWords; control: TextControl } | null>(null);
  const messageBox = useRef<HTMLDivElement>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const header = useRef<HTMLElement>(null);
  const [refusals, setRefusals] = useState(0);
  const insist = insistAll || refusals > 0;

  useEffect(() => {
    if (refusals > 0) details.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [refusals]);

  /** Closes the alert, unless something is wrong in it: then it stays open, shows what, and takes the person there. */
  function finish(): void {
    if (Object.keys(problems).length > 0) return setRefusals(refusals + 1);
    setRefusals(0);
    header.current?.focus();
    onToggle(false);
  }

  const textField = (field: TextWithWords) => ({
    insist,
    problem: problems[field],
    onChange: (text: string) => onChange({ [field]: text }),
    onSelect: ({ currentTarget }: SyntheticEvent<TextControl>) => { lastText.current = { field, control: currentTarget }; },
  });

  function insert(word: Word): void {
    const { field, control } = lastText.current ?? { field: "message", control: messageBox.current!.querySelector("textarea")! };
    const { selectionStart, selectionEnd } = control;
    control.setRangeText(`{${word}}`, selectionStart ?? 0, selectionEnd ?? 0, "end");
    control.focus();
    onChange({ [field]: control.value });
  }

  return (
    <details ref={details} className="notify-alert" open={isOpen} onToggle={event => onToggle(event.currentTarget.open)}>
      <summary ref={header}>
        <span>{label}</span>
        <Summary alert={alert} problems={problems} />
      </summary>

      <div className="notify-fields">
        <SelectField label="When" value={when} onChange={value => onChange({ when: value as When })}>
          {GROUPS.map(group => (
            <optgroup key={group} label={group}>
              {idsOf(WHEN).filter(id => WHEN[id].group === group).map(id => <option key={id} value={id}>{WHEN[id].label}</option>)}
            </optgroup>
          ))}
        </SelectField>
        <SelectField label="Only for" value={onlyFor} problem={problems.onlyFor} insist={insist} onChange={value => onChange({ onlyFor: value })}>
          <option value="">Every agent and project</option>
          {problems.onlyFor && <option value={onlyFor}>Gone</option>}
          <Group label="Agents" choices={choices.agents} />
          <Group label="Projects" choices={choices.projects} />
        </SelectField>

        <TextField label="Title" value={title} {...textField("title")} />
        <SelectField label="Importance" value={importance} onChange={value => onChange({ importance: value as Importance })}>
          {idsOf(IMPORTANCE).map(id => <option key={id} value={id}>{IMPORTANCE[id]}</option>)}
        </SelectField>

        <div className="notify-wide" ref={messageBox}>
          <TextField label="Message" value={message} lines={2} placeholder={label} {...textField("message")} />
          <div className="notify-words" role="group" aria-label="Words to insert">
            {words.map(word => <button key={word} type="button" onClick={() => insert(word)}>{`{${word}}`}</button>)}
          </div>
        </div>

        <div className="notify-wide">
          <TextField label="Link to open on a tap" value={link} {...textField("link")} />
        </div>
      </div>
      <div className="notify-actions">
        <button type="button" onClick={finish}>Done</button>
        <button type="button" className="notify-remove" onClick={onRemove}>Remove</button>
      </div>
    </details>
  );
}

/** What a closed alert says of itself: its text, or what is wrong with it. */
function Summary({ alert: { title, message }, problems }: Pick<Props, "alert" | "problems">) {
  const [problem] = Object.values(problems);
  const text = [title, message].filter(Boolean).join(": ");
  return <span className={problem ? "notify-problem" : "notify-quiet"}>{problem ?? text}</span>;
}

function Group({ label, choices }: { label: string; choices: Named[] }) {
  if (choices.length === 0) return null;
  return (
    <optgroup label={label}>
      {choices.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </optgroup>
  );
}
