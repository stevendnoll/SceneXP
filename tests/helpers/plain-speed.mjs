// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A PAGE'S OWN MODULE, AT THE SPEED IT HAS IN A BROWSER. Inside Jest's
 * sandbox each look at a global (`Math` most of all) goes the long way round,
 * so code that is nearly all arithmetic is many times slower there than
 * anywhere it will ever run. Five Lanterns' mist, rain and leaves are a tenth
 * of a millisecond a frame, and were half of what its page tests spent.
 *
 * `loadAtPlainSpeed(url, globals)` evaluates the file, and whatever it
 * imports, in a node:vm context of its own, as real-three.mjs does three.js,
 * and returns its exports. It is the same code, and every line of it runs. A
 * thrown error is thrown to the test. `globals` is read as it is asked for, so
 * `{ get THREE() { return globalThis.THREE; } }` is whichever the test has
 * installed by then.
 *
 * What it makes belongs to another realm: `Array.isArray` and
 * `ArrayBuffer.isView` know it, and `instanceof` does not. And it is not
 * counted as covered here, so this is for a module with a suite of its own.
 */
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export async function loadAtPlainSpeed(url, globals = {}) {
  // (One made the usual way asks its sandbox about every global, which is the
  // whole of what is slow. Node 22.8 on can make one that does not. An older
  // one is only slower.)
  const context = vm.createContext((vm.constants || {}).DONT_CONTEXTIFY);
  context.console = console;
  Object.defineProperties(context, Object.getOwnPropertyDescriptors(globals));
  const modules = new Map();
  const moduleAt = (at) => {
    const file = fileURLToPath(at);
    if (!modules.has(file)) {
      const made = new vm.SourceTextModule(readFileSync(file, 'utf8'), { context, identifier: file });
      made.from = at;
      modules.set(file, made);
    }
    return modules.get(file);
  };
  const root = moduleAt(url);
  await root.link((name, asking) => moduleAt(new URL(name, asking.from)));
  await root.evaluate();
  return { ...root.namespace };
}
