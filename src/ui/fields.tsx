import { type ReactNode, type SyntheticEvent, useId, useState } from "react";

interface FieldProps {
  label: string;
  value: string;
  problem?: string | undefined;
  /** Whether to show the problem no matter what, once somebody tried to save. */
  insist?: boolean;
  help?: ReactNode;
  onChange(value: string): void;
}

interface TextFieldProps extends FieldProps {
  type?: "text" | "number";
  lines?: number;
  placeholder?: string;
  autoFocus?: boolean;
  onSelect?(event: SyntheticEvent<TextControl>): void;
}

export type TextControl = HTMLInputElement | HTMLTextAreaElement;

export function TextField({ type = "text", lines = 1, placeholder, autoFocus, onSelect, ...field }: TextFieldProps) {
  const { control, frame } = useField(field);
  const typed = { ...control, placeholder, autoFocus, onSelect, onChange: (event: { target: TextControl }) => field.onChange(event.target.value) };
  return (
    <Frame {...frame}>
      {lines > 1 ? <textarea {...typed} rows={lines} /> : <input {...typed} type={type} autoComplete="off" spellCheck={false} />}
    </Frame>
  );
}

export function SelectField({ children, ...field }: FieldProps & { children: ReactNode }) {
  const { control, frame } = useField(field);
  return (
    <Frame {...frame}>
      <select {...control} onChange={event => field.onChange(event.target.value)}>{children}</select>
    </Frame>
  );
}

interface FrameProps {
  id: string;
  label: string;
  problem?: string | undefined;
  help?: ReactNode;
}

function Frame({ id, label, problem, help, children }: FrameProps & { children: ReactNode }) {
  return (
    <div className="notify-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {problem && <p id={`${id}-problem`} className="notify-problem">{problem}</p>}
      {help && <p className="notify-quiet">{help}</p>}
    </div>
  );
}

/** Holds a new problem back while the person is still typing, and shows it once they leave the field. */
function useField({ label, value, problem, insist = false, help }: FieldProps) {
  const id = useId();
  const [isTyping, setIsTyping] = useState(value === "");
  const shown = insist || !isTyping ? problem : undefined;
  const control = {
    id,
    value,
    "aria-invalid": Boolean(shown),
    "aria-describedby": shown && `${id}-problem`,
    onFocus: () => setIsTyping(!shown),
    onBlur: () => setIsTyping(false),
  };
  return { control, frame: { id, label, problem: shown, help } };
}
