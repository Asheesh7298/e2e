/**
 * The selector engine that keeps a role query's matches to the ones the
 * reader agrees with. Playwright's `getByRole` and the reader, which follows
 * Chrome, can disagree on a landmark's scope and on a `disabled` state, such as
 * an element's own `aria-disabled` on a role Playwright skips;
 * the selector narrows Playwright's matches with the reader's rules.
 */

import { readSemanticsFunction, SECURE_FIELD_SELECTOR } from '@e2e-dev/dom';

export const READS_AS_SELECTOR_ENGINE = 'e2e-reads-as';

/** A fixed two-letter selector: landmark (banner, contentinfo, or any), then state (disabled, enabled, or any). */
export function readsAsSelector(role: 'banner' | 'contentinfo' | undefined, disabled: boolean | undefined): string {
  const landmark = role === 'banner' ? 'b' : role === 'contentinfo' ? 'c' : 'a';
  const state = disabled === undefined ? 'a' : disabled ? 'd' : 'e';
  return `${READS_AS_SELECTOR_ENGINE}=${landmark}${state}`;
}

/**
 * The engine behind `e2e-reads-as`: each query root is a match of the
 * query before it, kept when the reader agrees, so the query's matches keep
 * their order. Each state is read alone, so a name the reader cannot compute
 * does not cost the answer, and an editing host keeps its tag's role. A read
 * that throws cannot confirm the requested role or state.
 */
export const READS_AS_SELECTOR_ENGINE_SOURCE = `() => {
  const read = (${readSemanticsFunction.toString()});
  // From the prototype chain, since a form's field named \`nodeType\` replaces it on the form.
  const { getPrototypeOf, getOwnPropertyDescriptor } = ({}).constructor;
  const nodeTypeOf = (node) => {
    for (let proto = getPrototypeOf(node); proto !== null; proto = getPrototypeOf(proto)) {
      const descriptor = getOwnPropertyDescriptor(proto, 'nodeType');
      if (descriptor !== undefined && descriptor.get !== undefined) return descriptor.get.call(node);
    }
    return node.nodeType;
  };
  const queryAll = (root, selector) => {
    if (nodeTypeOf(root) !== 1) return [];
    const reader = { testIdAttribute: 'data-testid', secureFieldSelector: ${JSON.stringify(SECURE_FIELD_SELECTOR)} };
    const reads = (kind, expected) => {
      try {
        return read(root, { ...reader, mode: { kind } }) === expected;
      } catch {
        return false;
      }
    };
    const landmark = selector[0];
    if (landmark !== 'a' && !reads('ariaRole', landmark === 'b' ? 'banner' : 'contentinfo')) return [];
    const state = selector[1];
    if (state !== 'a' && !reads('disabled', state === 'd')) return [];
    return [root];
  };
  return { queryAll, query: (root, selector) => queryAll(root, selector)[0] ?? null };
}`;
