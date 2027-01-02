/* ESLint looks at one file at a time, but the scripts of the page share one scope: a name defined in one file is used in others.
   This reads all of them first, and gives eslint.config.js
   - the names that the files define, so that no-undef finds the misspelt ones;
   - a rule that finds the names that no file uses, which no-unused-vars cannot see. */
import fs from 'node:fs';
import { Linter } from 'eslint';

/* the scope of a file as ESLint sees it */
function readScope(file) {
  const linter = new Linter();
  const problems = linter.verify(fs.readFileSync(file, 'utf8'), { languageOptions: { sourceType: 'script' } });
  const syntaxError = problems.find(problem => problem.fatal);
  if (syntaxError) throw new Error(`${file}:${syntaxError.line}: ${syntaxError.message}`);
  return linter.getSourceCode().scopeManager;
}

/* the names a file reads from the shared scope, whichever file defines them */
function namesRead({ globalScope, scopes }) {
  return scopes
    .flatMap(scope => scope.references)
    .filter(reference => reference.isRead() && (!reference.resolved || reference.resolved.scope === globalScope))
    .map(reference => reference.identifier.name);
}

const namesDefined = ({ globalScope }) =>
  globalScope.variables.filter(variable => variable.defs.length).map(variable => variable.name);

/** files: the scripts that share the scope. usedElsewhere: names that only other code uses, such as tests. */
export function createSharedScope(files, usedElsewhere = []) {
  const scopes = files.map(readScope);
  const used = new Set([...scopes.flatMap(namesRead), ...usedElsewhere]);
  const noUnusedShared = {
    meta: { type: 'problem', messages: { unused: "'{{name}}' is not used in any file." }, schema: [] },
    create: context => ({
      'Program:exit'(node) {
        for (const variable of context.sourceCode.getScope(node).variables)
          if (variable.defs.length && !used.has(variable.name))
            context.report({ node: variable.identifiers[0], messageId: 'unused', data: { name: variable.name } });
      }
    })
  };
  return {
    globals: Object.fromEntries(scopes.flatMap(namesDefined).map(name => [name, 'writable'])),
    plugin: { rules: { 'no-unused': noUnusedShared } }
  };
}
