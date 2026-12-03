'use strict';

const fs = require('fs');
const path = require('path');

function patchMineflayerHash() {
  const target = path.join(__dirname, '..', 'node_modules', '@wp2508', 'mineflayer', 'lib', 'item_hash.js');
  if (!fs.existsSync(target)) throw new Error('[PATCH] Mineflayer item_hash.js not found at ' + target);

  let source = fs.readFileSync(target, 'utf8');
  let changed = false;

  // Add container hashing only for package versions that do not already include it.
  if (!/case ['"]container['"]\s*:/.test(source)) {
    const anchor = /\n\s*default:\s*\n\s*throw new Error\(['"]Persistent component Codec is not implemented['"]\)/;
    if (!anchor.test(source)) throw new Error('[PATCH] Container insertion point not found; no changes made.');
    const containerCase = [
      "      case 'container': {",
      "        if (data.contents.length > 256) throw new Error('Container exceeds 256 slots');",
      '        const slots = [];',
      '        data.contents.forEach((item, slot) => {',
      '          if (item != null) {',
      '            slots.push(recordHash([[\"slot\", numberHash(\"int\", slot)], [\"item\", templateHash(item)]]));',
      '          }',
      '        });',
      '        return sequenceHash(4, 5, slots);',
      '      }'
    ].join('\n');
    source = source.replace(anchor, '\n' + containerCase + "\n      default:\n        throw new Error('Persistent component Codec is not implemented')");
    changed = true;
  }

  // Add nested-item context while preserving every component in the hash.
  if (!source.includes('REAPER_NESTED_HASH_DIAGNOSTICS')) {
    const oldCall = 'patch.set(identifier(name), componentHash(name, component.data))';
    if (!source.includes(oldCall)) throw new Error('[PATCH] Component hash insertion point not found; no changes made.');
    const replacement = [
      'try {',
      '          patch.set(identifier(name), componentHash(name, component.data));',
      '        } catch (error) { // REAPER_NESTED_HASH_DIAGNOSTICS',
      "          throw new Error('Item template ' + itemName + ' component ' + name + ': ' + error.message + '; data=' + JSON.stringify(component.data)?.slice(0, 1200));",
      '        }'
    ].join('\n');
    source = source.replace(oldCall, replacement);
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(target, source);
    console.log('[PATCH] Applied container compatibility and nested-component diagnostics.');
  } else {
    console.log('[PATCH] Container compatibility and diagnostics are already present.');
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
