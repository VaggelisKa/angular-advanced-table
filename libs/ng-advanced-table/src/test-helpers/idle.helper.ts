type Work = (deadline: Pick<IdleDeadline, 'timeRemaining'>) => void;

/** jsdom has no idle callbacks. Put `request` in their place with `vi.stubGlobal`. */
export class IdleBrowser {
  public requests = 0;
  private readonly waiting: Work[] = [];

  public readonly request = (work: Work): number => {
    this.waiting.push(work);

    return ++this.requests;
  };

  /** Does all the work that waits, also what that work asks for. */
  public run(milliseconds = 50): void {
    while (this.waiting.length) this.waiting.shift()?.({ timeRemaining: () => milliseconds });
  }
}
