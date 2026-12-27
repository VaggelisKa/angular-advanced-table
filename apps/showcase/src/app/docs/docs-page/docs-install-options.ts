import { highlightElement } from '../../shared/prism.util';

/** Keeps all commands usable in raw Markdown and copies just the selected one in the browser. */
export const addInstallOptions = (
  block: Element,
  code: HTMLElement,
  copy: HTMLButtonElement,
  resetCopy: (manager: string) => void
): void => {
  const commands = code.textContent
    .trim()
    .split('\n')
    .map((line) => line.replace(/^# or: /u, ''));
  const managers = ['pnpm', 'npm', 'Yarn'];

  if (commands.length !== managers.length || !managers.every((name, i) => commands[i].startsWith(`${name.toLowerCase()} `))) {
    return;
  }

  const document = block.ownerDocument;
  const options = document.createElement('span');

  options.className = 'install-options';
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', 'Package manager');
  code.setAttribute('data-testid', 'install-command');
  copy.setAttribute('data-testid', 'install-copy');
  const buttons = managers.map((name) => {
    const button = document.createElement('button');

    button.textContent = name;
    button.type = 'button';
    button.setAttribute('data-testid', `install-${name.toLowerCase()}`);

    return button;
  });

  const select = (index: number): void => {
    code.textContent = commands[index];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
    resetCopy(managers[index]);

    if (code.hasAttribute('data-docs-prism-highlighted')) {
      highlightElement(code);
    }
  };

  buttons.forEach((button, index) => button.addEventListener('click', () => select(index)));
  options.append(...buttons);
  block.prepend(options);
  select(0);
};
