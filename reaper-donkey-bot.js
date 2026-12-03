
const express = require('express');
const http = require('http');
// Apply the protocol-777 container hash compatibility patch before Mineflayer loads.
require('./scripts/patch-mineflayer-hash')();
const { Server } = require('socket.io');
const mineflayer = require('@wp2508/mineflayer');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const MC_PASSWORD = process.env.MC_PASSWORD || '';

const HIGHLIGHTED_PLAYERS = {
  deadly_boxer: {
    label: 'OWNER',
    color: '#ff4757',
    bg: 'rgba(255,71,87,0.12)'
  },
  fitmc: {
    label: 'PRIORITY',
    color: '#ffa502',
    bg: 'rgba(255,165,2,0.12)'
  }
};

const config = {
  host: '8b8t.me',
  port: 25565,
  username: 'deadly_boxer',
  auth: 'offline',
  version: '26.3',
  fakeHost: '8b8t.me',
  physicsEnabled: true,
  checkTimeoutInterval: 60000,
  hideErrors: true
};

let bot = null;
let isFullyLoaded = false;
let isShiftingServers = false;
let loginDispatched = false;
let reconnectTimer = null;
let diagnosticsTimer = null;
let dupeRunning = false;
let dupeStopRequested = false;
let dupeCyclesDone = 0;
let dupeState = 'IDLE';

// --------------------------------------------------
// CYBERTECH DASHBOARD
// --------------------------------------------------

app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>REAPER // CYBERCORE</title>

<style>
:root {
  --bg:#05070b;
  --panel:#0a0e16;
  --panel2:#0e1420;
  --border:#182638;
  --cyan:#00f5ff;
  --purple:#a855f7;
  --green:#00ff9d;
  --red:#ff4267;
  --orange:#ffb000;
  --text:#dce8f5;
  --muted:#63758b;
}

* {
  box-sizing:border-box;
}

body {
  margin:0;
  background:var(--bg);
  color:var(--text);
  font-family:monospace;
  font-size:13px;
  min-height:100vh;
}

body::before {
  content:"";
  position:fixed;
  inset:0;
  background-image:
    linear-gradient(#00f5ff06 1px,transparent 1px),
    linear-gradient(90deg,#00f5ff06 1px,transparent 1px);
  background-size:35px 35px;
  pointer-events:none;
  z-index:-1;
}

.wrapper {
  max-width:1600px;
  margin:auto;
  padding:24px;
}

.topbar {
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:20px;
  flex-wrap:wrap;
  padding-bottom:22px;
  border-bottom:1px solid var(--border);
}

.brand {
  display:flex;
  align-items:center;
  gap:15px;
}

.logo {
  width:48px;
  height:48px;
  display:grid;
  place-items:center;
  background:#00f5ff12;
  border:1px solid #00f5ff66;
  color:var(--cyan);
  font-size:24px;
  border-radius:10px;
}

.brand h1 {
  font-size:20px;
  letter-spacing:3px;
  margin:0;
  color:white;
}

.brand h1 span {
  color:var(--cyan);
}

.subtitle {
  font-size:10px;
  letter-spacing:2px;
  color:var(--muted);
  margin-top:6px;
}

.header-right {
  display:flex;
  align-items:center;
  gap:18px;
}

.server-info {
  text-align:right;
}

.server-name {
  color:var(--cyan);
  font-weight:bold;
}

.server-address {
  color:var(--muted);
  font-size:11px;
  margin-top:5px;
}

.connection {
  display:flex;
  align-items:center;
  gap:8px;
  border:1px solid var(--border);
  background:var(--panel);
  padding:10px 14px;
  border-radius:6px;
  font-size:11px;
}

.connection-dot {
  width:7px;
  height:7px;
  border-radius:50%;
  background:var(--orange);
}

.connection.online .connection-dot {
  background:var(--green);
  box-shadow:0 0 10px var(--green);
}

.connection.offline .connection-dot {
  background:var(--red);
}

.section-label {
  color:var(--muted);
  font-size:10px;
  letter-spacing:2px;
  margin:25px 0 12px;
}

.stats {
  display:grid;
  grid-template-columns:repeat(4,1fr);
  gap:14px;
}

.card {
  background:linear-gradient(145deg,#0b111b,#080c13);
  border:1px solid var(--border);
  border-radius:8px;
  padding:17px;
}

.stat-title {
  color:var(--muted);
  font-size:10px;
  letter-spacing:1.5px;
  text-transform:uppercase;
}

.stat-value {
  color:white;
  font-size:25px;
  font-weight:bold;
  margin-top:12px;
  overflow-wrap:anywhere;
}

.cyan { color:var(--cyan); }
.green { color:var(--green); }
.purple { color:var(--purple); }

.stat-footer {
  color:var(--muted);
  font-size:10px;
  margin-top:9px;
}

.main-grid {
  display:grid;
  grid-template-columns:minmax(0,1.8fr) minmax(300px,1fr);
  gap:18px;
  margin-top:18px;
}

.column {
  display:flex;
  flex-direction:column;
  gap:18px;
  min-width:0;
}

.panel {
  background:var(--panel);
  border:1px solid var(--border);
  border-radius:8px;
  overflow:hidden;
}

.panel-header {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  padding:15px 18px;
  border-bottom:1px solid var(--border);
  background:#0c121c;
}

.panel-title {
  color:#eaf7ff;
  font-size:11px;
  font-weight:bold;
  letter-spacing:1.5px;
}

.panel-tag {
  color:var(--cyan);
  font-size:10px;
  border:1px solid #00f5ff33;
  background:#00f5ff0a;
  padding:4px 7px;
  border-radius:3px;
}

.terminal {
  height:430px;
  background:#030508;
  padding:15px;
  overflow-y:auto;
  font-size:12px;
  scrollbar-width:thin;
}

.log {
  line-height:1.6;
  margin:3px 0;
  overflow-wrap:anywhere;
}

.log::before {
  content:"> ";
  color:#354a60;
}

.sys { color:var(--orange); }
.srv { color:#9baec2; }
.status { color:var(--green); }
.err { color:var(--red); }

.terminal-footer {
  display:flex;
  align-items:center;
  gap:8px;
  padding:12px;
  border-top:1px solid var(--border);
  background:#080c13;
}

.terminal-input {
  flex:1;
  min-width:0;
  background:#030508;
  border:1px solid #1b2c40;
  padding:12px;
  color:var(--cyan);
  outline:none;
  border-radius:4px;
}

.terminal-input:focus {
  border-color:var(--cyan);
}

.execute-btn {
  background:var(--cyan);
  color:#02070b;
  border:none;
  padding:12px 18px;
  font-size:11px;
  font-weight:bold;
  border-radius:4px;
  cursor:pointer;
}

.roster-search {
  padding:12px;
  border-bottom:1px solid var(--border);
}

.roster-search input {
  width:100%;
  background:#030508;
  color:white;
  border:1px solid #1b2c40;
  padding:10px;
  outline:none;
  border-radius:4px;
}

#player-list {
  list-style:none;
  padding:10px;
  margin:0;
  height:300px;
  overflow-y:auto;
}

.player-item {
  display:flex;
  align-items:center;
  justify-content:space-between;
  padding:10px;
  margin-bottom:4px;
  border-radius:4px;
  gap:10px;
}

.player-item:hover {
  background:#111c2a;
}

.player-left-group {
  display:flex;
  align-items:center;
  gap:10px;
  min-width:0;
}

.status-dot {
  width:6px;
  height:6px;
  background:var(--green);
  border-radius:50%;
  flex-shrink:0;
}

.player-name {
  color:#dce8f5;
  overflow-wrap:anywhere;
}

.player-badge {
  font-size:9px;
  font-weight:bold;
  padding:4px 6px;
  border-radius:3px;
  flex-shrink:0;
}

.player-count {
  color:var(--cyan);
  border:1px solid #00f5ff33;
  padding:4px 8px;
  border-radius:4px;
  font-size:10px;
}

.diagnostic-grid {
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:10px;
  padding:14px;
}

.diagnostic-item {
  background:#050910;
  border:1px solid #172638;
  border-radius:5px;
  padding:12px;
}

.diagnostic-item.wide {
  grid-column:span 2;
}

.diagnostic-label {
  color:var(--muted);
  font-size:9px;
  letter-spacing:1.5px;
  text-transform:uppercase;
}

.diagnostic-value {
  color:var(--cyan);
  font-size:16px;
  font-weight:bold;
  margin-top:8px;
  overflow-wrap:anywhere;
}

.kit-columns {
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:12px;
  padding:14px;
}

.kit-list {
  min-width:0;
  background:#050910;
  border:1px solid #172638;
  border-radius:5px;
  padding:10px;
}

.kit-list h3 {
  margin:0 0 10px;
  font-size:10px;
  letter-spacing:1.5px;
}

.kit-list.take h3 { color:var(--green); }
.kit-list.skip h3 { color:var(--red); }

.kit-entry {
  display:flex;
  justify-content:space-between;
  gap:8px;
  padding:7px 4px;
  border-bottom:1px solid #142030;
  color:var(--text);
  overflow-wrap:anywhere;
}

.kit-entry:last-child { border-bottom:0; }
.kit-entry small { color:var(--muted); white-space:nowrap; }
.kit-empty { color:var(--muted); padding:7px 4px; }
.kit-footer {
  padding:0 14px 14px;
  color:var(--muted);
  font-size:10px;
}

.footer {
  display:flex;
  justify-content:space-between;
  gap:12px;
  flex-wrap:wrap;
  margin-top:22px;
  padding-top:15px;
  border-top:1px solid var(--border);
  color:#46576b;
  font-size:10px;
  letter-spacing:1px;
}

@media(max-width:1000px) {
  .main-grid { grid-template-columns:1fr; }
  .stats { grid-template-columns:repeat(2,1fr); }
}

@media(max-width:600px) {
  .wrapper { padding:12px; }
  .brand h1 { font-size:16px; }
  .header-right { width:100%; justify-content:space-between; }
  .stats { gap:8px; }
  .stat-value { font-size:20px; }
  .terminal { height:350px; }
  .execute-btn { padding:12px; }
}
</style>
</head>

<body>
<div class="wrapper">

<header class="topbar">
  <div class="brand">
    <div class="logo">⌘</div>
    <div>
      <h1>REAPER <span>// CYBERCORE</span></h1>
      <div class="subtitle">MINECRAFT CONTROL INTERFACE v2.0</div>
    </div>
  </div>

  <div class="header-right">
    <div class="server-info">
      <div class="server-name">8B8T NETWORK</div>
      <div class="server-address">8b8t.me : 25565</div>
    </div>

    <div class="connection" id="connection-status">
      <span class="connection-dot"></span>
      <span id="connection-text">CONNECTING</span>
    </div>
  </div>
</header>

<div class="section-label">// SYSTEM OVERVIEW</div>

<div class="stats">
  <div class="card">
    <div class="stat-title">Bot Health</div>
    <div class="stat-value green" id="stat-hp">0.0 HP</div>
    <div class="stat-footer">PLAYER STATUS</div>
  </div>

  <div class="card">
    <div class="stat-title">Hunger Level</div>
    <div class="stat-value cyan" id="stat-food">0</div>
    <div class="stat-footer">FOOD POINTS</div>
  </div>

  <div class="card">
    <div class="stat-title">Online Players</div>
    <div class="stat-value purple" id="stat-players">0</div>
    <div class="stat-footer">SERVER ROSTER</div>
  </div>

  <div class="card">
    <div class="stat-title">Coordinates</div>
    <div class="stat-value cyan" id="stat-coords"
         style="font-size:15px">0, 0, 0</div>
    <div class="stat-footer">CURRENT POSITION</div>
  </div>
</div>

<div class="main-grid">

  <div class="column">
    <section class="panel">
      <div class="panel-header">
        <div class="panel-title">⌘ LIVE TERMINAL</div>
        <span class="panel-tag">STREAM ACTIVE</span>
      </div>

      <div id="console" class="terminal"></div>

      <div class="terminal-footer">
        <input type="text" id="cmdInput"
          class="terminal-input"
          placeholder="Enter chat message..."
          autocomplete="off">
        <button id="sendBtn" class="execute-btn">SEND ↗</button>
      </div>
    </section>
  </div>

  <div class="column">

    <section class="panel">
      <div class="panel-header">
        <div class="panel-title">◈ DIAGNOSTICS</div>
        <span class="panel-tag">LIVE DATA</span>
      </div>

      <div class="diagnostic-grid">
        <div class="diagnostic-item">
          <div class="diagnostic-label">Health</div>
          <div class="diagnostic-value" id="diag-hp">0.0 HP</div>
        </div>

        <div class="diagnostic-item">
          <div class="diagnostic-label">Food</div>
          <div class="diagnostic-value" id="diag-food">0</div>
        </div>

        <div class="diagnostic-item wide">
          <div class="diagnostic-label">Position</div>
          <div class="diagnostic-value" id="diag-coords">0, 0, 0</div>
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">
        <div class="panel-title">◈ KIT / ITEM COMPATIBILITY</div>
        <button id="kit-scan-btn" class="execute-btn">SCAN DONKEY ↻</button>
      </div>
      <div class="kit-columns">
        <div class="kit-list take">
          <h3>✓ TAKEABLE (SHULKER BOXES)</h3>
          <div id="kit-take-list" class="kit-empty">Press SCAN DONKEY while its inventory is open.</div>
        </div>
        <div class="kit-list skip">
          <h3>✕ NOT TAKEABLE</h3>
          <div id="kit-skip-list" class="kit-empty">No scan yet.</div>
        </div>
      </div>
      <div class="kit-footer" id="kit-scan-status">Scanner idle. Only shulker-box stacks are collected by the current automation.</div>
    </section>

    <section class="panel">
      <div class="panel-header">
        <div class="panel-title">◈ PLAYER ROSTER</div>
        <span class="player-count" id="count-badge">0 ONLINE</span>
      </div>

      <div class="roster-search">
        <input type="text" id="searchBar"
          placeholder="Search players..."
          autocomplete="off">
      </div>

      <ul id="player-list">
        <li style="color:#63758b;padding:15px">
          Waiting for connection...
        </li>
      </ul>
    </section>

  </div>
</div>

<footer class="footer">
  <span>REAPER CYBERCORE // 8B8T NETWORK</span>
  <span>INTERFACE ONLINE</span>
</footer>

</div>

<script src="/socket.io/socket.io.js"></script>

<script>
const socket = io();

const consoleDiv = document.getElementById('console');
const input = document.getElementById('cmdInput');
const button = document.getElementById('sendBtn');
const playerListUl = document.getElementById('player-list');
const countBadge = document.getElementById('count-badge');
const searchBar = document.getElementById('searchBar');
const kitTakeList = document.getElementById('kit-take-list');
const kitSkipList = document.getElementById('kit-skip-list');
const kitScanStatus = document.getElementById('kit-scan-status');
const kitScanButton = document.getElementById('kit-scan-btn');

const statHp = document.getElementById('stat-hp');
const statFood = document.getElementById('stat-food');
const statCoords = document.getElementById('stat-coords');

const diagHp = document.getElementById('diag-hp');
const diagFood = document.getElementById('diag-food');
const diagCoords = document.getElementById('diag-coords');

const statPlayers = document.getElementById('stat-players');

const connectionStatus =
  document.getElementById('connection-status');

const connectionText =
  document.getElementById('connection-text');

let rosterCache = [];

socket.on('connect', () => {
  connectionStatus.className = 'connection online';
  connectionText.innerText = 'CONNECTED';
});

socket.on('disconnect', () => {
  connectionStatus.className = 'connection offline';
  connectionText.innerText = 'DISCONNECTED';
});

socket.on('botLog', (data) => {
  const line = document.createElement('div');
  line.className = 'log ' + data.type;

  const timestamp = new Date().toLocaleTimeString();

  line.innerText = '[' + timestamp + '] ' + data.text;

  consoleDiv.appendChild(line);

  while (consoleDiv.childNodes.length > 200) {
    consoleDiv.removeChild(consoleDiv.firstChild);
  }

  consoleDiv.scrollTop = consoleDiv.scrollHeight;
});

socket.on('updateDiagnostics', (data) => {
  const health = Number(data.health);
  const healthText = health.toFixed(1) + ' HP';

  statHp.innerText = healthText;
  diagHp.innerText = healthText;

  statFood.innerText = data.food;
  diagFood.innerText = data.food;

  statCoords.innerText = data.coords;
  diagCoords.innerText = data.coords;

  const hpColor = health <= 6 ? '#ff4267' : '#00ff9d';

  statHp.style.color = hpColor;
  diagHp.style.color = hpColor;
});

socket.on('updatePlayerList', (players) => {
  rosterCache = players;
  statPlayers.innerText = players.length;

  renderRoster(searchBar.value.trim().toLowerCase());
});

socket.on('kitCollectionResult', (data) => {
  kitTakeList.innerHTML = '';
  kitSkipList.innerHTML = '';

  const addEntry = (target, name, detail) => {
    const row = document.createElement('div');
    row.className = 'kit-entry';
    const label = document.createElement('span');
    label.textContent = name;
    const meta = document.createElement('small');
    meta.textContent = detail;
    row.append(label, meta);
    target.appendChild(row);
  };

  if (data.taken === 0) {
    kitTakeList.className = 'kit-empty';
    kitTakeList.textContent = 'No stacks confirmed taken in this pass.';
  } else {
    kitTakeList.className = '';
    addEntry(kitTakeList, 'Successfully taken', data.taken + ' stack(s)');
  }

  if (!data.skipped.length) {
    kitSkipList.className = 'kit-empty';
    kitSkipList.textContent = 'Nothing was left behind.';
  } else {
    kitSkipList.className = '';
    data.skipped.forEach(item => {
      addEntry(
        kitSkipList,
        item.name,
        'x' + item.count + ' · slot ' + item.slot
      );
      const reason = document.createElement('div');
      reason.className = 'kit-empty';
      reason.textContent = item.reason;
      kitSkipList.appendChild(reason);
    });
  }

  kitScanStatus.textContent =
    'Collection report · ' + data.taken + ' taken · ' +
    data.skipped.length + ' left behind · ' + data.scannedAt;
});

socket.on('kitScanResult', (data) => {
  const renderItems = (target, items, emptyText) => {
    target.innerHTML = '';
    if (!items || items.length === 0) {
      target.className = 'kit-empty';
      target.textContent = emptyText;
      return;
    }
    target.className = '';
    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'kit-entry';
      const name = document.createElement('span');
      name.textContent = item.name.replaceAll('_', ' ');
      const count = document.createElement('small');
      count.textContent = 'x' + item.count + ' · slot ' + item.slot;
      row.append(name, count);
      target.appendChild(row);
    });
  };

  renderItems(kitTakeList, data.takeable, 'No takeable shulker boxes found.');
  renderItems(kitSkipList, data.notTakeable, 'No unsupported items found.');
  kitScanStatus.textContent =
    'Scanned ' + data.totalStacks + ' stack(s) · ' +
    data.takeable.length + ' takeable · ' +
    data.notTakeable.length + ' not takeable · ' + data.scannedAt;
});

kitScanButton.addEventListener('click', () => {
  socket.emit('uiCommand', '!dupe scan');
});

function renderRoster(filter) {
  playerListUl.innerHTML = '';

  let visible = 0;

  rosterCache.forEach((p) => {
    if (filter && !p.name.toLowerCase().includes(filter)) {
      return;
    }

    visible++;

    const li = document.createElement('li');
    li.className = 'player-item';

    if (p.meta) {
      li.style.background = p.meta.bg;
      li.style.borderLeft = '2px solid ' + p.meta.color;
    }

    const left = document.createElement('div');
    left.className = 'player-left-group';

    const dot = document.createElement('div');
    dot.className = 'status-dot';

    if (p.meta) {
      dot.style.background = p.meta.color;
    }

    const name = document.createElement('span');
    name.className = 'player-name';
    name.innerText = p.name;

    left.appendChild(dot);
    left.appendChild(name);
    li.appendChild(left);

    if (p.meta) {
      const badge = document.createElement('span');

      badge.className = 'player-badge';
      badge.style.color = p.meta.color;
      badge.style.border = '1px solid ' + p.meta.color;
      badge.innerText = p.meta.label;

      li.appendChild(badge);
    }

    playerListUl.appendChild(li);
  });

  countBadge.innerText = filter
    ? visible + ' / ' + rosterCache.length + ' ONLINE'
    : rosterCache.length + ' ONLINE';

  if (visible === 0) {
    const empty = document.createElement('li');

    empty.style.color = '#63758b';
    empty.style.padding = '15px';
    empty.innerText = 'No matching players found.';

    playerListUl.appendChild(empty);
  }
}

searchBar.addEventListener('input', (e) => {
  renderRoster(e.target.value.trim().toLowerCase());
});

function send() {
  const val = input.value.trim();

  if (!val) return;

  socket.emit('uiCommand', val);

  input.value = '';
  input.focus();
}

button.addEventListener('click', send);

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') send();
});
</script>

</body>
</html>
  `);
});

// --------------------------------------------------
// DASHBOARD HELPERS
// --------------------------------------------------

// Promise-based delay used by the donkey state machine.
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}


function uiLog(text, type = 'srv') {
  io.emit('botLog', { text, type });
}

function broadcastLivePlayers() {
  if (!bot || !bot.players) return;

  const list = Object.keys(bot.players)
    .sort()
    .map(name => ({
      name,
      meta: HIGHLIGHTED_PLAYERS[name.toLowerCase()] || null
    }));

  io.emit('updatePlayerList', list);
}

function broadcastDiagnostics() {
  if (!bot || !isFullyLoaded || isShiftingServers) return;

  const hp = Number(bot.health || 0).toFixed(1);
  const food = bot.food ?? 0;
  const p = bot.entity?.position;

  const coords = p
    ? `${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`
    : '0.0, 0.0, 0.0';

  io.emit('updateDiagnostics', {
    health: hp,
    food,
    coords
  });
}

function stopLoops() {
  if (diagnosticsTimer) {
    clearInterval(diagnosticsTimer);
    diagnosticsTimer = null;
  }
}

function startLoops() {
  stopLoops();

  diagnosticsTimer = setInterval(
    broadcastDiagnostics,
    3000
  );
}

// --------------------------------------------------
// MINEFLAYER CONNECTION
// --------------------------------------------------

function createBotInstance() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  uiLog(
    `[System] Connecting to ${config.host}...`,
    'sys'
  );

  loginDispatched = false;
  isShiftingServers = false;
  isFullyLoaded = false;

  stopLoops();

  bot = mineflayer.createBot(config);

  bot._client.on('state', (newState) => {
    if (newState === 'configuration') {
      isShiftingServers = true;
      isFullyLoaded = false;

      stopLoops();
    }

    if (newState === 'play') {
      isShiftingServers = false;

      if (typeof bot.clearControlStates === 'function') {
        bot.clearControlStates();
      }
    }
  });

  bot.on('playerJoined', () => {
    if (isFullyLoaded) broadcastLivePlayers();
  });

  bot.on('playerLeft', () => {
    if (isFullyLoaded) broadcastLivePlayers();
  });

  bot.on('messagestr', (message, pos) => {
    if (pos === 'game_info') return;

    const cleanMsg = message.trim();

    if (cleanMsg.length > 0) {
      uiLog(`[Server] ${cleanMsg}`, 'srv');
    }

    if (cleanMsg.includes('Connecting to 8b8t')) {
      isShiftingServers = true;
      isFullyLoaded = false;

      stopLoops();
    }

    // Server password is supplied through MC_PASSWORD; never hardcode it here.
    const loginPrompt = /\/login\b|please\s+login|login\s+required|session\s+has\s+been\s+continued|password/i.test(cleanMsg);

    if (
      !isShiftingServers &&
      !loginDispatched &&
      MC_PASSWORD &&
      loginPrompt
    ) {
      loginDispatched = true;

      setTimeout(() => {
        if (
          bot &&
          bot._client?.state === 'play' &&
          !isShiftingServers
        ) {
          bot.chat(`/login ${MC_PASSWORD}`);
          uiLog('[Login] Login command sent.', 'sys');
        }
      }, 3500);
    }
  });

  bot.on('health', () => {
    if (isShiftingServers) return;

    if (!isFullyLoaded) {
      const supportsModernInput = bot.supportFeature('newPlayerInputPacket');
      uiLog(
        `[Protocol] Minecraft=${bot.version || config.version}, protocol=${bot.protocolVersion}, newPlayerInputPacket=${supportsModernInput}`,
        'sys'
      );

      isFullyLoaded = true;

      broadcastLivePlayers();
      broadcastDiagnostics();
      startLoops();

      uiLog(
        '[Status] Bot connected to the server!',
        'status'
      );
    }
  });

  bot.on('error', (err) => {
    uiLog(`[Error] ${err.message}`, 'err');
  });

  bot.on('kicked', (reason) => {
    uiLog(`[Kicked] ${String(reason)}`, 'err');
  });

  bot.on('end', (reason) => {
    uiLog(
      `[Disconnect] Connection closed: ${String(reason)}`,
      'err'
    );

    isFullyLoaded = false;
    isShiftingServers = false;
    if (dupeRunning) stopDupe();

    io.emit('updatePlayerList', []);

    stopLoops();

    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
    }

    reconnectTimer = setTimeout(() => {
      createBotInstance();
    }, 15000);
  });
}


// --------------------------------------------------
// DONKEY DUPE BOT — port of addon-template-0.1.0.jar
// One shared Mineflayer connection; no second bot is created. GUI packets are handled normally.
// Home locations: donkey-home=chest, sky-home=sky, loops=1,
// fill-first=false, sneak-ticks=4. Minecraft 1.21.11 addon workflow.
// --------------------------------------------------

const DUPE = {
  donkeyHome: 'chest',
  skyHome: 'sky',  items: ['shulker_box'],
  loops: 1,                 // 0 = continue until stopped
  fillFirst: false,         // exact JAR default
  sneakTicks: 4,
  clickToTpTicks: 4,
  afterGuiTicks: 6,
  arriveTicks: 5,
  mountRetryTicks: 4,
  beforeDropTicks: 5,
  dropTicks: 3,
  afterDropTicks: 4,
  beforeHomeTicks: 2,
  returnTicks: 15,
  skyGuiTimeoutTicks: 600,
  emptyGraceTicks: 60,
  timeoutTicks: 200,          // Allow up to 10 seconds for server home teleport.
  donkeyRadius: 12,
  minecartRadius: 64,
  teleportDistance: 8};        // Sky home may be less than 100 blocks away.

const dupeSleepTicks = ticks => sleep(Math.max(0, ticks) * 50);

function dupeLog(message, type = 'sys') {
  uiLog(`[DONKEY] ${message}`, type);
}

function dupeCheck() {
  if (dupeStopRequested) throw new Error('Stopped by operator');
  if (!bot || !bot.entity || bot._client?.state !== 'play' ||
      !isFullyLoaded || isShiftingServers) {
    throw new Error('Bot is not fully loaded in the main server');
  }
}

// Request /quota and wait for the server's 5-hour quota line.
// Fail closed if the server does not return a readable percentage.
async function dupeCheckFiveHourQuota(timeoutMs = 10000) {
  dupeCheck();
  dupeSetState('CHECK_5H_QUOTA');
  dupeLog('Checking 5-hour quota with /quota...', 'sys');

  return new Promise((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      bot.removeListener('messagestr', onMessage);
    };

    const finish = (error, percentage) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve(percentage);
    };

    const onMessage = (message) => {
      const line = String(message || '');
      const match = line.match(/\\b5h\\s*:\\s*[\\s\\S]*?(\\d+(?:\\.\\d+)?)\\s*%/i);
      if (!match) return;

      const percentage = Number(match[1]);
      if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
        finish(new Error('Server returned an invalid 5-hour quota percentage.'));
        return;
      }

      dupeLog('5-hour Dupe Quota: ' + percentage + '%', 'status');
      finish(null, percentage);
    };

    const timer = setTimeout(() => {
      finish(new Error('Timed out waiting for the 5-hour quota in /quota response; stopping safely.'));
    }, timeoutMs);

    bot.on('messagestr', onMessage);

    try {
      bot.chat('/quota');
    } catch (error) {
      finish(new Error('Could not send /quota: ' + String(error?.message || error)));
    }
  });
}

function dupeNearestEntity(names, radius) {
  if (!bot?.entity || !bot.entities) return null;
  const accepted = new Set(names.map(v => String(v).toLowerCase()));
  let nearest = null;
  let bestDistance = radius;

  for (const entity of Object.values(bot.entities)) {
    if (!entity?.position) continue;

    // Mineflayer builds may expose the mob name in different entity fields.
    const candidates = [entity.name, entity.displayName]
      .filter(value => value !== undefined && value !== null)
      .map(value => String(value).toLowerCase());

    const matches = candidates.some(value =>
      accepted.has(value) ||
      [...accepted].some(name => value.endsWith(':' + name))
    );
    if (!matches) continue;

    const distance = bot.entity.position.distanceTo(entity.position);
    if (distance < bestDistance) {
      bestDistance = distance;
      nearest = entity;
    }
  }
  return nearest;
}

function dupeFindDonkey() {
  return dupeNearestEntity(['donkey', 'mule'], DUPE.donkeyRadius);
}

function dupeFindMinecart() {
  return dupeNearestEntity(
    ['minecart', 'minecart_rideable', 'Minecart Rideable'],
    DUPE.minecartRadius
  );
}

function dupeIsDonkeyWindow(win) {
  if (!win || !Array.isArray(win.slots)) return false;
  const type = String(win.type || '').toLowerCase();
  const title = String(win.title || '').toLowerCase();
  return type.includes('horse') || type.includes('donkey') ||
    title.includes('horse') || title.includes('donkey') ||
    (Number.isInteger(win.inventoryStart) && win.slots.length > 36);
}

function dupeWaitFor(predicate, timeoutMs, label) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const timer = setInterval(() => {
      try {
        dupeCheck();
        if (predicate()) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() - started >= timeoutMs) {
          clearInterval(timer);
          reject(new Error(`Timed out waiting for ${label}`));
        }
      } catch (error) {
        clearInterval(timer);
        reject(error);
      }
    }, 100);
  });
}

function dupeSetState(next) {
  dupeState = next;
  dupeLog(`State: ${next}`);
}

function dupeFaceEntity(entity) {
  if (!entity?.position) throw new Error('Entity is unavailable');
  const height = Number(entity.height) || 1;
  const target = entity.position.offset(0, height * 0.5, 0);
  return bot.lookAt(target, true);
}

// Send exactly one normal entity interaction. The donkey path enables sneak
// first so the interaction opens its inventory instead of mounting the donkey.
async function dupeInteractEntity(entity) {
  dupeCheck();
  await dupeFaceEntity(entity);
  if (typeof bot.activateEntity !== 'function') {
    throw new Error('This Mineflayer build has no activateEntity method');
  }
  bot.activateEntity(entity);
}

function dupeWaitForDonkeyWindow(timeoutMs = 5000) {
  if (dupeIsDonkeyWindow(bot?.currentWindow)) {
    return Promise.resolve(bot.currentWindow);
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timeout);
      bot?.removeListener('windowOpen', onOpen);
    };
    const finish = (error, win) => {
      if (settled) return;
      settled = true;
      cleanup();
      error ? reject(error) : resolve(win);
    };
    const onOpen = win => {
      if (dupeIsDonkeyWindow(win)) finish(null, win);
    };
    const timeout = setTimeout(() => {
      finish(new Error('Donkey GUI did not open. Check that the donkey has a chest.'));
    }, timeoutMs);

    bot.on('windowOpen', onOpen);
  });
}

async function dupeOpenDonkey(entity) {
  if (!entity) throw new Error('No donkey or mule within 12 blocks');

  bot.clearControlStates();
  bot.setControlState('sneak', true);
  await dupeSleepTicks(DUPE.sneakTicks);
  dupeCheck();

  // The JAR aims at the centre of the donkey hitbox before interacting.
  await dupeFaceEntity(entity);
  await sleep(150);

  let lastError;
  for (let attempt = 1; attempt <= 5; attempt++) {
    dupeCheck();
    dupeLog(`Opening donkey GUI (attempt ${attempt}/5)...`);

    const opened = dupeWaitForDonkeyWindow(5000);
    try {
      await dupeInteractEntity(entity);
    } catch (interactionError) {
      await opened.catch(() => {});
      throw interactionError;
    }

    try {
      const win = await opened;
      await sleep(250);
      dupeCheck();
      if (!dupeIsDonkeyWindow(win)) throw new Error('Opened window is not a donkey GUI');
      dupeLog(`Donkey GUI opened: ${win.type || 'horse'}, ${win.slots.length} slots`, 'status');
      return win;
    } catch (error) {
      lastError = error;
      if (attempt < 5) {
        dupeLog(`GUI retry: ${error.message}`, 'err');
        await dupeSleepTicks(3);
      }
    }
  }
  throw lastError || new Error('Could not open donkey GUI after five attempts');
}

async function dupeCloseAndWaitForNextDonkeyWindow(timeoutMs = 5000) {
  const firstWindow = bot.currentWindow;
  if (firstWindow) {
    dupeLog('Closing the first GUI (ESC)...', 'status');
    const nextWindow = new Promise((resolve) => {
      let settled = false;
      const finish = (win) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        bot.removeListener('windowOpen', onOpen);
        resolve(win || null);
      };
      const onOpen = win => {
        if (dupeIsDonkeyWindow(win)) finish(win);
      };
      const timer = setTimeout(() => finish(null), timeoutMs);
      bot.on('windowOpen', onOpen);
    });

    bot.closeWindow(firstWindow);
    const secondWindow = await nextWindow;
    if (secondWindow) {
      dupeLog('A second donkey GUI opened after ESC.', 'status');
      return secondWindow;
    }
    dupeLog('No second GUI arrived after ESC.', 'err');
  } else {
    dupeLog('No first GUI was open to close with ESC.', 'err');
  }
  return null;
}

function dupeChestBounds(win) {
  if (!dupeIsDonkeyWindow(win)) throw new Error('Current window is not a donkey GUI');
  const chestStart = 2;
  const chestEnd = Number(win.inventoryStart);
  if (!Number.isInteger(chestEnd) || chestEnd <= chestStart) {
    throw new Error('Donkey has no chest equipped or slot bounds are invalid');
  }
  return { chestStart, chestEnd, playerStart: chestEnd };
}

async function dupeFillFirstPass(win) {
  const { playerStart } = dupeChestBounds(win);
  const allowed = new Set(DUPE.items.map(v => String(v).toLowerCase()));
  let moved = 0;

  for (let slot = playerStart; slot < win.slots.length; slot++) {
    dupeCheck();
    const item = win.slots[slot];
    if (!item || !allowed.has(String(item.name).toLowerCase())) continue;
    await bot.clickWindow(slot, 0, 1); // QUICK_MOVE, matching the addon.
    moved++;
    await dupeSleepTicks(1);
  }
  dupeLog(`First-pass fill complete; moved ${moved} matching stack(s).`, 'status');
}

async function dupeWaitForTeleport(origin, label) {
  const timeoutMs = DUPE.timeoutTicks * 50;
  let lastDistance = 0;
  await dupeWaitFor(() => {
    const pos = bot.entity?.position;
    if (!pos) return false;
    lastDistance = pos.distanceTo(origin);
    return lastDistance >= DUPE.teleportDistance;
  }, timeoutMs, `${label} teleport (${DUPE.teleportDistance}-block displacement; last movement ${lastDistance.toFixed(1)} blocks)`);
  dupeLog(`${label} teleport movement detected (${lastDistance.toFixed(1)} blocks).`, 'status');
}

async function dupeDismountMinecart() {
  dupeCheck();

  if (!bot.vehicle) {
    dupeLog('Already out of the minecart.', 'status');
    return;
  }

  dupeLog('Requesting minecart dismount...');
  for (let attempt = 1; attempt <= 3; attempt++) {
    dupeCheck();

    // Prefer Mineflayer's public dismount method.
    if (typeof bot.dismount === 'function') {
      try {
        bot.dismount();
      } catch (error) {
        dupeLog(`Dismount method attempt ${attempt} failed: ${error.message}`, 'err');
      }
    }

    // Wait for the server to confirm that the vehicle relationship ended.
    try {
      await dupeWaitFor(
        () => !bot.vehicle,
        2000,
        'minecart dismount'
      );
      dupeLog('Successfully exited the minecart.', 'status');
      return;
    } catch (_) {
      // Retry below; the server may not have processed the first request yet.
    }

    // Do not send the legacy steer_vehicle packet here.
    // Mineflayer's bot.dismount() selects the packet supported by this protocol.
    
    await sleep(300);
  }

  throw new Error('Still mounted in the minecart after three dismount attempts');
}

function dupeIsMinecartVehicle() {
  const name = String(bot.vehicle?.name || '').toLowerCase();
  return name === 'minecart' || name.endsWith('_minecart');
}

async function dupeMountMinecart() {
  const started = Date.now();
  let attempts = 0;
  let checks = 0;

  while (Date.now() - started < DUPE.timeoutTicks * 50) {
    dupeCheck();
    checks++;
    if (dupeIsMinecartVehicle()) {
      dupeLog('Mounted the minecart.', 'status');
      return;
    }

    // Do not mistake a donkey (or another mount) for the minecart.
    if (bot.vehicle) {
      dupeLog(`Still riding ${bot.vehicle.name || 'another entity'}; dismounting before minecart interaction.`);
      if (typeof bot.dismount === 'function') bot.dismount();
      await sleep(250);
      continue;
    }

    const cart = dupeFindMinecart();
    if (cart) {
      attempts++;
      await dupeInteractEntity(cart);
    } else if (checks % 10 === 0) {
      dupeLog('No minecart entity loaded within 64 blocks yet.');
    }

    await dupeSleepTicks(DUPE.mountRetryTicks);
  }

  throw new Error(`Could not mount a minecart (attempts: ${attempts})`);
}

function dupeChestIsEmpty(win) {
  const { chestStart, chestEnd } = dupeChestBounds(win);
  return !win.slots.slice(chestStart, chestEnd).some(Boolean);
}

async function dupeWaitForSkyGui() {
  const started = Date.now();
  const timeoutMs = DUPE.skyGuiTimeoutTicks * 50;
  let emptySince = null;

  while (Date.now() - started < timeoutMs) {
    dupeCheck();
    const win = bot.currentWindow;

    if (dupeIsDonkeyWindow(win)) {
      if (!dupeChestIsEmpty(win)) {
        dupeLog('Donkey GUI and chest contents detected at sky.', 'status');
        return win;
      }

      if (emptySince === null) emptySince = Date.now();
      if (Date.now() - emptySince >= DUPE.emptyGraceTicks * 50) {
        throw new Error('Donkey chest is still empty at sky; nothing to drop.');
      }
    } else {
      emptySince = null;
    }

    await sleep(100);
  }

  throw new Error('Donkey GUI never appeared at sky');
}

async function dupeTakeContents(win) {
  const { chestStart, chestEnd } = dupeChestBounds(win);
  await dupeSleepTicks(DUPE.beforeDropTicks);

  let moved = 0;
  let passes = 0;

  // QUICK_MOVE transfers each donkey-chest stack into the bot's own inventory.
  // Repeat because the server may update the window after each click.
  while (passes < 5) {
    dupeCheck();
    let movedThisPass = 0;

    for (let slot = chestStart; slot < chestEnd; slot++) {
      dupeCheck();
      if (!win.slots[slot]) continue;

      await bot.clickWindow(slot, 0, 1);
      moved++;
      movedThisPass++;
      await dupeSleepTicks(DUPE.dropTicks);
    }

    await sleep(250);
    if (dupeChestIsEmpty(win)) break;
    if (movedThisPass === 0) break;
    passes++;
  }

  if (!dupeChestIsEmpty(win)) {
    throw new Error('Could not transfer every donkey item; the player inventory may be full');
  }

  dupeLog(`Inventory transfer complete; ${moved} stack(s) moved into the bot inventory.`, 'status');
}

// Scan the donkey's chest slots without moving or clicking any items.
function dupeFindShulkerSlots(win) {
  const { chestStart, chestEnd } = dupeChestBounds(win);
  const matches = [];
  for (let slot = chestStart; slot < chestEnd; slot++) {
    const item = win.slots[slot];
    if (item && String(item.name || '').toLowerCase().includes('shulker_box')) {
      matches.push({ slot, name: item.name, count: item.count || 1 });
    }
  }
  return matches;
}

// Report which donkey-chest stacks the current automation can collect.
// At present, only shulker-box item stacks are supported.
function dupeScanKitInventory(win) {
  const { chestStart, chestEnd } = dupeChestBounds(win);
  const takeable = [];
  const notTakeable = [];

  for (let slot = chestStart; slot < chestEnd; slot++) {
    const item = win.slots[slot];
    if (!item) continue;

    const entry = {
      slot,
      name: String(item.name || 'unknown_item'),
      count: Number(item.count) || 1
    };

    if (entry.name.toLowerCase().includes('shulker_box')) {
      takeable.push(entry);
    } else {
      notTakeable.push(entry);
    }
  }

  return {
    takeable,
    notTakeable,
    totalStacks: takeable.length + notTakeable.length,
    scannedAt: new Date().toLocaleTimeString()
  };
}

function dupeSendKitScan() {
  const win = bot?.currentWindow;
  if (!dupeIsDonkeyWindow(win)) {
    dupeLog('Open the donkey inventory first, then run !dupe scan.', 'err');
    return;
  }

  const result = dupeScanKitInventory(win);
  io.emit('kitScanResult', result);
  dupeLog(
    'Kit scan: ' + result.takeable.length + ' takeable stack(s), ' +
    result.notTakeable.length + ' unsupported stack(s).',
    'status'
  );
}

// Find shulker boxes in the donkey's chest inventory without clicking them.
function dupeFindShulkerSlots(win) {
  const { chestStart, chestEnd } = dupeChestBounds(win);
  const matches = [];

  for (let slot = chestStart; slot < chestEnd; slot++) {
    const item = win.slots[slot];
    if (item && String(item.name || '').toLowerCase().includes('shulker_box')) {
      matches.push({
        slot,
        name: item.name,
        count: item.count || 1
      });
    }
  }
  return matches;
}

// Send forward vehicle input. A zero value releases the forward control.
function dupeVehicleInput(direction) {
  if (!bot?._client || bot._client.state !== 'play') {
    throw new Error('Minecraft connection is not ready.');
  }

  // Use Mineflayer's public control API. On modern protocol versions,
  // its physics plugin serializes the correct player_input { inputs: ... }
  // packet automatically, including while the bot is mounted.
  bot.setControlState('forward', direction > 0);
  bot.setControlState('back', direction < 0);
}

// Capture both the mounted vehicle and player positions. Depending on
// protocol/server movement updates, one may move while the other stays still.
function dupeGetMovementSnapshot() {
  const vehiclePos = bot.vehicle?.position;
  const playerPos = bot.entity?.position;

  const valid = pos =>
    pos &&
    Number.isFinite(pos.x) &&
    Number.isFinite(pos.y) &&
    Number.isFinite(pos.z);

  return {
    vehicle: valid(vehiclePos) ? vehiclePos.clone() : null,
    player: valid(playerPos) ? playerPos.clone() : null
  };
}

function dupeMovementDelta(previous, current) {
  let largestDelta = 0;
  let source = null;

  for (const key of ['vehicle', 'player']) {
    if (!previous[key] || !current[key]) continue;

    const delta = current[key].distanceTo(previous[key]);
    if (delta > largestDelta) {
      largestDelta = delta;
      source = key;
    }
  }

  return { delta: largestDelta, source };
}

// Keep sending the selected vehicle direction until the minecart/player has
// travelled 2 blocks from the position captured at the start of this phase.
async function dupeWaitForMovement(direction, timeoutMs = 30000) {
  const label = direction < 0 ? 'backward' : 'forward';
  const started = Date.now();
  const origin = dupeGetMovementSnapshot();

  while (Date.now() - started < timeoutMs) {
    dupeCheck();

    if (!dupeIsDonkeyWindow(bot.currentWindow)) {
      throw new Error('Donkey GUI closed while waiting for ' + label + ' movement.');
    }
    if (!dupeIsMinecartVehicle()) {
      throw new Error('Bot is no longer mounted in the minecart.');
    }

    dupeVehicleInput(direction);
    await sleep(50);

    const current = dupeGetMovementSnapshot();
    const movement = dupeMovementDelta(origin, current);

    if (movement.delta >= 2) {
      dupeLog(
        `Minecart travelled ${movement.delta.toFixed(2)} blocks from ${movement.source} position; releasing the 2-block ${label} movement phase.`,
        'status'
      );
      dupeVehicleInput(0);
      return true;
    }
  }

  dupeVehicleInput(0);
  return false;
}

// Keep moving in the selected direction until both tracked positions have
// been stationary for 2 seconds.
async function dupeWaitForStop(direction) {
  const label = direction < 0 ? 'backward' : 'forward';
  dupeSetState(direction < 0 ? 'BACKWARD_UNTIL_STOP' : 'FORWARD_UNTIL_STOP');

  dupeLog('Sending ' + label + ' input until minecart movement begins...', 'status');
  const started = await dupeWaitForMovement(direction, 30000);

  if (!started) {
    throw new Error('Minecart did not start moving ' + label + ' within 30 seconds.');
  }

  dupeLog(label.charAt(0).toUpperCase() + label.slice(1) + ' movement detected; monitoring until the cart stops...', 'status');

  let lastMovementAt = Date.now();
  let previous = dupeGetMovementSnapshot();

  while (true) {
    dupeCheck();

    if (!dupeIsDonkeyWindow(bot.currentWindow)) {
      throw new Error('Donkey GUI closed while monitoring minecart movement.');
    }
    if (!dupeIsMinecartVehicle()) {
      throw new Error('Bot is no longer mounted in the minecart.');
    }

    dupeVehicleInput(direction);
    await sleep(150);

    const current = dupeGetMovementSnapshot();
    const movement = dupeMovementDelta(previous, current);

    if (movement.delta >= 0.12) {
      previous = current;
      lastMovementAt = Date.now();
    }

    if (Date.now() - lastMovementAt >= 2000) {
      dupeVehicleInput(0);
      dupeLog('Minecart stop detected. Releasing ' + label + ' input.', 'status');
      return;
    }
  }
}

// Give each shulker a readable label so failed kit stacks can be identified.
function dupeTextComponent(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value.map(dupeTextComponent).filter(Boolean).join('');
  }
  if (!value || typeof value !== 'object') return '';

  const parts = [];
  if (typeof value.text === 'string') parts.push(value.text);
  if (typeof value.translate === 'string' && parts.length === 0) {
    parts.push(value.translate);
  }
  if (value.with) parts.push(dupeTextComponent(value.with));
  if (value.extra) parts.push(dupeTextComponent(value.extra));
  if (typeof value.value === 'string' && parts.length === 0) {
    parts.push(value.value);
  }
  return parts.join('');
}

function dupeItemLabel(item) {
  const custom = dupeTextComponent(item?.customName);
  const display = dupeTextComponent(item?.displayName);
  const raw = custom || display ||
    (typeof item?.name === 'string' ? item.name : '') ||
    'unknown item';

  return raw.replace(/§[0-9a-fk-or]/gi, '').trim() || 'unknown item';
}

// Transfer supported shulker stacks independently. One bad item hash must not
// abort the whole collection pass; record that exact stack and continue.
async function dupeTakeAllShulkers() {
  let transferredStacks = 0;
  const failedSlots = new Set();
  const failedItems = [];

  for (let pass = 0; pass < 5; pass++) {
    dupeCheck();

    const win = bot.currentWindow;
    if (!dupeIsDonkeyWindow(win)) {
      throw new Error('Donkey GUI closed during shulker collection.');
    }

    const found = dupeFindShulkerSlots(win)
      .filter(item => !failedSlots.has(item.slot));
    if (found.length === 0) break;

    let movedThisPass = 0;

    for (const item of found) {
      dupeCheck();

      const activeWindow = bot.currentWindow;
      if (!dupeIsDonkeyWindow(activeWindow)) {
        throw new Error('Donkey GUI closed during shulker collection.');
      }

      const currentItem = activeWindow.slots[item.slot];
      if (
        !currentItem ||
        !String(currentItem.name || '').toLowerCase().includes('shulker_box')
      ) {
        continue;
      }

      const label = dupeItemLabel(currentItem);
      const count = Number(currentItem.count) || 1;

      try {
        // QUICK_MOVE transfers this stack to the player's inventory.
        await bot.clickWindow(item.slot, 0, 1);
        await sleep(250);

        const afterClick = bot.currentWindow?.slots?.[item.slot];
        if (
          afterClick &&
          String(afterClick.name || '') === String(currentItem.name || '') &&
          Number(afterClick.count || 1) >= count
        ) {
          failedSlots.add(item.slot);
          failedItems.push({
            slot: item.slot,
            name: label,
            count,
            reason: 'Server left the stack in the donkey inventory after the click'
          });
          dupeLog(
            'LEFT IN DONKEY: ' + label + ' x' + count +
            ' at slot ' + item.slot + ' — server did not move it',
            'err'
          );
        } else {
          transferredStacks++;
          movedThisPass++;
          dupeLog('TAKEN: ' + label + ' x' + count + ' from slot ' + item.slot, 'status');
        }
      } catch (error) {
        failedSlots.add(item.slot);
        failedItems.push({
          slot: item.slot,
          name: label,
          count,
          reason: String(error?.message || error)
        });
        dupeLog(
          'LEFT / HASH ERROR: ' + label + ' x' + count +
          ' at slot ' + item.slot + ' — ' + String(error?.message || error),
          'err'
        );
      }

      await sleep(250);
    }

    await sleep(400);
    if (movedThisPass === 0 && found.every(item => failedSlots.has(item.slot))) break;
    if (movedThisPass === 0) break;
  }

  const remaining = dupeIsDonkeyWindow(bot.currentWindow)
    ? dupeFindShulkerSlots(bot.currentWindow)
    : [];

  const failedSlotSet = new Set(failedItems.map(item => item.slot));
  const notMoved = remaining
    .filter(item => !failedSlotSet.has(item.slot))
    .map(item => {
      const current = bot.currentWindow.slots[item.slot];
      return {
        slot: item.slot,
        name: dupeItemLabel(current),
        count: Number(current?.count) || item.count || 1,
        reason: 'Still in donkey inventory (possibly full player inventory or rejected transfer)'
      };
    });

  for (const item of notMoved) {
    dupeLog(
      'LEFT IN DONKEY: ' + item.name + ' x' + item.count +
      ' at slot ' + item.slot + ' — transfer did not complete',
      'err'
    );
  }

  const skipped = [...failedItems, ...notMoved];
  io.emit('kitCollectionResult', {
    taken: transferredStacks,
    skipped,
    scannedAt: new Date().toLocaleTimeString()
  });

  dupeLog(
    'Collection report: ' + transferredStacks + ' stack(s) taken, ' +
    skipped.length + ' stack(s) left behind.',
    skipped.length ? 'err' : 'status'
  );
}

async function dupeRunCycle() {
  dupeCheck();

  // Find the nearby donkey and open its inventory if it is not already open.
  let win = bot.currentWindow;

  if (!dupeIsDonkeyWindow(win)) {
    dupeSetState('FIND_DONKEY');
    let donkey = dupeFindDonkey();

    if (!donkey) {
      dupeLog('Looking for a nearby donkey/mule; no home teleport will be used.');
      await dupeWaitFor(
        () => !!dupeFindDonkey(),
        Math.max(DUPE.timeoutTicks * 50, 30000),
        'a nearby donkey or mule'
      );
      donkey = dupeFindDonkey();
    }

    if (!donkey) throw new Error('No nearby donkey or mule found.');

    dupeSetState('RIGHT_CLICK_DONKEY');
    win = await dupeOpenDonkey(donkey);

    if (!dupeIsDonkeyWindow(win) || bot.currentWindow !== win) {
      throw new Error('Donkey GUI did not remain open.');
    }
  }

  // Mount the nearby minecart if not already mounted.
  bot.setControlState('sneak', false);

  if (!dupeIsMinecartVehicle()) {
    dupeSetState('FAST_MINECART_INTERACTION');
    dupeLog('Donkey GUI open; looking for a nearby minecart...', 'status');

    const mountStarted = Date.now();
    while (Date.now() - mountStarted < 10000) {
      dupeCheck();

      if (dupeIsMinecartVehicle()) break;

      const cart = dupeFindMinecart();
      if (cart) {
        await dupeInteractEntity(cart);
        await sleep(150);
      } else {
        await sleep(150);
      }

      if (!dupeIsDonkeyWindow(bot.currentWindow)) {
        throw new Error('Donkey GUI closed while trying to mount the minecart.');
      }
    }
  }

  if (!dupeIsMinecartVehicle()) {
    throw new Error('Could not confirm that the bot mounted a minecart.');
  }
  if (!dupeIsDonkeyWindow(bot.currentWindow)) {
    throw new Error('Donkey GUI is not open after minecart interaction.');
  }

  dupeLog(
    'Minecart mounted and donkey GUI open. Starting forward-only collection loop.',
    'status'
  );

  // Test sequence: travel forward for the first pass, then reverse after
  // collection and continue using backward input on subsequent passes.
  // dupeCheck() observes !dupe stop and exits the loop cleanly.
  let movementDirection = 1;
  while (true) {
    dupeCheck();

    const fiveHourQuota = await dupeCheckFiveHourQuota();
    if (fiveHourQuota >= 100) {
      dupeLog('5-hour quota reached (100%). Automation stopped before the next loop.', 'status');
      throw new Error('Five-hour quota reached');
    }

    await dupeWaitForStop(movementDirection);

    // Closing the first donkey GUI should cause the server/addon to open
    // the second donkey GUI. Collect only after that second window arrives.
    dupeSetState('WAIT_SECOND_GUI');
    const firstWindow = bot.currentWindow;
    if (!dupeIsDonkeyWindow(firstWindow)) {
      throw new Error('First donkey GUI is not open after the minecart stops.');
    }

    const secondWindow = await dupeCloseAndWaitForNextDonkeyWindow(10000);
    if (!secondWindow || bot.currentWindow !== secondWindow) {
      throw new Error('Second donkey GUI did not open after closing the first GUI.');
    }

    await sleep(250);
    dupeCheck();
    if (!dupeIsDonkeyWindow(bot.currentWindow)) {
      throw new Error('Second GUI closed before shulker collection.');
    }

    dupeLog('Second donkey GUI is ready; starting shulker collection.', 'status');
    dupeSetState('COLLECT_SHULKERS');
    await dupeTakeAllShulkers();

    movementDirection = -1;
    dupeSetState('BACKWARD_AGAIN');
    dupeLog('Collection complete. Testing backward minecart movement now.', 'status');

    const restarted = await dupeWaitForMovement(movementDirection, 30000);
    if (!restarted) {
      throw new Error('Minecart did not resume backward movement within 30 seconds.');
    }

    dupeLog('Backward movement resumed. Waiting for the next stop.', 'status');
    // The next loop iteration continues sending forward until another stop.
  }
}

async function startDupe() {
  if (dupeRunning) {
    dupeLog('Already running.');
    return;
  }
  if (!bot || bot._client?.state !== 'play' || !isFullyLoaded || isShiftingServers) {
    dupeLog('Cannot start: bot is not fully loaded in the main server.', 'err');
    return;
  }

  dupeRunning = true;
  dupeStopRequested = false;
  dupeCyclesDone = 0;
  dupeLog(`Started. Homes: ${DUPE.donkeyHome} -> ${DUPE.skyHome}`, 'status');

  try {
    // Pre-flight: if the bot was left riding from a previous run,
    // exit the minecart before beginning the normal donkey-home cycle.
    if (bot.vehicle) {
      dupeSetState('START_DISMOUNT');
      await dupeDismountMinecart();
      await sleep(300);
    }

    dupeSetState('READY');
    while (dupeRunning && !dupeStopRequested &&
      (DUPE.loops === 0 || dupeCyclesDone < DUPE.loops)) {
      await dupeRunCycle();
    }
    if (!dupeStopRequested) dupeLog('Configured cycle count reached.', 'status');
  } catch (error) {
    if (error.message === 'Five-hour quota reached') {
      // The quota check already logged the clean stop reason.
    } else if (error.message !== 'Stopped by operator') {
      dupeLog(`Stopped: ${error.message}`, 'err');
    } else {
      dupeLog('Stopped by operator.', 'err');
    }
  } finally {
    dupeRunning = false;
    dupeStopRequested = false;
    try { bot?.setControlState('sneak', false); } catch (_) {}
    try { bot?.clearControlStates(); } catch (_) {}
    try { if (bot?.currentWindow) bot.closeWindow(bot.currentWindow); } catch (_) {}
    if (bot?.vehicle && bot._client?.state === 'play' && isFullyLoaded && !isShiftingServers) {
      try {
        await dupeDismountMinecart();
      } catch (error) {
        dupeLog(`Final dismount warning: ${error.message}`, 'err');
      }
    }
    dupeSetState('IDLE');
  }
}

function stopDupe() {
  if (!dupeRunning) {
    dupeLog('Not running.');
    return;
  }
  dupeStopRequested = true;
  try { bot?.setControlState('sneak', false); } catch (_) {}
  try { bot?.clearControlStates(); } catch (_) {}
  dupeLog('Stop requested.');
}

function handleDupeCommand(command) {
  const value = String(command || '').trim().toLowerCase();
  if (!value.startsWith('!dupe')) return false;

  if (value === '!dupe start') {
    void startDupe();
  } else if (value === '!dupe scan') {
    dupeSendKitScan();
  } else if (value === '!dupe stop') {
    stopDupe();
  } else if (value === '!dupe status') {
    dupeLog(`${dupeRunning ? 'RUNNING' : 'IDLE'} | ${dupeState} | cycles=${dupeCyclesDone}`, 'status');
  } else {
    dupeLog('Commands: !dupe start | !dupe stop | !dupe status | !dupe scan');
  }
  return true;
}


// --------------------------------------------------
// SOCKET.IO
// --------------------------------------------------

io.on('connection', (socket) => {
  uiLog('[Dashboard] Web client connected.', 'sys');

  if (isFullyLoaded && bot) {
    broadcastLivePlayers();
    broadcastDiagnostics();
  }

  socket.on('uiCommand', (cmd) => {
    if (
      typeof cmd !== 'string' ||
      !cmd.trim() ||      cmd.length > 256
    ) {
      return;
    }

    if (handleDupeCommand(cmd.trim())) return;

    if (
      bot &&
      bot._client?.state === 'play' &&
      !isShiftingServers
    ) {
      bot.chat(cmd.trim());
    } else {
      socket.emit('botLog', {
        text: '[System] Bot is not connected.',
        type: 'err'
      });
    }
  });
});

// --------------------------------------------------
// START SERVER
// --------------------------------------------------

server.listen(PORT, () => {
  console.log('======================================');
  console.log('          REAPER // CYBERCORE');
  console.log('======================================');
  console.log(`Minecraft version: ${config.version}`);
  console.log(`Dashboard: http://localhost:${PORT}`);
  console.log('======================================');

  createBotInstance();
});