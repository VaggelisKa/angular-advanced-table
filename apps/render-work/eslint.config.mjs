import { angular, angularTemplate, boundaries } from 'lint-suite/eslint';

import baseConfig, { angularOverrides } from '../../eslint.config.base.mjs';

export default [...baseConfig, ...angular, ...angularTemplate, ...boundaries, ...angularOverrides];
