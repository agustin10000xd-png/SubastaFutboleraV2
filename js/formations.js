// ══════════════════════════════════════════
// FORMATIONS.JS
// ══════════════════════════════════════════

function renderFormations() {
  const grid = document.getElementById('formations-grid');
  document.getElementById('formations-voting-cta')?.remove();
  grid.innerHTML = '';

  if (state.auctionFinished) {
    const cta = document.createElement('div');
    cta.id = 'formations-voting-cta';
    cta.className = 'voting-cta';
    cta.innerHTML = `
      <div>
        <h3>¡La subasta terminó!</h3>
        <p>Todos los equipos están listos. Ahora voten al mejor en cada puesto.</p>
      </div>
      <button class="btn-primary" id="start-voting-btn">Iniciar votación</button>`;
    grid.before(cta);
    document.getElementById('start-voting-btn').addEventListener('click', startVoting);
  }

  state.players.forEach(p => grid.appendChild(buildFormationCard(p)));
}

function buildFormationCard(p) {
  const card = document.createElement('div');
  card.className = 'formation-card';
  card.innerHTML = `
    <div class="formation-header">
      <img src="${p.icon}" alt="">
      <div class="p-name-h">${p.name}</div>
      <div class="p-budget">${p.balance}M restantes</div>
    </div>
    <div class="pitch-visual"></div>`;
  buildPitchSlots(card.querySelector('.pitch-visual'), p, p.color);
  return card;
}

function buildPitchSlots(pitchEl, playerData, color) {
  POSITIONS_433.forEach((posInfo, i) => {
    const teamSlots = playerData.team[posInfo.key] || [];
    posInfo.pitchXs.forEach((xPct, slotIdx) => {
      const filled = teamSlots[slotIdx];
      const slot = document.createElement('div');
      slot.className = 'pos-slot';
      slot.style.cssText = `left:${xPct}%;top:${posInfo.pitchY}%;--pc:${color};--i:${i}`;
      slot.title = filled ? filled.name : getPosLabel(posInfo.key);
      slot.innerHTML = filled
        ? `<div class="slot-circle filled">
             ${filled.photo ? `<img src="${encodeImagePath(filled.photo)}" alt="" onerror="this.remove()">` : ''}
           </div>
           <div class="slot-name">${filled.name.split(' ').pop()} <span>${filled.pricePaid}M</span></div>`
        : `<div class="slot-circle">${POS_ABBR[posInfo.key]}</div>`;
      pitchEl.appendChild(slot);
    });
  });
}
