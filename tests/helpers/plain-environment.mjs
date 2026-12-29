// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * JEST'S OWN NODE ENVIRONMENT, WITHOUT THE SLOW GLOBALS. A test file opts in
 * with `@jest-environment ./tests/helpers/plain-environment.mjs`, in a comment
 * that is THE VERY FIRST THING IN IT, over the copyright line. Jest reads the
 * first comment in a file and no other, and says nothing of one it did not
 * read.
 *
 * Jest runs each file in a node:vm context made the usual way, where every
 * look at a global (`Math` most of all) is first put to the sandbox object.
 * A page test that plays minutes of a game does that all the way through, and
 * it was most of what tests/titan-main spent: 16 minutes of tests, until
 * 2026-12-28. Node 22.8 on can make a context that has an ordinary global
 * object and does not ask, and that is the only thing here that is different:
 * the same modules, the same stubs, the same fake timers, and all of it still
 * counted as covered. An older Node gets the usual one, and is only slower.
 *
 * It is for a file that is slow because it runs a scene for a long time.
 */
import vm from 'node:vm';
import { TestEnvironment } from 'jest-environment-node';

const plain = (vm.constants || {}).DONT_CONTEXTIFY;

export default class PlainEnvironment extends TestEnvironment {
  constructor(config, context) {
    // (Jest's constructor makes the context itself, and takes no other.)
    const usual = vm.createContext;
    if (plain) vm.createContext = () => usual(plain);
    try {
      super(config, context);
    } finally {
      vm.createContext = usual;
    }
  }
}
