import { useState } from "react";
import type { Problems } from "../problems.ts";
import type { Settings } from "../settings.ts";
import { SelectField, TextField } from "./fields.tsx";
import type { Named } from "./paperclip.ts";

interface Props {
  settings: Settings;
  problems: Problems;
  insist: boolean;
  secrets: Named[];
  secretsPage: string;
  onChange(changes: Partial<Settings>): void;
}

export function Advanced({ settings, problems, insist, secrets, secretsPage, onChange }: Props) {
  const { server, accessToken, secondsBetweenAlerts, alertWhenAPersonMovesTasks } = settings;
  const [isOpen, setIsOpen] = useState(false);
  const isWrong = Boolean(problems.server || problems.accessToken || problems.secondsBetweenAlerts);

  return (
    <details open={isOpen || (insist && isWrong)} onToggle={event => setIsOpen(event.currentTarget.open)}>
      <summary>Advanced</summary>
      <div className="notify-fields">
        <TextField label="Server" value={server} problem={problems.server} insist={insist} onChange={server => onChange({ server })} />
        <SelectField
          label="Access token"
          value={accessToken?.secretId ?? ""}
          problem={problems.accessToken}
          insist={insist}
          help={<>Kept in <a href={secretsPage}>Secrets</a>.</>}
          onChange={secretId => onChange({ accessToken: secretId ? { type: "secret_ref", secretId } : null })}
        >
          <option value="">None</option>
          {problems.accessToken && <option value={accessToken?.secretId}>Gone</option>}
          {secrets.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </SelectField>
        <TextField
          type="number"
          label="Seconds between alerts about the same agent"
          value={Number.isNaN(secondsBetweenAlerts) ? "" : String(secondsBetweenAlerts)}
          problem={problems.secondsBetweenAlerts}
          insist={insist}
          onChange={typed => onChange({ secondsBetweenAlerts: typed === "" ? NaN : Number(typed) })}
        />
        <label className="notify-check notify-wide">
          <input
            type="checkbox"
            checked={alertWhenAPersonMovesTasks}
            onChange={event => onChange({ alertWhenAPersonMovesTasks: event.target.checked })}
          />
          Also alert when a person moves the task
        </label>
      </div>
    </details>
  );
}
