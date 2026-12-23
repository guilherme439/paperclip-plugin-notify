/** Holds back what comes too soon after something of the same kind, so that a burst is one. */
export class Limit {
  private readonly last = new Map<string, { at: number; priority: number }>();

  /**
   * Whether one more may go now, which starts the wait again. What is more
   * important than the last one does not wait.
   */
  allows(kind: string, priority: number, waitSeconds: number): boolean {
    const last = this.last.get(kind);
    const isTooSoon = last && Date.now() - last.at < waitSeconds * 1000;
    if (isTooSoon && priority <= last.priority) return false;

    this.last.set(kind, { at: Date.now(), priority });
    return true;
  }

  /** Lets the next one go, for when this one got nowhere. */
  forget(kind: string): void {
    this.last.delete(kind);
  }
}
