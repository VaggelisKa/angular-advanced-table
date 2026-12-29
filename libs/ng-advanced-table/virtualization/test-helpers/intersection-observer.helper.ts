import { vi } from 'vitest';

const observers = new Set<TestIntersectionObserver>();

class TestIntersectionObserver {
  public constructor(private readonly callback: IntersectionObserverCallback) {}

  public observe(): void {
    observers.add(this);
  }

  public disconnect(): void {
    observers.delete(this);
  }

  public notify(width: number): void {
    const entry: Partial<IntersectionObserverEntry> = { boundingClientRect: new DOMRect(0, 0, width, 200) };

    this.callback([entry as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
}

export const mockIntersectionObserver = (): void => {
  observers.clear();
  vi.stubGlobal('IntersectionObserver', TestIntersectionObserver);
};

/** Every observed element gets the same width. It is 0 while the element is hidden. */
export const notifyIntersection = (width: number): void => {
  observers.forEach((observer) => observer.notify(width));
};
