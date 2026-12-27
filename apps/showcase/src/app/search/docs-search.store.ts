import { Injectable, InjectionToken, PendingTasks, inject, signal } from '@angular/core';

import type { DocsSearchDocument } from '../docs/docs-search-index';
import { showcaseDocs, showcaseExamples, showcaseNavSections } from '../shell/showcase-navigation';
import { buildDocsSearchCorpus, buildNavGroupLabelMap } from './docs-search-corpus.util';
import type { DocsSearchCorpusEntry } from './docs-search.type';

type DocsSearchIndexModule = {
  readonly docsSearchIndex: Readonly<Record<string, DocsSearchDocument>>;
};

/** Seam over the lazy index chunk import, so that specs can exercise chunk-load failures. */
export const DOCS_SEARCH_INDEX_LOADER = new InjectionToken<() => Promise<DocsSearchIndexModule>>('DOCS_SEARCH_INDEX_LOADER', {
  providedIn: 'root',
  factory: (): (() => Promise<DocsSearchIndexModule>) => async (): Promise<DocsSearchIndexModule> =>
    import('../docs/docs-search-index')
});

/** The generated search index lives in its own lazy chunk, so shell code must never import it statically. */
@Injectable({
  providedIn: 'root'
})
export class DocsSearchStore {
  private readonly pendingTasks = inject(PendingTasks);
  private readonly loadIndex = inject(DOCS_SEARCH_INDEX_LOADER);
  private corpusPromise: Promise<readonly DocsSearchCorpusEntry[]> | null = null;
  private readonly corpusState = signal<readonly DocsSearchCorpusEntry[] | null>(null);
  private readonly corpusErrorState = signal(false);

  /** `null` until the index chunk has loaded. */
  public readonly corpus = this.corpusState.asReadonly();

  /** Cleared when a retry starts. */
  public readonly corpusError = this.corpusErrorState.asReadonly();

  /** Fire-and-forget warm-up for trigger hover/focus. */
  public preloadCorpus(): void {
    /* A failed warm-up must not surface as an unhandled rejection, and `loadCorpus` retries on the
       next call. */
    void this.loadCorpus().catch(() => undefined);
  }

  public async loadCorpus(): Promise<readonly DocsSearchCorpusEntry[]> {
    if (this.corpusPromise) {
      return this.corpusPromise;
    }

    // A pending task, so that `ApplicationRef.whenStable()` covers the in-flight chunk download.
    const removePendingTask = this.pendingTasks.add();

    this.corpusErrorState.set(false);
    this.corpusPromise = this.loadIndex()
      .then(({ docsSearchIndex }) => {
        const corpus = buildDocsSearchCorpus({
          index: docsSearchIndex,
          docs: showcaseDocs,
          examples: showcaseExamples,
          groupLabels: buildNavGroupLabelMap(showcaseNavSections)
        });

        this.corpusState.set(corpus);

        return corpus;
      })
      .catch((error: unknown) => {
        /* Dropping the promise lets the next dialog open retry a failed download. */
        this.corpusPromise = null;
        this.corpusErrorState.set(true);

        throw error;
      })
      .finally(removePendingTask);

    return this.corpusPromise;
  }
}
