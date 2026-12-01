
const express = require('express');
const http = require('http');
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
let dupePacketHold = false;
let dupePacketQueue = [];
let dupePacketClient = null;
const DUPE_GUI_PACKETS = new Set([
  'open_screen', 'open_horse_window', 'horse_screen_open',
  'window_items', 'set_slot', 'container_set_content',
  'container_set_slot', 'close_window', 'close_container'
]);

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

  // Experimental inbound GUI packet buffer. Only GUI/window packets are
  // delayed; teleport, movement, entity and passenger/mount packets pass through.
  dupePacketClient = bot._client;
  dupePacketHold = false;
  dupePacketQueue = [];
  if (dupePacketClient && !dupePacketClient.__dupePacketBufferInstalled) {
    const client = dupePacketClient;
    const originalEmit = client.emit;
    client.__dupeOriginalEmit = originalEmit;
    client.emit = function(eventName, ...args) {
      if (eventName === 'packet' && dupePacketHold) {
        const packetName = args[1]?.name;
        if (DUPE_GUI_PACKETS.has(packetName)) {
          if (!dupeFirstGuiPacketAt) {
            dupeFirstGuiPacketAt = Date.now();
            const elapsed = dupeInteractionStartedAt
              ? dupeFirstGuiPacketAt - dupeInteractionStartedAt
              : 0;
            dupeLog(`First GUI packet received: ${packetName} (${elapsed} ms after interaction).`, 'status');
          }
          dupePacketQueue.push({ packetName, args });
          return true;
        }
      }
      return originalEmit.call(this, eventName, ...args);
    };
    client.__dupePacketBufferInstalled = true;
  }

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
// One shared Mineflayer connection; no second bot is created.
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
  timeoutTicks: 100,
  donkeyRadius: 12,
  minecartRadius: 64,
  teleportDistance: 100,
  guiPacketDelayMs: 3000       // Delay GUI packet processing by 3 seconds
};

const dupeSleepTicks = ticks => sleep(Math.max(0, ticks) * 50);

let dupeInteractionStartedAt = 0;
let dupeFirstGuiPacketAt = 0;

function dupeBeginPacketHold() {
  dupePacketQueue = [];
  dupeInteractionStartedAt = Date.now();
  dupeFirstGuiPacketAt = 0;
  dupePacketHold = true;
  dupeLog(`GUI packet hold enabled; packets will be replayed after arrival and mount (initial capture window: ${DUPE.guiPacketDelayMs} ms).`, 'status');
}

function dupeFlushPacketHold() {
  dupePacketHold = false;
  const queue = dupePacketQueue.splice(0);
  const client = dupePacketClient;
  const originalEmit = client?.__dupeOriginalEmit;
  if (!client || typeof originalEmit !== 'function') {
    dupeLog('Cannot replay buffered GUI packets: protocol emitter unavailable.', 'err');
    return;
  }

  let replayed = 0;
  let skippedClose = 0;
  for (const entry of queue) {
    // A close packet generated during teleport would immediately close the
    // replayed window. Skip it for this experiment; the server may still have
    // invalidated the window, so a successful transfer is not guaranteed.
    if (entry.packetName === 'close_window' || entry.packetName === 'close_container') {
      skippedClose++;
      continue;
    }
    originalEmit.call(client, 'packet', ...entry.args);
    replayed++;
  }
  dupeLog(`Released ${replayed} buffered GUI packet(s); skipped ${skippedClose} close packet(s).`, 'status');
}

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

// The addon first aims at the entity's bounding-box centre, then sends
// the entity-at-position interaction and the normal entity interaction.
// This mirrors its fallback path when the crosshair does not directly hit.
async function dupeInteractEntity(entity) {
  dupeCheck();
  await dupeFaceEntity(entity);
  const target = entity.position.offset(0, (Number(entity.height) || 1) * 0.5, 0);

  if (typeof bot.activateEntityAt === 'function') {
    try { bot.activateEntityAt(entity, target); } catch (error) {
      dupeLog(`Interact-at fallback: ${error.message}`, 'err');
    }
  }

  if (typeof bot.activateEntity === 'function') {
    bot.activateEntity(entity);
  } else {
    throw new Error('This Mineflayer build has no activateEntity method');
  }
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
  await dupeWaitFor(() => {
    const pos = bot.entity?.position;
    return !!pos && pos.distanceTo(origin) >= DUPE.teleportDistance;
  }, timeoutMs, `${label} teleport (100-block displacement)`);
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

    // Protocol fallback: the dismount flag is bit 1 (value 0x02).
    if (bot.vehicle && bot._client?.state === 'play') {
      try {
        bot._client.write('steer_vehicle', {
          sideways: 0,
          forward: 0,
          flags: 0x02
        });
      } catch (error) {
        dupeLog(`Dismount packet fallback failed: ${error.message}`, 'err');
      }
    }

    await sleep(300);
  }

  throw new Error('Still mounted in the minecart after three dismount attempts');
}

async function dupeMountMinecart() {
  const started = Date.now();
  let attempts = 0;
  let checks = 0;

  while (Date.now() - started < DUPE.timeoutTicks * 50) {
    dupeCheck();
    checks++;
    if (bot.vehicle) {
      dupeLog('Mounted the minecart.', 'status');
      return;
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

async function dupeRunCycle() {
  dupeCheck();

  // Always travel to the configured donkey home before searching.
  // Previously the bot searched around its current position, even if it
  // had not yet travelled to /home chest.
  dupeSetState('TP_DONKEY_HOME');
  const homeCommandSentAt = Date.now();
  const homeOrigin = bot.entity.position.clone();
  bot.chat(`/home ${DUPE.donkeyHome}`);
  dupeLog(`Sent /home ${DUPE.donkeyHome}; waiting for the teleport to register...`);

  // Give the server time to accept and complete /home before checking
  // nearby entities. Some servers acknowledge the command before the
  // player position and entity list have finished updating.
  await sleep(3000);
  dupeCheck();

  const homeDistance = bot.entity.position.distanceTo(homeOrigin);
  dupeLog(
    homeDistance > 8
      ? `Home teleport movement detected (${homeDistance.toFixed(1)} blocks).`
      : `No clear position change yet; allowing extra time for /home ${DUPE.donkeyHome}...`
  );

  dupeSetState('FIND_DONKEY');
  let donkey = dupeFindDonkey();
  if (!donkey) {
    try {
      await dupeWaitFor(
        () => !!dupeFindDonkey(),
        Math.max(DUPE.timeoutTicks * 50, 30000),
        `donkey near /home ${DUPE.donkeyHome}`
      );
    } catch (error) {
      const nearby = Object.values(bot.entities || {})
        .filter(entity => entity?.position)
        .map(entity => ({
          name: entity.name || entity.displayName || 'unknown',
          distance: bot.entity.position.distanceTo(entity.position)
        }))
        .filter(entity => entity.distance <= 24)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 12)
        .map(entity => `${entity.name} (${entity.distance.toFixed(1)} blocks)`);

      dupeLog(
        nearby.length
          ? `Nearby entities: ${nearby.join(', ')}`
          : 'No entities are currently loaded within 24 blocks.',
        'err'
      );
      throw error;
    }
    donkey = dupeFindDonkey();
  }

  if (!donkey) throw new Error('Donkey entity was not detected near the donkey home');
  dupeLog(
    `Found ${donkey.name || donkey.displayName || 'donkey'} at ${donkey.position.x.toFixed(1)}, ${donkey.position.y.toFixed(1)}, ${donkey.position.z.toFixed(1)}.`,
    'status'
  );

  // Open the donkey GUI at chest, but hold its inbound GUI packets while
  // teleporting and mounting. All non-GUI packets continue normally.
  dupeSetState('HOLD_GUI_PACKETS_AT_CHEST');
  dupeBeginPacketHold();
  await dupeInteractEntity(donkey);
  dupeLog('Donkey interaction sent; waiting for the configured GUI packet delay...', 'status');
  await sleep(DUPE.guiPacketDelayMs);
  dupeCheck();
  const firstPacketMs = dupeFirstGuiPacketAt && dupeInteractionStartedAt
    ? dupeFirstGuiPacketAt - dupeInteractionStartedAt
    : null;
  dupeLog(
    `GUI delay finished: captured ${dupePacketQueue.length} GUI packet(s)` +
    (firstPacketMs === null ? '; no recognised GUI packet arrived.' : `; first packet arrived after ${firstPacketMs} ms.`),
    firstPacketMs === null ? 'err' : 'status'
  );

  // Keep the donkey GUI packets queued while travelling to sky and mounting.
  // Only replay them after the bot has arrived and mounted; this is experimental
  // client-side packet replay and does not guarantee the server keeps the window.
  dupeLog('GUI packets remain held; travelling to sky before replay.', 'status');
  await dupeSleepTicks(DUPE.afterGuiTicks);

  const origin = bot.entity.position.clone();
  dupeSetState('TP_SKY');
  bot.setControlState('sneak', false);
  bot.chat(`/home ${DUPE.skyHome}`);
  dupeLog(`Sent /home ${DUPE.skyHome}`);

  dupeSetState('WAIT_ARRIVE');
  await dupeWaitForTeleport(origin, 'sky');
  await dupeSleepTicks(DUPE.arriveTicks);

  dupeSetState('MOUNT_MINECART');
  await dupeMountMinecart();

  // Replay the GUI packets only after arriving at sky and mounting the minecart.
  dupeSetState('RELEASE_GUI_AT_SKY');
  dupeFlushPacketHold();
  await sleep(500);
  dupeCheck();

  // Check whether the replayed window is usable before attempting transfer.
  dupeSetState('CHECK_REPLAYED_DONKEY_GUI');
  if (!dupeIsDonkeyWindow(bot.currentWindow)) {
    dupeLog('Buffered packets did not restore a donkey GUI; falling back to a fresh GUI open at sky.', 'err');
    dupePacketHold = false;
    dupePacketQueue = [];
  }

  // If the server invalidated the old window during teleport, reopen normally.
  dupeSetState('FIND_DONKEY_SKY');
  let skyDonkey = dupeNearestEntity(
    ['donkey', 'mule'],
    DUPE.minecartRadius
  );

  if (!skyDonkey) {
    dupeLog('Waiting up to 30 seconds for the donkey entity to load near the sky minecart...');
    try {
      await dupeWaitFor(
        () => !!dupeNearestEntity(['donkey', 'mule'], DUPE.minecartRadius),
        Math.max(DUPE.timeoutTicks * 50, 30000),
        'donkey near the sky minecart'
      );
    } catch (error) {
      const nearby = Object.values(bot.entities || {})
        .filter(entity => entity?.position)
        .map(entity => ({
          name: entity.name || entity.displayName || 'unknown',
          distance: bot.entity.position.distanceTo(entity.position)
        }))
        .filter(entity => entity.distance <= DUPE.minecartRadius)
        .sort((x, y) => x.distance - y.distance)
        .slice(0, 15)
        .map(entity => `${entity.name} (${entity.distance.toFixed(1)} blocks)`);

      dupeLog(
        nearby.length
          ? `Sky-area entities: ${nearby.join(', ')}`
          : 'No entities are currently loaded within 64 blocks of the sky minecart.',
        'err'
      );
      throw error;
    }

    skyDonkey = dupeNearestEntity(
      ['donkey', 'mule'],
      DUPE.minecartRadius
    );
  }

  if (!skyDonkey) {
    throw new Error('Donkey was not found near the sky minecart');
  }

  dupeLog(
    `Found donkey at sky: ${skyDonkey.position.x.toFixed(1)}, ${skyDonkey.position.y.toFixed(1)}, ${skyDonkey.position.z.toFixed(1)}. Opening its GUI now...`,
    'status'
  );

  let win;
  if (dupeIsDonkeyWindow(bot.currentWindow)) {
    win = bot.currentWindow;
    dupeLog('Using the replayed donkey GUI packet state.', 'status');
  } else {
    dupeSetState('OPEN_SKY_DONKEY_GUI');
    win = await dupeOpenDonkey(skyDonkey);
  }

  dupeSetState('WAIT_GUI_SKY');
  if (!dupeIsDonkeyWindow(bot.currentWindow)) {
    throw new Error('No usable donkey GUI is open at sky');
  }
  win = bot.currentWindow;

  dupeSetState('TRANSFER_TO_INVENTORY');
  await dupeTakeContents(win);

  dupeSetState('CLOSE_GUI');
  if (bot.currentWindow) bot.closeWindow(bot.currentWindow);
  await dupeSleepTicks(DUPE.afterDropTicks);

  // This is a single transfer run: finish after the donkey inventory is
  // moved into the bot inventory. Final cleanup closes the GUI and dismounts.
  dupeCyclesDone++;
  dupeLog(`Cycle complete: ${dupeCyclesDone}${DUPE.loops ? `/${DUPE.loops}` : ''}`, 'status');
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
    if (error.message !== 'Stopped by operator') {
      dupeLog(`Stopped: ${error.message}`, 'err');
    } else {
      dupeLog('Stopped by operator.', 'err');
    }
  } finally {
    dupePacketHold = false;
    dupePacketQueue = [];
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
  } else if (value === '!dupe stop') {
    stopDupe();
  } else if (value === '!dupe status') {
    dupeLog(`${dupeRunning ? 'RUNNING' : 'IDLE'} | ${dupeState} | cycles=${dupeCyclesDone}`, 'status');
  } else {
    dupeLog('Commands: !dupe start | !dupe stop | !dupe status');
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