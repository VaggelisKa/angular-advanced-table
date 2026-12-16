import { createDocsCodeCopyIcons } from './docs-code-copy-icons';
import { addInstallOptions } from './docs-install-options';
import { copyText } from './docs-page-utils';

const COPY_RESET_DELAY_MS = 2000;

function createCopyAction(
  document: Document,
  { id, label, link = false }: { id: string; label: string; link?: boolean },
  value: () => string
): { button: HTMLButtonElement; setLabel: (target: string) => void } {
  const button = document.createElement('button');
  let reset: ReturnType<typeof setTimeout> | undefined;
  let target = label;
  let revision = 0;

  const render = (copied: boolean): void => {
    button.classList.toggle('is-copied', copied);
    button.title = `${copied ? 'Copied' : 'Copy'} ${target}`;
    button.setAttribute('aria-label', button.title);
  };
  const setLabel = (next: string): void => {
    revision += 1;
    target = next;
    clearTimeout(reset);
    render(false);
  };

  button.type = 'button';
  button.className = link ? 'docs-heading-copy' : 'docs-code-copy';
  button.dataset['testid'] = id;
  button.append(...createDocsCodeCopyIcons(document, link));
  setLabel(label);
  button.addEventListener('click', () => {
    const current = ++revision;

    void copyText(document, value()).then((copied) => {
      // The reader may already have selected another package manager.
      if (current !== revision) return;

      clearTimeout(reset);
      render(copied);

      if (copied) reset = setTimeout(() => render(false), COPY_RESET_DELAY_MS);
    });
  });

  return { button, setLabel };
}

function addHeadingLink(heading: HTMLElement, title: string, path: string): void {
  if (heading.querySelector('.docs-heading-copy')) return;

  const document = heading.ownerDocument;
  const href = (): string => {
    const url = new URL(path, document.baseURI);

    url.hash = heading.id;

    return url.href;
  };

  heading.setAttribute('aria-label', title);
  heading.append(createCopyAction(document, { id: `docs-link-${heading.id}`, label: `link to ${title}`, link: true }, href).button);
}

function addWrapToggle(block: HTMLElement, id: string, label: string, wrapped: boolean): void {
  const button = block.ownerDocument.createElement('button');
  const update = (enabled: boolean): void => {
    block.classList.toggle('is-wrapped', enabled);
    button.setAttribute('aria-pressed', String(enabled));
  };

  button.type = 'button';
  button.className = 'docs-wrap';
  button.dataset['testid'] = `docs-wrap-${id}`;
  button.textContent = 'Wrap lines';
  button.setAttribute('aria-label', `Wrap lines in ${label}`);
  button.addEventListener('click', () => update(!block.classList.contains('is-wrapped')));
  update(wrapped);
  block.append(button);
}

function addCodeActions(block: HTMLElement, id: string, label: string, starter: boolean): void {
  const code = block.querySelector('code');

  if (!code || block.querySelector('[data-docs-code-copy]')) return;

  const document = block.ownerDocument;
  const scrollArea = document.createElement('div');
  const { button, setLabel } = createCopyAction(document, { id: `docs-copy-${id}`, label }, () =>
    code.textContent.replace(/\n$/u, '')
  );

  block.classList.add('docs-code-block');
  button.setAttribute('data-docs-code-copy', '');
  scrollArea.className = 'docs-code-scroll';
  scrollArea.dataset['testid'] = `docs-scroll-${id}`;
  code.dataset['testid'] = `docs-source-${id}`;
  code.replaceWith(scrollArea);
  scrollArea.append(code);

  if (starter && block.closest('[data-testid="starter-install"]')) {
    block.classList.add('is-wrapped');
    addInstallOptions(block, code, button, (manager) => setLabel(`${manager} install command`));
  } else {
    addWrapToggle(block, id, label, starter);
  }

  block.append(button);
}

/** Walk in reading order. A heading and its examples can live in different Markdown fragments. */
export function addDocsActions(container: HTMLElement, doc: { id: string; label: string; path: string }): void {
  let section = doc.label;
  let id = doc.id;
  let index = 0;

  for (const element of container.querySelectorAll<HTMLElement>('.docs-markdown :is(h2[id], h3[id], pre), .docs-example-title[id]')) {
    if (element.tagName !== 'PRE') {
      section = element.textContent.trim();
      id = element.id;
      index = 0;

      if (element.tagName === 'H2') addHeadingLink(element, section, doc.path);
      continue;
    }

    index += 1;
    const label = element.closest('[data-testid="starter-source"]') ? 'positions-table.ts' : `${section} example ${index}`;

    addCodeActions(element, `${id}-${index}`, label, doc.id === 'quick-start');
  }
}
