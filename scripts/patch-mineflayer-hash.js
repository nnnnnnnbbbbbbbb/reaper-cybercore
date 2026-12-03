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

  if (/case ['"]container['"]\s*:/.test(source)) {
    console.log('[PATCH] Container component hashing is already present.');
    return false;
  }

  const anchor = /\n\s*default:\s*\n\s*throw new Error\(['"]Persistent component Codec is not implemented['"]\)/;
  if (!anchor.test(source)) {
    throw new Error('[PATCH] Expected item_hash.js structure was not found. No changes made.');
  }

  const containerCase = `
      case 'container': {
        if (!Array.isArray(data?.contents) || data.contents.length > 256) {
          throw new Error('Invalid container component contents');
        }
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
    containerCase + '\\n      default:\\n        throw new Error(\\'Persistent component Codec is not implemented\\')'
  );

  fs.writeFileSync(target, source);
  console.log('[PATCH] Added Minecraft container component hashing.');
  return true;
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
