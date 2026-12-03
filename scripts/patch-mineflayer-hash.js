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


  if (!source.includes('REAPER_BANNER_PATTERNS')) {
    const trimAnchor = "      // REAPER_TRIM_POTION_HASHES";
    if (!source.includes(trimAnchor)) throw new Error('[PATCH] Trim/potion insertion point not found; no changes made.');
    const bannerCase = [
      "      // REAPER_BANNER_PATTERNS",
      "      case 'banner_patterns': {",
      "        const colors = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];",
      "        const entries = registry.registries?.['minecraft:banner_pattern']?.entries;",
      "        if (!Array.isArray(data.layers)) throw new Error('Invalid banner pattern layers');",
      "        const layers = data.layers.map(layer => {",
      "          const patternId = layer?.pattern?.patternId;",
      "          const colorId = layer?.colorId;",
      "          const patternKey = entries?.[patternId]?.key;",
      "          if (!Number.isInteger(patternId) || typeof patternKey !== 'string') throw new Error('Missing banner pattern registry entry ' + patternId);",
      "          if (!Number.isInteger(colorId) || !colors[colorId]) throw new Error('Invalid banner pattern color ID ' + colorId);",
      "          return recordHash([",
      "            ['pattern', stringHash(identifier(patternKey))],",
      "            ['color', stringHash(colors[colorId])]",
      "          ]);",
      "        });",
      "        return recordHash([['layers', sequenceHash(4, 5, layers)]]);",
      "      }"
    ].join('\n');
    source = source.replace(trimAnchor, bannerCase + '\n' + trimAnchor);
    changed = true;
  }

  if (!source.includes('REAPER_PROFILE_HASH')) {
    const bannerAnchor = "      // REAPER_BANNER_PATTERNS";
    if (!source.includes(bannerAnchor)) throw new Error('[PATCH] Banner pattern insertion point not found; no changes made.');
    const profileCase = [
      "      // REAPER_PROFILE_HASH: Minecraft 26.3 ResolvableProfile persistent codec hash.",
      "      case 'profile': {",
      "        const uuidHash = value => {",
      "          if (typeof value !== 'string') throw new Error('Profile UUID must be a string');",
      "          const compact = value.replace(/-/g, '');",
      "          if (!/^[0-9a-fA-F]{32}$/.test(compact)) throw new Error('Invalid profile UUID');",
      "          const raw = Buffer.from(compact, 'hex');",
      "          const bytes = Buffer.alloc(18);",
      "          bytes[0] = 16;",
      "          for (let i = 0; i < 4; i++) bytes.writeInt32LE(raw.readInt32BE(i * 4), 1 + i * 4);",
      "          bytes[17] = 17;",
      "          return crc32c(bytes);",
      "        };",
      "        const propertyHash = property => {",
      "          if (!property || typeof property !== 'object') throw new Error('Invalid profile property');",
      "          if (typeof property.name !== 'string' || typeof property.value !== 'string') throw new Error('Profile property requires name and value strings');",
      "          const fields = [['name', stringHash(property.name)], ['value', stringHash(property.value)]];",
      "          if (property.signature != null) {",
      "            if (typeof property.signature !== 'string') throw new Error('Profile property signature must be a string');",
      "            fields.push(['signature', stringHash(property.signature)]);",
      "          }",
      "          return recordHash(fields);",
      "        };",
      "        const fields = [];",
      "        const properties = data.properties == null ? [] : data.properties;",
      "        if (!Array.isArray(properties)) throw new Error('Profile properties must be an array');",
      "        const grouped = [];",
      "        for (const property of properties) {",
      "          if (!property || typeof property.name !== 'string') throw new Error('Invalid profile property name');",
      "          const previous = grouped.map(entry => entry.name).lastIndexOf(property.name);",
      "          if (previous >= 0) grouped.splice(previous + 1, 0, property);",
      "          else grouped.push(property);",
      "        }",
      "        if (data.type === 'complete') {",
      "          fields.push(['id', uuidHash(data.uuid)]);",
      "          if (typeof data.name !== 'string') throw new Error('Complete profile requires a name');",
      "          fields.push(['name', stringHash(data.name)]);",
      "        } else if (data.type === 'partial') {",
      "          if (data.uuid != null) fields.push(['id', uuidHash(data.uuid)]);",
      "          if (data.name != null) {",
      "            if (typeof data.name !== 'string') throw new Error('Partial profile name must be a string');",
      "            fields.push(['name', stringHash(data.name)]);",
      "          }",
      "        } else if (data.type === 'dynamic_name' || data.type === 'name') {",
      "          if (typeof data.name !== 'string') throw new Error('Dynamic profile requires a name');",
      "          fields.push(['name', stringHash(data.name)]);",
      "        } else if (data.type === 'dynamic_id' || data.type === 'id') {",
      "          fields.push(['id', uuidHash(data.uuid ?? data.id)]);",
      "        } else {",
      "          throw new Error('Unsupported profile type ' + data.type);",
      "        }",
      "        if (grouped.length) fields.push(['properties', sequenceHash(4, 5, grouped.map(propertyHash))]);",
      "        for (const key of ['texture', 'cape', 'elytra']) {",
      "          if (data[key] != null) fields.push([key, stringHash(identifier(data[key]))]);",
      "        }",
      "        if (data.model != null) {",
      "          if (!['slim', 'wide'].includes(data.model)) throw new Error('Invalid profile model ' + data.model);",
      "          fields.push(['model', stringHash(data.model)]);",
      "        }",
      "        return recordHash(fields);",
      "      }"
    ].join('\n');
    source = source.replace(bannerAnchor, profileCase + '\n' + bannerAnchor);
    changed = true;
  }

  // REAPER_MOB_EFFECT_26_3: protocol 777 uses the built-in registry order.
  const oldMobEffectLookup = "          const key = registry.registries?.[registryName]?.entries?.[id]?.key;";
  const replacementMobEffectLookup = [
    "          const key = registry.registries?.[registryName]?.entries?.[id]?.key;",
    "          if (typeof key === 'string') return identifier(key);",
    "          if (registryName === 'minecraft:mob_effect' && registry.version?.version === 777) {",
    "            const protocol777Effects = ['minecraft:speed', 'minecraft:slowness', 'minecraft:haste', 'minecraft:mining_fatigue', 'minecraft:strength', 'minecraft:instant_health', 'minecraft:instant_damage', 'minecraft:jump_boost', 'minecraft:nausea', 'minecraft:regeneration', 'minecraft:resistance', 'minecraft:fire_resistance', 'minecraft:water_breathing', 'minecraft:invisibility', 'minecraft:blindness', 'minecraft:night_vision', 'minecraft:hunger', 'minecraft:weakness', 'minecraft:poison', 'minecraft:wither', 'minecraft:health_boost', 'minecraft:absorption', 'minecraft:saturation', 'minecraft:glowing', 'minecraft:levitation', 'minecraft:luck', 'minecraft:unluck', 'minecraft:slow_falling', 'minecraft:conduit_power', 'minecraft:dolphins_grace', 'minecraft:bad_omen', 'minecraft:hero_of_the_village', 'minecraft:darkness', 'minecraft:trial_omen', 'minecraft:raid_omen', 'minecraft:wind_charged', 'minecraft:weaving', 'minecraft:oozing', 'minecraft:infested', 'minecraft:breath_of_the_nautilus'];",
    "            if (typeof protocol777Effects[id] === 'string') return identifier(protocol777Effects[id]);",
    "          }",
    "          throw new Error('Missing ' + label + ' registry entry ' + id);"
  ].join('\n');
  if (source.includes(oldMobEffectLookup) && !source.includes('REAPER_MOB_EFFECT_26_3')) {
    source = source.replaceAll(oldMobEffectLookup, replacementMobEffectLookup);
    source = source.replace('const hashCases = [', 'const hashCases = [\n      "      // REAPER_MOB_EFFECT_26_3",');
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
    console.log('[PATCH] Applied container, banner pattern, trim, potion, profile, and nested-component hash support.');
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
