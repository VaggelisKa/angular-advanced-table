/* eslint-disable max-lines -- docs page owns route selection, generated HTML decoration, and section navigation */
import { DOCUMENT } from '@angular/common';
import {
  Component,
  DestroyRef,
  Injector,
  SecurityContext,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild
} from '@angular/core';
import type { ElementRef } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer } from '@angular/platform-browser';
import type { SafeHtml } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { Data } from '@angular/router';

import { map } from 'rxjs';

import { findShowcaseDoc } from '../../shell/showcase-navigation';
import { PositionsTable } from '../demos/positions-table/positions-table';
import { findDocsHtmlEntry } from '../docs-html-registry';
import type { DocsHtmlHeading } from '../docs-html-registry';
import { DocsTopicExample } from '../docs-topic-example/docs-topic-example';
import type { DocsMarkdownBlock, DocsTopicBlock, DocsTopicExampleBlock } from '../topics/docs-topic.type';
import { findDocsTopicContent } from '../topics/docs-topics';
import { addDocsActions } from './docs-markdown-actions';
import { highlightMarkdownCode, shouldLetBrowserHandleLink } from './docs-page-utils';

type DocsRouteData = {
  readonly docId?: unknown;
};

type RenderedDocsMarkdownBlock = DocsMarkdownBlock & {
  readonly trustedHtml: SafeHtml;
  readonly starter?: { readonly intro: SafeHtml; readonly source: SafeHtml };
};

type RenderedDocsTopicBlock = RenderedDocsMarkdownBlock | DocsTopicExampleBlock;

const readDocsRouteData = (data: Data): DocsRouteData => ({ docId: data['docId'] });
/* Must exceed the largest `scroll-margin-top` on anchor targets so a
   just-scrolled-to section registers as the active one. */
const TOC_ACTIVE_OFFSET_PX = 100;
const PAGE_BOTTOM_EPSILON_PX = 2;

type DocsTocAnchor = {
  readonly path: string;
  readonly element: HTMLElement;
};

const restoreSanitizedHeadingIds = (html: string, headings: readonly DocsHtmlHeading[]): string => {
  let headingIndex = 0;

  return html.replace(/<h([1-6])>/g, (match: string, depth: string) => {
    if (headingIndex >= headings.length || headings[headingIndex].depth !== Number(depth)) {
      return match;
    }

    const heading = headings[headingIndex];

    headingIndex += 1;

    return `<h${depth} id="${heading.id}">`;
  });
};

@Component({
  selector: 'app-docs-page',
  imports: [DocsTopicExample, PositionsTable, RouterLink],
  templateUrl: './docs-page.html',
  styleUrl: './docs-page.css'
})
export class DocsPage {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly markdownContainer = viewChild<ElementRef<HTMLElement>>('markdownContainer');
  private readonly routeData = toSignal(this.route.data.pipe(map(readDocsRouteData)), {
    initialValue: readDocsRouteData(this.route.snapshot.data)
  });

  protected readonly doc = computed(() => {
    const docId = this.routeData().docId;

    return findShowcaseDoc(typeof docId === 'string' ? docId : undefined);
  });

  protected readonly topic = computed(() => findDocsTopicContent(this.doc().id));

  protected readonly hasTableOfContents = computed(() => (this.topic().contents?.length ?? 0) > 0);

  protected readonly activeTocPath = signal<string | null>(null);

  protected readonly renderedBlocks = computed<readonly RenderedDocsTopicBlock[]>(() =>
    this.topic().blocks.map((block) => this.renderTopicBlock(block))
  );

  private overflowObserver?: ResizeObserver;
  private tocAnchors: readonly DocsTocAnchor[] = [];

  public constructor() {
    effect(() => {
      const hasRenderedMarkdown = this.renderedBlocks().some((block) => block.kind === 'markdown');

      if (hasRenderedMarkdown) {
        untracked(() => this.decorateCodeBlocks());
      }
    });

    this.destroyRef.onDestroy(() => this.overflowObserver?.disconnect());
    afterNextRender(() => this.observePageScroll());
  }

  protected tableOfContentsHref(path: string): string {
    return path.startsWith('#') ? `${this.doc().path}${path}` : path;
  }

  protected navigateToTableOfContentsItem(event: MouseEvent, path: string): void {
    if (!path.startsWith('#') || shouldLetBrowserHandleLink(event)) {
      return;
    }

    event.preventDefault();

    const fragment = path.slice(1);

    /* The router's own anchor scrolling is instant and ignores
       `scroll-margin-top`, so opt this navigation out of it and scroll once
       the router settles — smoothly, and clear of the sticky mobile header.
       This also covers same-fragment re-navigations, which the router skips. */
    void this.router
      .navigate([], { fragment, relativeTo: this.route, scroll: 'manual' })
      .then(() => this.scrollToFragment(fragment, this.sectionScrollBehavior()));
  }

  protected decorateCodeBlocks(): void {
    afterNextRender({ write: () => this.decorateRenderedMarkdown() }, { injector: this.injector });
  }

  private renderTopicBlock(block: DocsTopicBlock): RenderedDocsTopicBlock {
    if (block.kind === 'example') {
      return block;
    }

    const entry = findDocsHtmlEntry(block.markdownPath);

    if (!entry) {
      throw new Error(`Missing generated docs HTML for ${block.markdownPath}`);
    }

    const sanitizedHtml = this.sanitizer.sanitize(SecurityContext.HTML, entry.html) ?? '';
    const html = restoreSanitizedHeadingIds(sanitizedHtml, entry.headings);

    // The two thematic breaks in the published Markdown bracket the runnable sample.
    if (block.id === 'quick-start-prose') {
      const [intro, source, ...rest] = html.split('<hr>');

      if (source && rest.length) {
        return {
          ...block,
          starter: {
            intro: this.sanitizer.bypassSecurityTrustHtml(intro),
            source: this.sanitizer.bypassSecurityTrustHtml(source)
          },
          trustedHtml: this.sanitizer.bypassSecurityTrustHtml(rest.join('<hr>'))
        };
      }
    }

    return {
      ...block,
      trustedHtml: this.sanitizer.bypassSecurityTrustHtml(html)
    };
  }

  private decorateRenderedMarkdown(): void {
    const container = this.markdownContainer()?.nativeElement;

    if (!container) {
      return;
    }

    addDocsActions(container, this.doc());
    highlightMarkdownCode(container);
    this.observeOverflow(container);
    this.scrollToCurrentFragment();
    this.refreshTableOfContentsAnchors();
  }

  private observeOverflow(container: HTMLElement): void {
    this.overflowObserver?.disconnect();

    if (typeof ResizeObserver === 'undefined') return;

    this.overflowObserver = new ResizeObserver((entries) => {
      for (const { target } of entries) {
        if (target.scrollWidth > target.clientWidth) {
          target.setAttribute('tabindex', '0');
        } else {
          target.removeAttribute('tabindex');
        }
      }
    });

    for (const code of container.querySelectorAll('.docs-code-scroll')) {
      this.overflowObserver.observe(code);
    }

    for (const region of container.querySelectorAll('.docs-table-scroll')) {
      const heading = region.previousElementSibling?.closest('h2, h3');
      const labels = Array.from(region.querySelectorAll('th'), (cell) => cell.textContent.trim());

      region.setAttribute('data-testid', 'docs-table-scroll');
      region.setAttribute('role', 'group');
      region.setAttribute('aria-label', heading?.textContent ?? labels.join(', '));
      this.overflowObserver.observe(region);
    }
  }

  private observePageScroll(): void {
    const pageWindow = this.document.defaultView;

    if (!pageWindow) {
      return;
    }

    const updateActiveSection = (): void => this.updateActiveTocPath();

    pageWindow.addEventListener('scroll', updateActiveSection, { passive: true });
    pageWindow.addEventListener('resize', updateActiveSection);
    this.destroyRef.onDestroy(() => {
      pageWindow.removeEventListener('scroll', updateActiveSection);
      pageWindow.removeEventListener('resize', updateActiveSection);
    });
  }

  private refreshTableOfContentsAnchors(): void {
    const contents = untracked(() => this.topic().contents) ?? [];

    this.tocAnchors = contents.flatMap((item) => {
      if (!item.path.startsWith('#')) {
        return [];
      }

      const element = this.document.getElementById(item.path.slice(1));

      return element ? [{ path: item.path, element }] : [];
    });
    this.updateActiveTocPath();
  }

  protected updateActiveTocPath(): void {
    const anchors = this.tocAnchors;
    const pageWindow = this.document.defaultView;

    if (!anchors.length || !pageWindow) {
      this.activeTocPath.set(null);

      return;
    }

    const pageRoot = this.document.documentElement;
    const scrollable = pageRoot.scrollHeight > pageWindow.innerHeight + PAGE_BOTTOM_EPSILON_PX;

    if (scrollable && pageWindow.innerHeight + pageWindow.scrollY >= pageRoot.scrollHeight - PAGE_BOTTOM_EPSILON_PX) {
      this.activeTocPath.set(anchors[anchors.length - 1].path);

      return;
    }

    let activePath = anchors[0].path;

    for (const anchor of anchors) {
      if (anchor.element.getBoundingClientRect().top > TOC_ACTIVE_OFFSET_PX) {
        break;
      }

      activePath = anchor.path;
    }

    this.activeTocPath.set(activePath);
  }

  private scrollToCurrentFragment(): void {
    const fragment = this.route.snapshot.fragment;

    if (fragment) {
      queueMicrotask(() => this.scrollToFragment(fragment));
    }
  }

  private scrollToFragment(fragment: string, behavior: ScrollBehavior = 'auto'): void {
    this.document.getElementById(fragment)?.scrollIntoView({ behavior, block: 'start' });
  }

  private sectionScrollBehavior(): ScrollBehavior {
    const pageWindow = this.document.defaultView;

    if (typeof pageWindow?.matchMedia !== 'function') {
      return 'smooth';
    }

    return pageWindow.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }
}
