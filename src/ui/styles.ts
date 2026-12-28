/** Everything is under .notify, and takes its colors from Paperclip's theme. */
export const STYLES = `
.notify { max-width: 900px; font-size: 14px; color: var(--foreground); }
.notify form, .notify section { display: grid; gap: 12px; }
.notify form { gap: 24px; }
.notify h3 { font-weight: 600; }
.notify p { margin: 0; }
.notify a { text-decoration: underline; }

.notify-quiet { font-size: 12px; color: var(--muted-foreground); }
.notify-problem { font-size: 12px; color: var(--destructive); }

.notify-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
.notify-wide { grid-column: 1 / -1; }
.notify-field { display: grid; gap: 6px; min-width: 0; }
.notify-field label { font-weight: 500; }

.notify input:not([type=checkbox]), .notify select, .notify textarea {
  width: 100%; padding: 6px 10px; border: 1px solid var(--border); border-radius: 6px;
  background: var(--background); color: inherit; font: inherit;
}
.notify select {
  height: 34px; padding-right: 30px; appearance: none;
  background: var(--background) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='none' stroke='%23888' stroke-width='1.5'%3E%3Cpath d='m2 4 4 4 4-4'/%3E%3C/svg%3E") no-repeat right 10px center;
}
.notify textarea { resize: vertical; }
.notify [aria-invalid=true] { border-color: var(--destructive) !important; }
.notify :is(input, select, textarea, button, summary):focus-visible { outline: 2px solid var(--ring); outline-offset: 1px; }
.notify-check { display: flex; gap: 8px; align-items: center; }

.notify details { border: 1px solid var(--border); border-radius: 8px; }
.notify summary { display: flex; flex-wrap: wrap; gap: 4px 12px; align-items: baseline; padding: 10px 12px; cursor: pointer; list-style: none; }
.notify summary::before { content: "›"; transition: rotate .15s; }
.notify details[open] > summary::before { rotate: 90deg; }
.notify summary::-webkit-details-marker { display: none; }
.notify details[open] > summary > :not(:first-child) { display: none; }
.notify details > :not(summary) { margin: 4px 12px 14px; }

.notify button { justify-self: start; padding: 6px 12px; border: 1px solid var(--border); border-radius: 6px; background: transparent; font-weight: 500; cursor: pointer; }
.notify button:hover:enabled { background: var(--muted); }
.notify button:disabled { opacity: .5; cursor: default; }
.notify .notify-save, .notify .notify-save:hover:enabled { background: var(--primary); color: var(--primary-foreground); border-color: transparent; }
.notify .notify-remove { color: var(--destructive); }
.notify header { display: flex; justify-content: space-between; align-items: baseline; }
.notify footer { display: flex; gap: 12px; align-items: center; }

.notify-topics, .notify-topic { display: grid; gap: 24px; }
.notify-topics { gap: 16px; }
.notify-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
.notify-tabs-many { border-bottom: 1px solid var(--border); }
.notify [role=tablist] { display: flex; flex-wrap: wrap; gap: 4px; }
.notify .notify-tab {
  display: inline-flex; gap: 6px; align-items: center; max-width: 240px; margin-bottom: -1px; padding: 8px 12px;
  border: 0; border-bottom: 2px solid transparent; border-radius: 0; color: var(--muted-foreground);
}
.notify .notify-tab:hover:enabled { background: transparent; color: var(--foreground); }
.notify .notify-tab > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.notify .notify-tab[aria-selected=true] { color: var(--foreground); border-bottom-color: var(--foreground); }
.notify .notify-tab:focus-visible { outline-offset: -2px; }
.notify-tab-problem { color: var(--destructive); font-weight: 700; }
.notify .notify-add-topic { display: inline-flex; gap: 6px; align-items: center; padding: 8px 12px; border-color: transparent; color: var(--muted-foreground); }
.notify .notify-add-topic:hover:enabled { color: var(--foreground); }
/* With no tabs it is the first thing on the page: its plus lines up with the fields. */
.notify .notify-tabs:not(.notify-tabs-many) .notify-add-topic { margin-left: -8px; padding: 8px; }
.notify-rule { height: 0; margin: 0; border: 0; border-top: 1px solid var(--border); }
.notify-confirm { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; }

.notify-words { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.notify .notify-words button { padding: 2px 8px; font: 12px ui-monospace, monospace; color: var(--muted-foreground); }

@media (max-width: 640px) { .notify-fields { grid-template-columns: 1fr; } }
`;
