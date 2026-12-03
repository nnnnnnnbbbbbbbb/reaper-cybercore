'use strict';

const fs = require('fs');
const path = require('path');

function patchMineflayerHash() {
  const target = path.join(
    __dirname,
    '..',
    'node_modules',
    '@wp2508',
    'mineflayer',
    'lib',
    'item_hash.js'
  );

  if (!fs.existsSync(target)) {
    throw new Error('[PATCH] Mineflayer item_hash.js not found at ' + target);
  }

  let source = fs.readFileSync(target, 'utf8');
  let changed = false;

  // Older package builds may not include container component hashing.
  if (!/case ['"]container['"]\s*:/.test(source)) {
    const anchor = /\n\s*default:\s*\n\s*throw new Error\(['"]Persistent component Codec is not implemented['"]\)/;
    if (!anchor.test(source)) {
      throw new Error('[PATCH] Expected container insertion point was not found. No changes made.');
    }

    const containerCase = `
      case 'container': {
        if (data.contents.length > 256) throw new Error('Container exceeds 256 slots');
        const slots = [];
        data.contents.forEach((item, slot) => {
          if (item != null) {
            slots.push(recordHash([
              ['slot', numberHash('int', slot)],
              ['item', templateHash(item)]
            ]));
          }
        });
        return sequenceHash(4, 5, slots);
      }`;

    source = source.replace(
      anchor,
      containerCase + "\n      default:\n        throw new Error('Persistent component Codec is not implemented')"
    );
    changed = true;
  }

  // Preserve the outer container error while adding the exact nested item and
  // component that failed. This does not omit or alter any component hash.
  const oldHashCall = "patch.set(identifier(name), componentHash(name, component.data))";
  const contextualHashCall = `try {
          patch.set(identifier(name), componentHash(name, component.data));
        } catch (error) {
          throw new Error('Item template ' + itemName + ' component ' + name + ': ' + error.message + '; data=' + JSON.stringify(component.data)?.slice(0, 1200));
        }`;

  if (!source.includes("Item template ' + itemName + ' component ' + name + ':')) {
    if (!source.includes(oldHashCall)) {
      throw new Error('[PATCH] Expected component hash call was not found. No changes made.');
    }
    source = source.replace(oldHashCall, contextualHashCall);
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(target, source);
    console.log('[PATCH] Applied container hashing and nested-component diagnostics.');
  } else {
    console.log('[PATCH] Container hashing and nested-component diagnostics are already present.');
  }

  return changed;
}

module.exports = patchMineflayerHash;

if (require.main === module) {
  try {
    patchMineflayerHash();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
