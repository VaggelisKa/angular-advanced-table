import { NAT_EN_CONTROLS_LOCALE_LABELS } from '../common/controls.const';
import type { NatTableControlsIntl } from '../common/controls.type';
import { expectDefined } from '../test-helpers/locale-copy.helper';
import { SHIPPED_CONTROLS_LOCALES } from '../test-helpers/shipped-locales.helper';
import { resolveNatTableControlsIntl } from './controls.util';

const englishToolbar = expectDefined(NAT_EN_CONTROLS_LOCALE_LABELS.toolbar, 'English toolbar copy');

const resolveShipped = (localeId: string): NatTableControlsIntl =>
  resolveNatTableControlsIntl({ locales: SHIPPED_CONTROLS_LOCALES }, localeId);

describe('FEATURE: controls locale resolution', () => {
  describe('GIVEN: the shipped dictionaries registered under their own ids', () => {
    describe('WHEN: resolving a registered language or its regional variant', () => {
      it.each(['da', 'da-DK'])('THEN: %s resolves to the Danish dictionary', (localeId) => {
        const expected = SHIPPED_CONTROLS_LOCALES['da'];
        const resolved = resolveShipped(localeId);

        expect(resolved.toolbar).toStrictEqual(expected.toolbar);
        expect(resolved.search).toStrictEqual(expected.search);
        expect(resolved.headerActions).toStrictEqual(expected.headerActions);
      });
    });
  });

  describe('GIVEN: a config without the requested locale', () => {
    describe('WHEN: resolving an unknown locale id', () => {
      const resolved = resolveNatTableControlsIntl({ locales: { en: { toolbar: { toolbarLabel: 'Job actions' } } } }, 'zz');

      it('THEN: it falls back to the registered English copy', () => {
        expect(resolved.toolbar?.toolbarLabel).toBe('Job actions');
      });
    });

    describe('WHEN: the registry holds no English entry either', () => {
      const resolved = resolveNatTableControlsIntl({ locales: {} }, 'zz');

      it('THEN: it falls back to the built-in English copy', () => {
        expect(resolved.toolbar).toStrictEqual(englishToolbar);
      });
    });
  });
});
