'use strict';

const fs = require('fs');
const path = require('path');

function patchMineflayerHash() {
  const target = path.join(__dirname, '..', 'node_modules', '@wp2508', 'mineflayer', 'lib', 'item_hash.js');
  if (!fs.existsSync(target)) throw new Error('[PATCH] Mineflayer item_hash.js not found at ' + target);

  let source = fs.readFileSync(target, 'utf8');
  let changed = false;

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

  if (!source.includes('REAPER_TRIM_POTION_HASHES')) {
    const containerAnchor = "      case 'container': {";
    if (!source.includes(containerAnchor)) throw new Error('[PATCH] Container hash case not found; no changes made.');
    const hashCases = [
      "      // REAPER_TRIM_POTION_HASHES",
      "      case 'trim': {",
      "        const registryKey = (registryName, id, label) => {",
      "          const key = registry.registries?.[registryName]?.entries?.[id]?.key;",
      "          if (typeof key !== 'string') throw new Error('Missing ' + label + ' registry entry ' + id);",
      "          return identifier(key);",
      "        };",
      "        const materialId = data?.material?.materialId;",
      "        const patternId = data?.pattern?.patternId;",
      "        if (!Number.isInteger(materialId) || !Number.isInteger(patternId)) throw new Error('Invalid trim registry IDs');",
      "        return recordHash([",
      "          ['material', stringHash(registryKey('minecraft:trim_material', materialId, 'trim material'))],",
      "          ['pattern', stringHash(registryKey('minecraft:trim_pattern', patternId, 'trim pattern'))]",
      "        ]);",
      "      }",
      "      case 'potion_contents': {",
      "        const registryKey = (registryName, id, label) => {",
      "          const key = registry.registries?.[registryName]?.entries?.[id]?.key;",
      "          if (typeof key !== 'string') throw new Error('Missing ' + label + ' registry entry ' + id);",
      "          return identifier(key);",
      "        };",
      "        const detailsFields = details => {",
      "          if (!details || typeof details !== 'object') throw new Error('Invalid mob effect details');",
      "          const fields = [];",
      "          const amplifier = details.amplifier ?? 0;",
      "          const duration = details.duration ?? 0;",
      "          if (!Number.isInteger(amplifier) || amplifier < 0 || amplifier > 255) throw new Error('Invalid mob effect amplifier');",
      "          if (!Number.isInteger(duration)) throw new Error('Invalid mob effect duration');",
      "          if (amplifier !== 0) fields.push(['amplifier', numberHash('byte', amplifier > 127 ? amplifier - 256 : amplifier)]);",
      "          if (duration !== 0) fields.push(['duration', numberHash('int', duration)]);",
      "          if (details.ambient === true) fields.push(['ambient', booleanHash(true)]);",
      "          if (details.showParticles === false) fields.push(['show_particles', booleanHash(false)]);",
      "          if (details.showIcon != null) fields.push(['show_icon', booleanHash(details.showIcon)]);",
      "          if (details.hiddenEffect != null) fields.push(['hidden_effect', recordHash(detailsFields(details.hiddenEffect))]);",
      "          return fields;",
      "        };",
      "        const effectHash = effect => {",
      "          if (!Number.isInteger(effect?.id)) throw new Error('Invalid mob effect registry ID');",
      "          const fields = [['id', stringHash(registryKey('minecraft:mob_effect', effect.id, 'mob effect'))]];",
      "          fields.push(...detailsFields(effect.details || effect));",
      "          return recordHash(fields);",
      "        };",
      "        const fields = [];",
      "        if (data.potionId != null) fields.push(['potion', stringHash(registryKey('minecraft:potion', data.potionId, 'potion'))]);",
      "        if (data.customColor != null) fields.push(['custom_color', numberHash('int', data.customColor)]);",
      "        if (data.customEffects?.length) fields.push(['custom_effects', sequenceHash(4, 5, data.customEffects.map(effectHash))]);",
      "        if (data.customName != null) fields.push(['custom_name', stringHash(data.customName)]);",
      "        return recordHash(fields);",
      "      }",
    ].join('\n');
    source = source.replace(containerAnchor, hashCases + '\n' + containerAnchor);
    changed = true;
  }

  if (!source.includes('REAPER_NESTED_HASH_DIAGNOSTICS')) {
    const oldCall = 'patch.set(identifier(name), componentHash(name, component.data))';
    if (!source.includes(oldCall)) throw new Error('[PATCH] Component hash insertion point not found; no changes made.');
    const diagnostic = [
      'try {',
      '          patch.set(identifier(name), componentHash(name, component.data));',
      '        } catch (error) { // REAPER_NESTED_HASH_DIAGNOSTICS',
      "          throw new Error('Item template ' + itemName + ' component ' + name + ': ' + error.message + '; data=' + JSON.stringify(component.data)?.slice(0, 1200));",
      '        }'
    ].join('\n');
    source = source.replace(oldCall, diagnostic);
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(target, source);
    console.log('[PATCH] Applied container, trim, potion, and nested-component diagnostics.');
  } else {
    console.log('[PATCH] All supported hash cases and diagnostics are already present.');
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
