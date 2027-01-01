import stylelint from 'stylelint';

const ruleName = 'nat/reduced-motion';

const messages = stylelint.utils.ruleMessages(ruleName, {
  expected: (selector, motion) =>
    `Set \`${motion}: none\` for \`${selector}\` in a later \`@media (prefers-reduced-motion: reduce)\` block of this file`
});

/** Conditions of all at-rules around a node. */
const conditionsOf = (node) => {
  const conditions = [];

  for (let { parent } = node; parent; { parent } = parent) {
    if (parent.type === 'atrule') conditions.push(parent.params);
  }

  return conditions;
};

const rule = (enabled) => (root, result) => {
  if (!enabled) return;

  const moving = new Map();

  root.walkDecls(/^(?:transition|animation)(?:-duration)?$/, (declaration) => {
    const { selectors } = declaration.parent;

    const conditions = conditionsOf(declaration);

    if (!selectors || conditions.some((condition) => condition.includes('prefers-reduced-motion: no-preference'))) return;

    const motion = declaration.prop.replace('-duration', '');
    const isOff = declaration.prop === motion ? declaration.value === 'none' : /^0m?s(?:,\s*0m?s)*$/.test(declaration.value);
    const isReduced = conditions.length === 1 && conditions[0] === '(prefers-reduced-motion: reduce)';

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
