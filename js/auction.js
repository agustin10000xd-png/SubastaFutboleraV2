// ══════════════════════════════════════════
// AUCTION.JS — Lógica central de subasta
// ══════════════════════════════════════════

// ── Helpers de posición ──
function currentPos()        { return state.positionOrder[state.currentPosIdx]; }
function currentPool()       { return state.pool[currentPos()] || []; }
function currentPlayerData() { return currentPool()[state.currentPlayerIdx]; }

function isLastPlayerOfAuction() {
  const pool = currentPool();
  return state.currentPosIdx >= state.positionOrder.length - 1 && state.currentPlayerIdx >= pool.length - 1;
}

function getPosLabel(pos) {
  return {
    Arquero:                'Arquero',
    LateralDerecho:         'Lateral Derecho',
    CentralDerecho:         'Central Derecho',
    CentralIzquierdo:       'Central Izquierdo',
    LateralIzquierdo:       'Lateral Izquierdo',
    MediocampistaIzquierdo: 'Mediocampista Izquierdo',
    MediocampistaC:         'Mediocampista Centro',
    MediocampistaD:         'Mediocampista Derecho',
    ExtremoDerecho:         'Extremo Derecho',
    ExtremoIzquierdo:       'Extremo Izquierdo',
    DelanteroC:             'Delantero Centro',
  }[pos];
}

// ── Arranque ──

function launchAuction() {
  state.currentPosIdx    = 0;
  state.currentPlayerIdx = 0;
  state.auctionLog       = [];
  state.auctionFinished  = false;

  document.getElementById('btn-auction').disabled    = false;
  document.getElementById('btn-formations').disabled = false;
  switchTab('auction');
  loadNextPlayer();
}

// ── Carga del siguiente jugador ──

function loadNextPlayer() {
  const pos     = currentPos();
  const posInfo = POSITIONS_433.find(p => p.key === pos);
  const spotsNeeded = posInfo.count;

  // ¿Todos llenaron esta posición?
  const allFilled = state.players.every(p => p.team[pos].length >= spotsNeeded);
  if (allFilled) {
    if (shouldInitiateTrade()) { openTradeModal(); return; }
    advancePosition(); return;
  }

  // ¿Se agotó el pool?
  const pool = currentPool();
  if (state.currentPlayerIdx >= pool.length) {
    if (shouldInitiateTrade()) { openTradeModal(); return; }
    advancePosition(); return;
  }

  const player = currentPlayerData();
  state.currentBid    = player.basePrice;
  state.currentLeader = null;
  state.extensionsUsed = 0;

  renderAuction();
}

function advancePosition() {
  state.currentPosIdx++;
  state.currentPlayerIdx = 0;
  if (state.currentPosIdx >= state.positionOrder.length) { endAuction(); return; }
  loadNextPlayer();
}

// ── Timer ──

function startTimer() {
  clearInterval(state.timerInterval);
}

function updateTimerUI() {
  return;
}

// ── Render de la vista de subasta ──

function canAnyoneAffordCurrentPlayer() {
  const pos = currentPos();
  if (!pos) return false;

  const currentPrice = state.currentLeader !== null ? state.currentBid : state.currentBid;

  return state.players.some(player => {
    const posInfo = POSITIONS_433.find(pp => pp.key === pos);
    if (!posInfo) return false;
    if (player.team[pos].length >= posInfo.count) return false;
    if (player.balance <= 0) return false;

    return player.balance >= currentPrice;
  });
}

// Saltos permitidos en un puesto: lo que sobra del pool después de que cada uno compre
function skipLimit(pos) {
  return Math.max(0, (state.pool[pos] || []).length - state.players.length);
}

function getAdvancePositionLabel() {
  if (state.currentPosIdx >= state.positionOrder.length - 1) return 'Terminar subasta';
  return `Pasar a ${getPosLabel(state.positionOrder[state.currentPosIdx + 1])}`;
}

function renderAuction() {
  const pos     = currentPos();
  const player  = currentPlayerData();
  const pool    = currentPool();

  document.getElementById('curr-pos-badge').textContent = getPosLabel(pos);
  document.getElementById('pool-info-text').textContent =
    `Jugador ${state.currentPlayerIdx + 1} de ${pool.length}`;

  // Silueta a contraluz
  const silWrap = document.getElementById('sil-wrap');
  silWrap.innerHTML = '<div class="silhouette-placeholder"><svg viewBox="0 0 64 80"><path d="M32 0c8.8 0 16 7.2 16 16s-7.2 16-16 16S16 24.8 16 16 23.2 0 32 0zm0 32c17.7 0 32 14.3 32 32v16H0V64c0-17.7 14.3-32 32-32z" fill="currentColor"/></svg></div>';

  if (player.photo) {
    const img = new Image();
    img.className = 'silhouette-img';
    img.alt = 'Silueta del jugador en subasta';
    img.onload = () => { if (currentPlayerData() === player) silWrap.replaceChildren(img); };
    img.src = encodeImagePath(player.photo);
  }
  // Las fotos pesan: se adelanta la del próximo para que entre sin espera
  const next = pool[state.currentPlayerIdx + 1];
  if (next?.photo) new Image().src = encodeImagePath(next.photo);

  rollPrice(document.getElementById('curr-price-display'), `${state.currentBid}M`);

  // Botón skip
  const skipBtn  = document.getElementById('skip-btn');
  const advanceBtn = document.getElementById('advance-position-btn');
  const skipCount = state.positionSkips[pos] || 0;
  const noOneCanAfford = !!player && !canAnyoneAffordCurrentPlayer();

  const skipsLeft = skipLimit(pos) - skipCount;
  skipBtn.disabled    = state.currentLeader !== null || !player || skipsLeft <= 0;
  skipBtn.textContent = skipsLeft <= 0
    ? 'Límite de saltos alcanzado'
    : `Saltar jugador (${skipsLeft === 1 ? 'queda 1 salto' : `quedan ${skipsLeft} saltos`})`;

  advanceBtn.style.display = noOneCanAfford && state.currentLeader === null ? 'block' : 'none';
  advanceBtn.textContent = getAdvancePositionLabel();

  renderPoolRemaining();
  renderBidders();
  renderBalances();
  renderLog();
}

function renderBidders() {
  const list    = document.getElementById('bidders-list');
  const scroll  = list.scrollTop;
  list.classList.toggle('few', state.players.length <= 5);
  list.classList.toggle('many', state.players.length > 7);
  list.innerHTML = '';
  const nextBid = state.currentLeader !== null ? state.currentBid + 5 : state.currentBid;

  const leader = state.players[state.currentLeader];
  document.getElementById('price-leader').textContent = leader ? `Va ganando ${leader.name}` : 'Precio base';
  document.getElementById('price-display').style.setProperty('--pc', leader ? leader.color : 'var(--cal-2)');

  state.players.forEach((p, i) => {
    const pos      = currentPos();
    const posInfo  = POSITIONS_433.find(pp => pp.key === pos);
    const alreadyFilled = p.team[pos].length >= posInfo.count;

    const canAfford = p.balance > 0 && p.balance >= nextBid;
    const isLeader  = state.currentLeader === i;
    const cantBid   = alreadyFilled || !canAfford || isLeader;
    const buyPrice  = isLeader ? state.currentBid : nextBid;

    const row = document.createElement('div');
    row.className = `bidder-row${isLeader ? ' leading' : ''}${(!isLeader && !canAfford) || alreadyFilled ? ' cant-afford' : ''}`;
    row.style.setProperty('--pc', p.color);
    row.innerHTML = `
      <img class="bidder-icon" src="${p.icon}" alt="">
      <div class="bidder-id">
        <div class="bidder-name">${p.name}</div>
        <div class="bidder-balance">${alreadyFilled ? 'Puesto cubierto' : `${p.balance}M`}</div>
      </div>
      <div class="bidder-actions">
        <button class="bidder-bid-btn" data-idx="${i}" ${cantBid ? 'disabled' : ''}>
          ${isLeader ? 'Líder' : `Pujar <b>${nextBid}M</b>`}
        </button>
        <button class="buy-now-btn" data-buy-idx="${i}" ${alreadyFilled || p.balance < buyPrice ? 'disabled' : ''}>
          Comprar <b>${buyPrice}M</b>
        </button>
      </div>`;
    list.appendChild(row);
  });
  list.scrollTop = scroll;

  list.querySelectorAll('.bidder-bid-btn:not(:disabled)').forEach(btn => {
    btn.addEventListener('click', () => placeBid(parseInt(btn.dataset.idx)));
  });

  list.querySelectorAll('.buy-now-btn:not(:disabled)').forEach(btn => {
    btn.addEventListener('click', () => buyNow(parseInt(btn.dataset.buyIdx)));
  });
}

// ── Pujas ──

function placeBid(playerIdx) {
  const nextBid = state.currentLeader !== null ? state.currentBid + 5 : state.currentBid;
  const player  = state.players[playerIdx];
  if (player.balance < nextBid) { showNotif('¡No tenés suficiente presupuesto!'); return; }

  state.currentBid    = nextBid;
  state.currentLeader = playerIdx;

  const price = document.getElementById('curr-price-display');
  flyBall(document.querySelectorAll('.bidder-row .bidder-icon')[playerIdx], price);
  rollPrice(price, `${state.currentBid}M`, 280);

  state.auctionLog.unshift({ type: 'bid', player: player.name, amount: state.currentBid, color: player.color });
  renderBidders();
  document.querySelectorAll('.bidder-row')[playerIdx].classList.add('flash');
  renderLog();
}

function buyNow(playerIdx) {
  const player    = state.players[playerIdx];
  const finalPrice = state.currentLeader === playerIdx ? state.currentBid : (state.currentLeader !== null ? state.currentBid + 5 : state.currentBid);

  if (player.balance < finalPrice) { showNotif('No tenés presupuesto para la compra directa'); return; }

  state.currentBid    = finalPrice;
  state.currentLeader = playerIdx;
  resolveAuction();
}

// ── Resolución de subasta ──

function resolveAuction() {
  clearInterval(state.timerInterval);
  const playerData = currentPlayerData();
  const pos        = currentPos();

  if (state.currentLeader === null) {
    const skipCount = state.positionSkips[pos] || 0;

    if (skipCount < skipLimit(pos)) {
      state.positionSkips[pos] = skipCount + 1;
      addLog({ type: 'skip', playerName: playerData.name });
      showNotif(`${playerData.name} saltado — nadie ofertó`);
      showReveal(null, playerData, 0, () => {
        state.currentPlayerIdx++;
        setTimeout(loadNextPlayer, 200);
      }, true);
      return;
    }

    // Límite de saltos: asignar automáticamente
    const posInfo     = POSITIONS_433.find(p => p.key === pos);
    const eligible    = state.players.filter(p => p.team[pos].length < posInfo.count);
    const winner      = eligible.find(p => p.balance >= playerData.basePrice);

    if (!winner) {
      addLog({ type: 'skip', playerName: playerData.name });
      showNotif(`${playerData.name} se salta porque nadie puede pagar su precio base.`);
      showReveal(null, playerData, 0, () => {
        state.currentPlayerIdx++;
        state.currentLeader = null;
        loadNextPlayer();
      }, true);
      return;
    }

    winner.team[pos].push({ ...playerData, pricePaid: playerData.basePrice });
    winner.balance -= playerData.basePrice;
    addLog({ type: 'auto', winner: winner.name, playerName: playerData.name, amount: playerData.basePrice, color: winner.color });
    showReveal(winner, playerData, playerData.basePrice, () => {
      state.currentPlayerIdx++;
      state.currentLeader = null;
      loadNextPlayer();
    });
    return;
  }

  const winner = state.players[state.currentLeader];
  if (winner.balance < state.currentBid) {
    addLog({ type: 'skip', playerName: playerData.name });
    showNotif(`${winner.name} no tiene suficiente presupuesto. Se salta este jugador.`);
    showReveal(null, playerData, 0, () => {
      state.currentPlayerIdx++;
      state.currentLeader = null;
      loadNextPlayer();
    }, true);
    return;
  }

  winner.team[pos].push({ ...playerData, pricePaid: state.currentBid });
  winner.balance -= state.currentBid;
  addLog({ type: 'won', winner: winner.name, playerName: playerData.name, amount: state.currentBid, color: winner.color });

  showReveal(winner, playerData, state.currentBid, () => {
    state.currentPlayerIdx++;
    state.currentLeader = null;
    loadNextPlayer();
  });
}

// ── Reveal overlay ──

function encodeImagePath(...parts) {
  return parts.map(part => part.split('/').map(encodeURIComponent).join('/')).join('/');
}

function getClubShieldPath(clubName) {
  if (!clubName) return '';

  const clubImageAliases = {
    'Atletico de Madrid': 'Atlético de Madrid',
    'AS Roma': 'Roma',
    'AC Milan': 'AC Milan',
    'A. C. Milan': 'AC Milan',
    'Newcastle United': 'Newcastle',
    'NewCastle': 'Newcastle',
    'Porto': 'FC Porto',
    'Dínamo de Moscú': 'Dinamo Moscú',
    'Inter de Milan': 'Inter Milan',
    'Inter': 'Inter Milan',
    'Olympique Marsella': 'Olympique de Marsella',
  };

  const imageName = clubImageAliases[clubName] || clubName;
  return encodeImagePath('Imagenes', 'Escudos', `${imageName}.png`);
}

function getCountryFlagPath(playerData) {
  const country = playerData?.nationality || playerData?.nat || playerData?.country || playerData?.pais || '';
  if (!country) return '';
  return encodeImagePath('Imagenes', 'Banderas', `${country}.png`);
}

function getPlayerBrandingHtml(playerData) {
  const club = playerData?.club || '';
  const country = playerData?.nationality || playerData?.nat || playerData?.country || playerData?.pais || '';
  const item = (src, text) => text
    ? `<div class="player-info-item"><img src="${src}" alt="" class="player-info-icon" onerror="this.remove()"><span>${text}</span></div>`
    : '';
  return item(getClubShieldPath(club), club) + item(getCountryFlagPath(playerData), country);
}

// Normalize player.tipo values into canonical tiers: 'leyenda'|'actual'|'retirado'
function tipoToTier(tipo){
  if(!tipo) return 'leyenda';
  const t = String(tipo).trim().toLowerCase();
  if(t.includes('actual')) return 'actual';
  if(t.includes('retir') || t.includes('retira')) return 'retirado';
  if(t.includes('leyend') || t.includes('leyenda')) return 'leyenda';
  return 'leyenda';
}



function showReveal(winner, playerData, price, callback, skipped = false) {
  const overlay = document.getElementById('reveal-overlay');
  const btn     = document.getElementById('reveal-continue');
  const wrap    = document.getElementById('rev-photo-wrap');
  const name    = playerData?.name || 'Jugador desconocido';
  const tier    = tipoToTier(playerData?.tipo);
  const surname = name.split(' ').pop();
  const color   = winner ? winner.color : 'var(--cal-2)';

  overlay.dataset.tier = tier;
  overlay.classList.toggle('skipped', skipped);
  overlay.style.setProperty('--pc', color);

  document.getElementById('rev-label').innerHTML = winner ? `Vendido a <b>${winner.name}</b>` : 'Nadie ofertó';
  document.getElementById('rev-player-name').textContent = name;
  document.getElementById('rev-player-branding').innerHTML = getPlayerBrandingHtml(playerData);
  document.getElementById('rev-price-paid').textContent = `${price}M`;

  const bgName = document.getElementById('rev-bg-name');
  bgName.textContent = surname;
  bgName.style.setProperty('--len', Math.max(4, surname.length));

  wrap.innerHTML = playerData?.photo
    ? `<img src="${encodeImagePath(playerData.photo)}" alt="" onerror="this.remove()">`
    : '';

  overlay.classList.add('show');
  btn.focus({ preventScroll: true });

  // Los papelitos salen justo con el martillazo (--t en overlays.css)
  const fiesta = skipped ? null : setTimeout(() => {
    papelitos(tier === 'leyenda' ? ['#f7bd2b', '#ffdc7a', '#f4f6ec'] : ['#f4f6ec', '#f4f6ec', color], tier === 'leyenda' ? 320 : 150, overlay, overlay.querySelector('.rev-plaque'));
  }, 750);

  btn.onclick = () => {
    btn.onclick = null;
    clearTimeout(fiesta);
    overlay.querySelector('.fx-papelitos')?.remove();
    overlay.classList.remove('show');
    callback();
  };
}
// ── Log ──

function addLog(entry) {
  if (!entry) return;
  // record log entry and re-render
  state.auctionLog.unshift(entry);
  renderLog();
}

function renderLog() {
  const list = document.getElementById('log-list');
  list.innerHTML = state.auctionLog.slice(0, 20).map(e => {
    if (e.type === 'won')  return `<div class="log-item won"><strong style="color:${e.color}">${e.winner}</strong> ganó a <strong>${e.playerName}</strong> por ${e.amount}M</div>`;
    if (e.type === 'bid')  return `<div class="log-item"><strong style="color:${e.color}">${e.player}</strong> ofertó ${e.amount}M</div>`;
    if (e.type === 'skip') return `<div class="log-item">${e.playerName} → saltado</div>`;
    if (e.type === 'auto') return `<div class="log-item auto"><strong style="color:${e.color}">${e.winner}</strong> asignado automáticamente a <strong>${e.playerName}</strong> por ${e.amount}M</div>`;
    return '';
  }).join('');
}

// ── Balances y pool ──

function renderBalances() {
  const list = document.getElementById('balance-list');
  list.innerHTML = state.players.map(p => `
    <div class="balance-item" style="--pc:${p.color}">
      <div class="b-name">${p.name}</div>
      <div class="b-val">${p.balance}M</div>
      <div class="balance-bar-wrap"><div class="balance-bar" style="width:${Math.min(100, p.balance / BUDGET * 100)}%"></div></div>
    </div>`).join('');

  // La barra baja desde lo que tenía antes
  list.querySelectorAll('.balance-bar').forEach((bar, i) => {
    const p = state.players[i];
    if (p.shownBalance !== undefined && p.shownBalance !== p.balance) {
      bar.animate([{ width: `${Math.min(100, p.shownBalance / BUDGET * 100)}%` }, {}], { duration: 900, easing: 'ease-out' });
    }
    p.shownBalance = p.balance;
  });
}

function renderPoolRemaining() {
  const display = document.getElementById('pool-remaining-display');
  display.innerHTML = state.positionOrder.map((pos, i) => {
    const pool = state.pool[pos] || [];
    const remaining = Math.max(0, pool.length - (
      state.currentPosIdx === i ? state.currentPlayerIdx :
      state.currentPosIdx >  i ? pool.length : 0
    ));
    const cls = state.currentPosIdx === i ? ' current-pos' : state.currentPosIdx > i ? ' done' : '';
    return `<div class="pool-pos${cls}" title="${getPosLabel(pos)}"><b>${POS_ABBR[pos]}</b><small>${cls === ' done' ? 'listo' : `quedan ${remaining}`}</small></div>`;
  }).join('');

  const curr = display.querySelector('.current-pos');
  if (curr) display.scrollTo({ left: curr.offsetLeft - display.clientWidth / 2, behavior: 'smooth' });
}

// ── Event listeners de subasta ──

document.getElementById('skip-btn').addEventListener('click', () => {
  const pos       = currentPos();
  const skipCount = state.positionSkips[pos] || 0;
  if (state.currentLeader !== null) { showNotif('Ya hay una oferta activa — el timer continúa'); return; }
  if (skipCount >= skipLimit(pos)) { showNotif(`Ya usaron los ${skipLimit(pos)} saltos de este puesto`); return; }
  clearInterval(state.timerInterval);
  const player = currentPlayerData();
  if (!player) return;
  state.positionSkips[pos] = skipCount + 1;
  addLog({ type: 'skip', playerName: player.name });
  showReveal(null, player, 0, () => {
    state.currentPlayerIdx++;
    state.currentLeader = null;
    setTimeout(loadNextPlayer, 200);
  }, true);
});

document.getElementById('advance-position-btn').addEventListener('click', () => {
  const pos = currentPos();
  const player = currentPlayerData();
  if (!player) return;
  if (state.currentLeader !== null) { showNotif('Ya hay una oferta activa'); return; }

  state.positionSkips[pos] = (state.positionSkips[pos] || 0) + 1;
  addLog({ type: 'skip', playerName: player.name });
  showReveal(null, player, 0, () => {
    // Si era el último puesto del grupo, primero va la ronda de intercambio
    if (shouldInitiateTrade()) openTradeModal();
    else advancePosition();
  }, true);
});