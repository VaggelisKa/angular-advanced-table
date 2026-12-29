import { vi } from 'vitest';

const observers = new Set<TestResizeObserver>();

class TestResizeObserver {
  private readonly targets = new Set<Element>();

  public constructor(private readonly callback: ResizeObserverCallback) {
    observers.add(this);
  }

  public observe(target: Element): void {
    this.targets.add(target);
  }

  public unobserve(target: Element): void {
    this.targets.delete(target);
  }

  public disconnect(): void {
    observers.delete(this);
  }

  public notify(contentRect: DOMRect): void {
    const entries = [...this.targets].map((target) => ({ target, contentRect }));

    this.callback(entries as unknown as ResizeObserverEntry[], this);
  }
}

export const mockResizeObserver = (): void => {
  observers.clear();
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
};

/** Every observed element gets the same size. */
export const notifyResize = (contentRect: DOMRect): void => {
  observers.forEach((observer) => observer.notify(contentRect));
};
