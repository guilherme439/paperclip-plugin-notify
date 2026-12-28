import type { KeyboardEvent } from "react";

export interface Tab {
  key: number;
  label: string;
  hasProblem: boolean;
}

interface Props {
  tabs: Tab[];
  currentKey: number;
  /** What the ids of the tabs and of their panel start with. */
  id: string;
  onSelect(key: number): void;
  onAdd(): void;
}

/** One tab for each topic. With one topic there are no tabs, just the way to add another. */
export function TopicTabs({ tabs, currentKey, id, onSelect, onAdd }: Props) {
  function move(event: KeyboardEvent, index: number): void {
    const moves: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 };
    const to = moves[event.key];
    const tab = to === undefined ? undefined : tabs[(to + tabs.length) % tabs.length];
    if (!tab) return;

    event.preventDefault();
    onSelect(tab.key);
    document.getElementById(`${id}-${tab.key}`)?.focus();
  }

  return (
    <div className={tabs.length > 1 ? "notify-tabs notify-tabs-many" : "notify-tabs"}>
      {tabs.length > 1 && (
        <div role="tablist" aria-label="Topics">
          {tabs.map(({ key, label, hasProblem }, index) => {
            const isCurrent = key === currentKey;
            return (
              <button
                key={key}
                id={`${id}-${key}`}
                type="button"
                role="tab"
                className="notify-tab"
                aria-selected={isCurrent}
                aria-controls={`${id}-panel`}
                tabIndex={isCurrent ? 0 : -1}
                onClick={() => onSelect(key)}
                onKeyDown={event => move(event, index)}
              >
                <span>{label}</span>
                {hasProblem && !isCurrent && <span className="notify-tab-problem" role="img" aria-label="Something to fix">!</span>}
              </button>
            );
          })}
        </div>
      )}
      <button type="button" className="notify-add-topic" onClick={onAdd}>
        <span aria-hidden="true">+</span>
        <span className="notify-add-label">Add a topic</span>
      </button>
    </div>
  );
}
