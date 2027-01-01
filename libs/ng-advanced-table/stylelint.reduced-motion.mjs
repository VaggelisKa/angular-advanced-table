import stylelint from 'stylelint';

const ruleName = 'nat/reduced-motion';

const messages = stylelint.utils.ruleMessages(ruleName, {
  expected: (selector, motion) =>
    `Set \`${motion}: none\` for \`${selector}\` in a later \`@media (prefers-reduced-motion: reduce)\` block of this file`
});

const isInMedia = (node, query) => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (parent.name === 'media' && parent.params.includes(query)) return true;
  }

  return false;
};

const rule = (enabled) => (root, result) => {
  if (!enabled) return;

  const moving = new Map();

  root.walkDecls(/^(?:transition|animation)(?:-duration)?$/, (declaration) => {
    const { selectors } = declaration.parent;

    if (!selectors || isInMedia(declaration, 'prefers-reduced-motion: no-preference')) return;

    const motion = declaration.prop.replace('-duration', '');
    const isOff = declaration.prop === motion ? declaration.value === 'none' : /^0m?s(?:,\s*0m?s)*$/.test(declaration.value);
    const isReduced = isInMedia(declaration, 'prefers-reduced-motion: reduce');

    for (const selector of selectors) {
      const key = `${motion} ${selector}`;

      if (isOff) {
        if (isReduced) moving.delete(key);
      } else {
        moving.set(key, { declaration, selector, motion });
      }
    }
  });

  for (const { declaration, selector, motion } of moving.values()) {
    stylelint.utils.report({
      ruleName,
      result,
      node: declaration,
      message: messages.expected(selector, motion)
    });
  }
};

rule.ruleName = ruleName;
rule.messages = messages;

export default stylelint.createPlugin(ruleName, rule);
