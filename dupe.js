/**
 * REAPER // CYBERCORE — Donkey automation controller
 *
 * Uses an EXISTING Mineflayer bot. This file does not create a Minecraft
 * connection, log in, reconnect, or store credentials.
 *
 * Integration (inside your existing createBotInstance(), after `currentBot`
 * has connected / been assigned):
 *
 *   const { attachDupe } = require('./dupe');
 *   dupeController = attachDupe(currentBot, { log: uiLog });
 *
 * Then, in your existing dashboard `uiCommand` handler, before `bot.chat(...)`:
 *
 *   if (dupeController?.handleCommand(cmd.trim())) return;
 *
 * Dashboard commands:
 *   !dupe start
 *   !dupe stop
 *   !dupe status
 *
 * Defaults:
 *   Donkey home: chest
 *   Second home: sky
 *   Initial items to load: shulker_box
 *   Runs: 1 cycle
 *
 * IMPORTANT:
 * The server controls entity interaction, GUI layout, teleport behaviour and
 * item movement. This controller checks each stage and stops on unexpected
 * behaviour; it cannot guarantee that a server-side duplication mechanic works.
 */

'use strict';

function attachDupe(bot, options = {}) {
  if (!bot || typeof bot.chat !== 'function') {
    throw new TypeError('attachDupe requires an existing Mineflayer bot instance');
  }

  const cfg = {
    donkeyHome: options.donkeyHome || 'chest',
    skyHome: options.skyHome || 'sky',
    itemNames: options.itemNames || ['shulker_box'],
    loops: Number.isInteger(options.loops) ? options.loops : 1,
    fillFirst: options.fillFirst !== false,
    donkeyRadius: options.donkeyRadius || 12,
    cartRadius: options.cartRadius || 64,
    teleportDistance: options.teleportDistance || 20,
    timeoutMs: options.timeoutMs || 30000,
    mountRetryMs: options.mountRetryMs || 1000,
    maxMountAttempts: options.maxMountAttempts || 30,
    log: typeof options.log === 'function' ? options.log : (...args) => console.log(...args),
    isCurrent: typeof options.isCurrent === 'function' ? options.isCurrent : () => true
  };

  let running = false;
  let stopping = false;
  let cycles = 0;
  let state = 'IDLE';

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const report = (message, type = 'sys') => cfg.log(`[DUPE] ${message}`, type);
  const connected = () =>
    cfg.isCurrent() &&
    !!bot.entity &&
    bot._client?.state === 'play';

  function check() {
    if (stopping) throw new Error('Stopped by operator');
    if (!connected()) throw new Error('Bot is disconnected or no longer active');
  }

  function setState(next) {
    state = next;
    report(`State: ${next}`);
  }

  // Diagnostic only: this performs no inventory click or item movement.
  function inspectEmptyPredictionSupport() {
    const protocol = bot.registry?.protocol;
    const types = protocol?.types || {};

    report('========== INVENTORY CLICK DIAGNOSTIC ==========');
    report(`Minecraft version: ${bot.registry?.version?.minecraftVersion}`);
    report(`Protocol version: ${bot.registry?.version?.version}`);
    report(`HashedSlot available: ${!!types.HashedSlot}`);

    try {
      const util = require('util');
      report(
        'HashedSlot definition:\n' +
        util.inspect(types.HashedSlot, {
          depth: 8,
          colors: false,
          maxArrayLength: 100
        })
      );
    } catch (error) {
      report(`Could not inspect HashedSlot: ${error.message}`, 'err');
    }

    report(`Window click available: ${typeof bot.clickWindow}`);

    if (bot.currentWindow) {
      report(`Window ID: ${bot.currentWindow.id}`);
      report(`Window state ID: ${bot.currentWindow.stateId}`);
      report(`Window slots: ${bot.currentWindow.slots.length}`);
    } else {
      report('No inventory window currently open');
    }

    report('========== DIAGNOSTIC COMPLETE ==========');
  }

  function waitFor(predicate, label, timeoutMs = cfg.timeoutMs) {
    return new Promise((resolve, reject) => {
      const started = Date.now();
      const timer = setInterval(() => {
        if (stopping || !connected()) {
          clearInterval(timer);
          reject(new Error(stopping ? 'Stopped by operator' : 'Bot disconnected'));
          return;
        }

        try {
          if (predicate()) {
            clearInterval(timer);
            resolve(true);
            return;
          }
        } catch (error) {
          clearInterval(timer);
          reject(error);
          return;
        }

        if (Date.now() - started >= timeoutMs) {
          clearInterval(timer);
          reject(new Error(`Timed out waiting for ${label}`));
        }
      }, 100);
    });
  }

  function nearestEntity(names, radius) {
    if (!bot.entity) return null;

    const accepted = new Set(names.map(name => name.toLowerCase()));
    let nearest = null;
    let nearestDistance = radius;

    for (const entity of Object.values(bot.entities || {})) {
      if (!entity?.position || !accepted.has(String(entity.name || '').toLowerCase())) {
        continue;
      }

      const distance = bot.entity.position.distanceTo(entity.position);
      if (distance < nearestDistance) {
        nearest = entity;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  const findDonkey = () => nearestEntity(['donkey'], cfg.donkeyRadius);
  const findMinecart = () =>
    nearestEntity(['minecart', 'minecart_rideable'], cfg.cartRadius);

  async function goHome(name) {
    check();
    report(`Sending /home ${name}`);
    bot.chat(`/home ${name}`);
  }

  async function openDonkey(entity) {
    check();
    if (!entity) throw new Error('No donkey detected nearby');

    bot.setControlState('sneak', true);
    await sleep(200);
    bot.setControlState('sneak', false);

    await bot.lookAt(entity.position.offset(0, 1, 0), true);
    bot.activateEntity(entity);

    await waitFor(() => !!bot.currentWindow, 'donkey inventory window');
    const window = bot.currentWindow;

    if (!window) throw new Error('Donkey inventory did not open');
    report(`Opened GUI: type=${window.type}, slots=${window.slots.length}`, 'status');
    return window;
  }

  function getSlotBounds(window) {
    const playerStart = Number.isInteger(window.inventoryStart)
      ? window.inventoryStart
      : Math.max(0, window.slots.length - 36);

    // Donkey/horse windows normally reserve slots 0 and 1 for equipment.
    const containerStart = 2;

    if (playerStart <= containerStart || playerStart > window.slots.length) {
      throw new Error('Could not determine donkey inventory slot boundaries');
    }

    return { containerStart, playerStart };
  }

  async function loadItems(window) {
    const { playerStart } = getSlotBounds(window);
    const wanted = new Set(cfg.itemNames.map(name => String(name).toLowerCase()));
    let moved = 0;

    if (wanted.size === 0) {
      report('No item names configured; skipping initial load');
      return;
    }

    for (let slot = playerStart; slot < window.slots.length; slot++) {
      check();

      const item = window.slots[slot];
      if (!item || !wanted.has(String(item.name).toLowerCase())) continue;

      await bot.clickWindow(slot, 0, 1);
      moved++;
      await sleep(200);
    }

    report(`Initial load: moved ${moved} matching stack(s)`, 'status');
  }

  async function waitForTeleport(origin) {
    await waitFor(() => {
      return !!bot.entity &&
        bot.entity.position.distanceTo(origin) >= cfg.teleportDistance;
    }, 'teleport to second home');
  }

  async function mountMinecart() {
    for (let attempt = 1; attempt <= cfg.maxMountAttempts; attempt++) {
      check();

      if (bot.vehicle) {
        report('Minecart mount detected', 'status');
        return;
      }

      const minecart = findMinecart();
      if (minecart) {
        await bot.lookAt(minecart.position.offset(0, 0.5, 0), true);
        bot.activateEntity(minecart);
      }

      if (attempt % 5 === 0) {
        report(`Minecart interaction attempt ${attempt}/${cfg.maxMountAttempts}`);
      }

      await sleep(cfg.mountRetryMs);
    }

    throw new Error('Could not mount a nearby minecart');
  }

  async function emptyDonkey(window) {
    const { containerStart, playerStart } = getSlotBounds(window);
    let throwActions = 0;

    for (let pass = 0; pass < 3; pass++) {
      check();

      for (let slot = containerStart; slot < playerStart; slot++) {
        check();

        if (!window.slots[slot]) continue;

        // Window click mode 4 with mouse button 1 requests a full-stack throw.
        await bot.clickWindow(slot, 1, 4);
        throwActions++;
        await sleep(250);
      }

      await sleep(400);

      const remaining = window.slots
        .slice(containerStart, playerStart)
        .some(Boolean);

      if (!remaining) break;
    }

    const remainingSlots = window.slots
      .slice(containerStart, playerStart)
      .filter(Boolean).length;

    report(
      `Drop actions=${throwActions}; remaining occupied slots=${remainingSlots}`,
      remainingSlots ? 'err' : 'status'
    );

    if (remainingSlots > 0) {
      throw new Error('Donkey inventory did not empty; stopped safely');
    }
  }

  async function runCycle() {
    check();

    setState('GO_CHEST_HOME');
    await goHome(cfg.donkeyHome);
    await sleep(1800);

    setState('FIND_DONKEY');
    await waitFor(() => !!findDonkey(), 'donkey entity');
    let window = await openDonkey(findDonkey());

    if (cycles === 0 && cfg.fillFirst) {
      setState('LOAD_ITEMS');
      await loadItems(window);
    }

    await sleep(900);
    const origin = bot.entity.position.clone();

    setState('GO_SECOND_HOME');
    await goHome(cfg.skyHome);

    setState('WAIT_TELEPORT');
    await waitForTeleport(origin);
    await sleep(900);

    setState('MOUNT_MINECART');
    await mountMinecart();

    setState('REOPEN_DONKEY');
    const donkeyAtSecondHome = findDonkey();
    if (!donkeyAtSecondHome) {
      throw new Error('No donkey detected near the second home');
    }

    window = await openDonkey(donkeyAtSecondHome);

    setState('EMPTY_DONKEY');
    await emptyDonkey(window);

    setState('CLOSE_GUI');
    if (bot.currentWindow) bot.closeWindow(bot.currentWindow);
    await sleep(400);

    setState('DISMOUNT');
    try {
      bot.dismount();
    } catch (_) {
      // Some Mineflayer versions may not expose dismount in the same way.
    }
    try {
      bot.clearControlStates();
    } catch (_) {}

    setState('RETURN_TO_CHEST_HOME');
    await goHome(cfg.donkeyHome);
    await sleep(1800);

    cycles++;
    report(
      `Cycle completed: ${cycles}${cfg.loops ? `/${cfg.loops}` : ''}`,
      'status'
    );
  }

  async function start() {
    if (!connected()) {
      report('Cannot start: existing bot is not connected', 'err');
      return;
    }

    if (running) {
      report('Already running');
      return;
    }

    running = true;
    stopping = false;
    report('Automation started', 'status');

    try {
      while (
        running &&
        !stopping &&
        (cfg.loops === 0 || cycles < cfg.loops)
      ) {
        await runCycle();
      }

      if (!stopping) report('Configured cycle count reached', 'status');
    } catch (error) {
      if (error.message !== 'Stopped by operator') {
        report(`Stopped: ${error.message}`, 'err');
      }
    } finally {
      running = false;
      stopping = false;

      try {
        bot.clearControlStates();
      } catch (_) {}

      try {
        if (bot.currentWindow) bot.closeWindow(bot.currentWindow);
      } catch (_) {}

      setState('IDLE');
    }
  }

  function stop() {
    if (!running) {
      report('Not running');
      return;
    }

    stopping = true;
    running = false;

    try {
      bot.clearControlStates();
    } catch (_) {}

    report('Stop requested');
  }

  function handleCommand(input) {
    const command = String(input || '').trim().toLowerCase();

    if (!command.startsWith('!dupe')) return false;

    if (command === '!dupe start') {
      void start();
    } else if (command === '!dupe stop') {
      stop();
    } else if (command === '!dupe status') {
      report(
        `${running ? 'RUNNING' : 'IDLE'} | state=${state} | completed=${cycles}`,
        'status'
      );
    } else if (command === '!dupe inspect') {
      inspectEmptyPredictionSupport();
    } else {
      report('Commands: !dupe start | !dupe stop | !dupe status | !dupe inspect');
    }

    return true;
  }

  report('Controller attached to existing bot connection', 'status');

  return {
    start,
    stop,
    handleCommand,
    inspectEmptyPredictionSupport,
    getStatus: () => ({ running, stopping, state, cycles })
  };
}

module.exports = { attachDupe };

// Allow `node dupe.js` to launch the existing REAPER application.
// The main application already owns the Mineflayer connection and its
// dashboard command handler, so this file must not create a second bot.
if (require.main === module) {
  console.log('[DUPE] Launching the existing REAPER bot entry point...');
  console.log('[DUPE] Dashboard and Minecraft connection are started by reaper-donkey-bot.js.');
  console.log('[DUPE] Use !dupe start, !dupe stop, and !dupe status in the dashboard.');
  try {
    require('./reaper-donkey-bot.js');
  } catch (error) {
    console.error('[DUPE] Could not start reaper-donkey-bot.js:', error.message);
    process.exitCode = 1;
  }
}