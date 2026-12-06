// ══════════════════════════════════════════
// LOBBY.JS — Setup de jugadores y arranque
// ══════════════════════════════════════════
console.log('lobby.js cargado');
let lobbyEventsInitialized = false;

function updatePlayerCountDisplay() {
  const valueEl = document.getElementById('num-players-value');
  const minusBtn = document.getElementById('count-minus');
  const plusBtn = document.getElementById('count-plus');
  if (valueEl) valueEl.textContent = state.numPlayers;
  if (minusBtn) minusBtn.disabled = state.numPlayers <= 2;
  if (plusBtn) plusBtn.disabled = state.numPlayers >= MAX_PLAYERS;
}

// Jugadores disponibles en un puesto, según el modo (Iconos filtra)
function availableForPosition(pos) {
  const f = modeFilter();
  const all = getDemoPlayersForPosition(pos);
  return f ? all.filter(f).length : all.length;
}

// Cuántos se pueden saltar en un puesto sin dejar a nadie sin jugador para comprar
function skipCapacity(pos) {
  return availableForPosition(pos) - state.numPlayers;
}

// Saltos reales de un puesto: lo elegido, recortado por lo que alcanza (∞ = todos menos los que se compran)
function skipsFor(pos) {
  return Math.max(0, Math.min(state.maxSkips, skipCapacity(pos)));
}

// El tope para elegir 3, 4 o 5 lo pone el puesto con menos jugadores
function minSkipCapacity() {
  return Math.min(...state.positionOrder.map(skipCapacity));
}

// Opciones que se pueden elegir: 2 siempre, 3–5 si alcanzan los jugadores, ∞ siempre
function allowedSkipOptions() {
  const cap = minSkipCapacity();
  return SKIP_OPTIONS.filter((v, i) => i === 0 || v === Infinity || v <= cap);
}

function skipLabel(v) {
  return v === Infinity ? '∞' : String(v);
}

function updateSkipsDisplay() {
  const cap = minSkipCapacity();
  // Si ya no alcanza para el valor elegido, baja al mayor posible (nunca menos de 2)
  if (state.maxSkips !== Infinity && state.maxSkips > cap) {
    state.maxSkips = Math.max(SKIP_OPTIONS[0], ...SKIP_OPTIONS.filter(v => v !== Infinity && v <= cap));
  }
  const opts = allowedSkipOptions();
  const i = opts.indexOf(state.maxSkips);
  const valueEl = document.getElementById('skips-value');
  const minusBtn = document.getElementById('skips-minus');
  const plusBtn = document.getElementById('skips-plus');
  if (valueEl) {
    valueEl.textContent = skipLabel(state.maxSkips);
    valueEl.title = state.maxSkips === Infinity
      ? 'En cada puesto se pueden saltar todos menos los que hacen falta para que cada uno compre'
      : `Hasta ${state.maxSkips} saltos en cada puesto`;
  }
  if (minusBtn) minusBtn.disabled = i <= 0;
  if (plusBtn) plusBtn.disabled = i >= opts.length - 1;
}

function updateBudgetDisplay() {
  const valueEl = document.getElementById('budget-value');
  const minusBtn = document.getElementById('budget-minus');
  const plusBtn = document.getElementById('budget-plus');
  if (valueEl) valueEl.textContent = `${BUDGET}M`;
  if (minusBtn) minusBtn.disabled = BUDGET <= BUDGET_MIN;
  if (plusBtn) plusBtn.disabled = BUDGET >= BUDGET_MAX;
}

function renderPlayerSetup() {
  const n = state.numPlayers;
  const grid = document.getElementById('players-setup');
  if (!grid) {
    console.warn('No se encontró el contenedor players-setup');
    return;
  }

  // Al sumar o sacar gente se conserva lo que ya se eligió; solo se anima la ficha nueva
  const previas = [...grid.children].map(c => ({
    name: c.querySelector('.field-input').value,
    icon: Number(c.querySelector('.icon-ball.sel').dataset.icon),
  }));
  const iconCount = getIconCount(n);

  grid.innerHTML = '';

  for (let i = 0; i < n; i++) {
    const prev = previas[i];
    const sel = prev && prev.icon < iconCount ? prev.icon : i;
    const card = document.createElement('div');
    card.className = `card${prev ? '' : ' nueva'}`;
    card.style.cssText = `--pc:${PLAYER_COLORS[sel]};--i:${i - previas.length}`;
    card.innerHTML = `
      <div class="card-num">${i + 1}</div>
      <div class="card-body">
        <input class="field-input" type="text" id="p-name-${i}" aria-label="Nombre del jugador ${i + 1}" placeholder="Jugador ${i + 1}" />
        <div class="icons">
          ${PLAYER_ICONS.slice(0, iconCount).map((iconPath, ci) => `
            <button type="button" class="icon-ball ${ci === sel ? 'sel' : ''}"
                 data-player="${i}" data-icon="${ci}"
                 title="${COLOR_NAMES[ci]}">
              <img src="${iconPath}" alt="${COLOR_NAMES[ci]}" />
            </button>
          `).join('')}
        </div>
      </div>`;
    card.querySelector('.field-input').value = prev ? prev.name : `Jugador ${i + 1}`;
    grid.appendChild(card);
  }

  grid.querySelectorAll('.icon-ball').forEach(sw => {
    sw.addEventListener('click', () => {
      const card = sw.closest('.card');
      card.querySelector('.icon-ball.sel')?.classList.remove('sel');
      sw.classList.add('sel');
      card.style.setProperty('--pc', PLAYER_COLORS[sw.dataset.icon]);
    });
  });

  updatePlayerCountDisplay();
  updateSkipsDisplay();
  updateStartBtn();
}

function updateStartBtn() {
  const startBtn = document.getElementById('start-btn');
  if (startBtn) {
    startBtn.disabled = false;
  } else {
    console.error('updateStartBtn: start button no encontrado');
  }
}
function initLobbyEvents() {
  if (lobbyEventsInitialized) return;
  lobbyEventsInitialized = true;
  console.log('initLobbyEvents running - document.readyState=', document.readyState);

  const minusBtn = document.getElementById('count-minus');
  const plusBtn = document.getElementById('count-plus');
  const startBtn = document.getElementById('start-btn');

  if (minusBtn) {
    minusBtn.addEventListener('click', () => {
      if (state.numPlayers > 2) {
        state.numPlayers -= 1;
        renderPlayerSetup();
      }
    });
  } else {
    console.error('lobby init: count-minus no encontrado');
  }

  if (plusBtn) {
    plusBtn.addEventListener('click', () => {
      if (state.numPlayers < MAX_PLAYERS) {
        state.numPlayers += 1;
        renderPlayerSetup();
      }
    });
  } else {
    console.error('lobby init: count-plus no encontrado');
  }

  if (startBtn) {
    console.log('lobby init: start button found');
    startBtn.addEventListener('click', startGame);
  } else {
    console.error('lobby init: start button no encontrado');
  }

  const budgetMinusBtn = document.getElementById('budget-minus');
  const budgetPlusBtn  = document.getElementById('budget-plus');

  if (budgetMinusBtn) {
    budgetMinusBtn.addEventListener('click', () => {
      if (BUDGET > BUDGET_MIN) {
        BUDGET -= BUDGET_STEP;
        updateBudgetDisplay();
      }
    });
  } else {
    console.error('lobby init: budget-minus no encontrado');
  }

  if (budgetPlusBtn) {
    budgetPlusBtn.addEventListener('click', () => {
      if (BUDGET < BUDGET_MAX) {
        BUDGET += BUDGET_STEP;
        updateBudgetDisplay();
      }
    });
  } else {
    console.error('lobby init: budget-plus no encontrado');
  }

  const skipsMinusBtn = document.getElementById('skips-minus');
  const skipsPlusBtn  = document.getElementById('skips-plus');
  const stepSkips = d => {
    const opts = allowedSkipOptions();
    const i = opts.indexOf(state.maxSkips) + d;
    if (i >= 0 && i < opts.length) state.maxSkips = opts[i];
    updateSkipsDisplay();
  };
  if (skipsMinusBtn) skipsMinusBtn.addEventListener('click', () => stepSkips(-1));
  if (skipsPlusBtn)  skipsPlusBtn.addEventListener('click', () => stepSkips(1));

  updateBudgetDisplay();
  renderModePicker();
  renderPlayerSetup();
}

window.addEventListener('DOMContentLoaded', initLobbyEvents);
window.addEventListener('load', initLobbyEvents);


function modeFilter() {
  return GAME_MODES[state.gameMode]?.filter || null;
}

function buildPool(pos, needed) {
  let all = [...getDemoPlayersForPosition(pos)];
  const f = modeFilter();
  if (f) all = all.filter(f);
  return shuffleArray(all).slice(0, needed).map(p => ({ ...p, basePrice: basePrice() }));
}

function renderModePicker() {
  const box = document.getElementById('game-mode-options');
  if (!box) return;
  box.innerHTML = Object.entries(GAME_MODES).map(([key, m]) => `
    <button type="button" class="mode-chip ${state.gameMode === key ? 'sel' : ''}" data-mode="${key}">
      ${m.label}
    </button>`).join('');

  box.querySelectorAll('.mode-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.gameMode = btn.dataset.mode;
      renderModePicker();
      updateSkipsDisplay();
    });
  });
}


async function startGame() {
  try {
    console.log('startGame called', { numPlayers: state.numPlayers, demoMode: state.demoMode });
    const n = state.numPlayers;
    const needed = n + 2; // mínimo por puesto: uno para cada uno + los 2 saltos fijos
    const apiNeeded = n + (state.maxSkips === Infinity ? 5 : state.maxSkips);

    const leagueSelect  = document.getElementById('league-select');
    const seasonSelect  = document.getElementById('season-select');
    const apiKeyInput   = document.getElementById('api-key-input');
    const leagueId      = leagueSelect ? leagueSelect.value : 'all';
    const season        = seasonSelect ? seasonSelect.value : '2024';
    const apiKey        = apiKeyInput  ? apiKeyInput.value.trim() : '';
    const useDemoMode   = !apiKey || state.demoMode || state.gameMode !== 'normal';

    const f = modeFilter();
    if (f) {
      const faltan = state.positionOrder.filter(pos =>
        getDemoPlayersForPosition(pos).filter(f).length < needed);
      if (faltan.length) {
        showNotif(`Faltan jugadores (mín. ${needed}) en: ${faltan.map(getPosLabel).join(', ')}`, 5000);
        return;
      }
    }

    // Construir jugadores
    const setupGrid = document.getElementById('players-setup');
    const loadMsg = document.getElementById('loading-msg');
    const startBtn = document.getElementById('start-btn');
    if (!setupGrid || !startBtn || !loadMsg) {
      if (typeof showNotif === 'function') {
        showNotif('Error interno al iniciar la partida', 3000);
      }
      return;
    }

  state.players = [];
  for (let i = 0; i < n; i++) {
    const name = document.getElementById(`p-name-${i}`)?.value.trim() || `Jugador ${i + 1}`;
    const selSwatch = setupGrid.querySelector(`.icon-ball[data-player="${i}"].sel`);
    const colorIdx = selSwatch ? parseInt(selSwatch.dataset.icon, 10) : i;
    state.players.push({
      name,
      color: PLAYER_COLORS[colorIdx] || PLAYER_COLORS[0],
      icon: PLAYER_ICONS[colorIdx] || PLAYER_ICONS[0],
      balance: BUDGET,
      team: { Arquero: [], LateralDerecho: [], CentralDerecho: [], CentralIzquierdo: [], LateralIzquierdo: [], MediocampistaIzquierdo: [], MediocampistaC: [], MediocampistaD: [], ExtremoDerecho: [], ExtremoIzquierdo: [], DelanteroC: [] }
    });
  }
  state.positionSkips = { Arquero: 0, LateralDerecho: 0, CentralDerecho: 0, CentralIzquierdo: 0, LateralIzquierdo: 0, MediocampistaIzquierdo: 0, MediocampistaC: 0, MediocampistaD: 0, ExtremoDerecho: 0, ExtremoIzquierdo: 0, DelanteroC: 0 };

  startBtn.disabled = true;
  loadMsg.style.display = 'block';

  if (useDemoMode) {
    loadMsg.textContent = 'Cargando jugadores de demo...';
    state.pool = {};
    for (const pos of state.positionOrder) {
      state.pool[pos] = buildPool(pos, n + skipsFor(pos));
    }
    loadMsg.textContent = '✓ ¡Listo!';
    setTimeout(() => { loadMsg.style.display = 'none'; launchAuction(); }, 400);
  } else {
    state.apiKey = apiKey;
    state.pool   = {};
    let failed   = false;

    for (const pos of state.positionOrder) {
      loadMsg.textContent = `Cargando ${getPosLabel(pos)}...`;
      try {
        const players = await fetchPlayersFromAPI(pos, leagueId, season, apiKey, apiNeeded);
        if (players.length === 0) throw new Error('No players returned');
        state.pool[pos] = players.map(p => ({ ...p, basePrice: basePrice() }));
      } catch (e) {
        console.error(e);
        failed = true;
        showNotif('Error con la API — usando datos de demo', 3000);
        const all = shuffleArray([...getDemoPlayersForPosition(pos)]);
        state.pool[pos] = all.slice(0, apiNeeded).map(p => ({ ...p, basePrice: basePrice() }));
      }
    }
    loadMsg.textContent = failed ? '⚠ Usando demo por error de API' : '✓ Jugadores cargados';
    setTimeout(() => { loadMsg.style.display = 'none'; launchAuction(); }, 600);
  }
  } catch (err) {
    console.error('startGame unexpected error', err);
    if (typeof showNotif === 'function') showNotif('Error al iniciar la partida', 4000);
  }
}

