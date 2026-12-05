// ══════════════════════════════════════════
// ENDGAME.JS
// ══════════════════════════════════════════

function endAuction() {
  clearInterval(state.timerInterval);
  state.auctionFinished = true;
  state.votes = {};
  state.votePoints = state.players.map(() => 0);
  state.votingFinished = false;
  state.finishRanking = [];
  state.currentVotePositionIdx = 0;

  buildVoteSection();
  switchTab('formations');
}

function startVoting() {
  document.getElementById('finish-overlay').classList.add('show');
}

function getPositionCandidates(pos) {
  return state.players
    .map((player, teamIndex) => {
      const candidate = (player.team[pos] || [])[0];
      if (!candidate || !candidate.name || candidate.name === 'Sin jugador') return null;
      return {
        teamIndex,
        teamName: player.name,
        teamColor: player.color,
        player,
        candidate,
      };
    })
    .filter(Boolean);
}

function buildVoteSection() {
  document.getElementById('voting-results').style.display = 'none';
  document.getElementById('play-again-btn').style.display = 'none';
  renderCurrentVotePosition();
}

function renderCurrentVotePosition(justVoter = null) {
  const voteSection = document.getElementById('vote-section');
  const idx   = state.currentVotePositionIdx;
  const pos   = state.positionOrder[idx];
  const total = state.positionOrder.length;

  // Votar vuelve a dibujar todo: la entrada se anima solo al cambiar de puesto
  const fresh   = voteSection.dataset.pos !== pos;
  const oldBars = fresh ? [] : [...voteSection.querySelectorAll('.c-bar-fill')].map(b => b.style.width);
  voteSection.dataset.pos = pos;

  const candidates = getPositionCandidates(pos);
  if (!state.votes[pos]) state.votes[pos] = {};

  const counts = candidates.map(candidate =>
    state.players.filter((_, voterIdx) => state.votes[pos][voterIdx] === candidate.teamIndex).length
  );
  const totalVotes = counts.reduce((sum, value) => sum + value, 0);
  const maxCount   = Math.max(0, ...counts);

  voteSection.innerHTML = `
    <div class="vote-head">
      <h1>${getPosLabel(pos)}</h1>
      <p>Cada uno toca su pelota en el jugador que elige. Puesto ${idx + 1} de ${total}.</p>
    </div>
    <div class="vote-steps">${state.positionOrder.map((_, i) => `<i class="${i <= idx ? 'done' : ''}"></i>`).join('')}</div>
    ${candidates.length ? '' : '<p class="vote-empty">Nadie compró jugadores en este puesto. No suma puntos.</p>'}
    <div class="candidates${fresh ? ' fresh' : ''}">
      ${candidates.map(({ teamIndex, candidate }, i) => {
        const owner = state.players[teamIndex];
        const pct = totalVotes ? Math.round((counts[i] / totalVotes) * 100) : 0;
        return `
        <div class="c-card${maxCount > 0 && counts[i] === maxCount ? ' leader' : ''}" style="--pc:${owner.color};--i:${i}">
          <div class="c-photo">${candidate.photo
            ? `<img src="${encodeImagePath(candidate.photo)}" alt="" onerror="this.remove()">`
            : initials(candidate.name)}</div>
          <div class="c-info">
            <div class="c-owner-tag">${owner.name}</div>
            <div class="c-name">${candidate.name}</div>
            <div class="c-club">${candidate.club}</div>
            <div class="c-bar"><div class="c-bar-fill" style="width:${pct}%"></div></div>
            <div class="c-vote-label">${counts[i]} voto${counts[i] === 1 ? '' : 's'}</div>
            <div class="voter-chips">
              ${state.players.map((voter, voterIdx) => {
                const active = state.votes[pos][voterIdx] === teamIndex;
                return `<button class="v-chip${active ? ' active' : ''}${active && voterIdx === justVoter ? ' just' : ''}" style="--vc:${voter.color}" data-voter="${voterIdx}" data-cand="${teamIndex}" aria-pressed="${active}" title="${voter.name}"><img src="${voter.icon}" alt="${voter.name}"></button>`;
              }).join('')}
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="vote-nav"></div>`;

  voteSection.querySelectorAll('.c-bar-fill').forEach((bar, i) => {
    if (oldBars[i] && oldBars[i] !== bar.style.width) {
      bar.animate([{ width: oldBars[i] }, {}], { duration: 450, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
  });

  voteSection.querySelectorAll('.v-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const voterIdx = parseInt(chip.dataset.voter, 10);
      const teamIndex = parseInt(chip.dataset.cand, 10);
      if (state.votes[pos][voterIdx] === teamIndex) {
        delete state.votes[pos][voterIdx];
      } else {
        state.votes[pos][voterIdx] = teamIndex;
      }
      renderCurrentVotePosition(voterIdx);
    });
  });

  // No se avanza hasta que voten todos (salvo que en el puesto no haya a quién votar)
  const nav = voteSection.querySelector('.vote-nav');
  const addBtn = (text, cls, onclick) => {
    const btn = document.createElement('button');
    btn.className = `btn-primary ${cls}`;
    btn.textContent = text;
    btn.disabled = !onclick;
    btn.onclick = onclick;
    nav.appendChild(btn);
  };
  const goTo = i => () => { state.currentVotePositionIdx = i; renderCurrentVotePosition(); };
  const votedCount = Object.keys(state.votes[pos]).length;
  const missing = candidates.length > 0 && votedCount < state.players.length;

  if (idx > 0) addBtn('Puesto anterior', 'btn-secondary', goTo(idx - 1));
  if (missing) addBtn(`Votaron ${votedCount} de ${state.players.length}`, '', null);
  else if (idx < total - 1) addBtn('Siguiente puesto', '', goTo(idx + 1));
  else addBtn('Ver resultados', '', evaluateVotes);
}

function evaluateVotes() {
  state.votePoints = state.players.map(() => 0);

  state.positionOrder.forEach(pos => {
    const counts = {};
    Object.values(state.votes[pos]).forEach(teamIndex => {
      counts[teamIndex] = (counts[teamIndex] || 0) + 1;
    });

    const maxVotes = Math.max(...Object.values(counts));
    const winners = Object.entries(counts)
      .filter(([, count]) => count === maxVotes)
      .map(([teamIndex]) => parseInt(teamIndex, 10));

    winners.forEach(teamIndex => {
      state.votePoints[teamIndex] += 1;
    });
  });

  renderVotingResults();
}

function renderVotingResults() {
  state.votingFinished = true;
  document.getElementById('vote-section').style.display = 'none';
  document.getElementById('voting-results').style.display = 'block';
  document.getElementById('finish-overlay').scrollTop = 0;
  document.getElementById('voting-summary').innerHTML = `
      <h1 class="voting-result-title">${getPlayersByVoteOrder()[0].team.name} gana la subasta</h1>
      <div id="podium" class="podium"></div>`;

  renderPodium();

  const playAgain = document.getElementById('play-again-btn');
  playAgain.style.display = 'block';
  playAgain.onclick = () => window.location.reload();
}
function getPlayersByVoteOrder() {
  if (!state.votingFinished) return state.players;
  return state.players
    .map((p, idx) => ({
      team: p,
      votePoints: state.votePoints[idx],
      totalSpent: BUDGET - p.balance,
      originalIndex: idx,
    }))
    .sort((a, b) => b.votePoints - a.votePoints || a.totalSpent - b.totalSpent || a.originalIndex - b.originalIndex);
}

// ── Podio adaptable ──

// Devuelve el orden de rangos (1-based) izquierda→derecha, imitando el
// patrón clásico de podio: pares a la izquierda, impares a la derecha,
// el 1° siempre en el centro.
function getPodiumDisplayOrder(total) {
  const ranks = Array.from({ length: total }, (_, i) => i + 1);
  const left  = ranks.filter(r => r % 2 === 0);           // 2,4,6...
  const right = ranks.filter(r => r % 2 === 1 && r !== 1); // 3,5,7...
  return [...left.slice().reverse(), 1, ...right];
}

function getPodiumHeight(rank) {
  return Math.max(160, 380 - (rank - 1) * 46);
}

function renderPodium() {
  const ordered = getPlayersByVoteOrder(); // índice 0 = rango 1
  const total = ordered.length;
  const delay = rank => 0.25 + (total - rank) * Math.min(0.45, 2 / total); // del último al campeón

  document.getElementById('podium').innerHTML = getPodiumDisplayOrder(total).map(rank => {
    const entry = ordered[rank - 1];
    const p = entry.team;
    const tierClass = ['podium-gold', 'podium-silver', 'podium-bronze'][rank - 1] || '';
    return `
      <div class="podium-col" style="--h:${getPodiumHeight(rank)}px;--d:${delay(rank)}s">
        <div class="podium-info">
          <img src="${p.icon}" alt="">
          <div class="podium-team-name" title="${p.name}">${p.name}</div>
          <div class="podium-points">${entry.votePoints} punto${entry.votePoints === 1 ? '' : 's'}</div>
        </div>
        <div class="podium-block ${tierClass}">
          <div class="podium-rank-num">${rank}</div>
          <button class="podium-formation-btn" onclick="openFormationModal(${rank - 1})">Ver equipo</button>
        </div>
      </div>`;
  }).join('');

  const overlay = document.getElementById('finish-overlay');
  setTimeout(() => papelitos(['#f4f6ec', '#f7bd2b', ordered[0].team.color], 360, overlay, overlay.firstChild), (delay(1) + 0.5) * 1000);
}

// ── Modal de formación ──

function ensureFormationModal() {
  if (document.getElementById('formation-modal-overlay')) return;

  const modal = document.createElement('div');
  modal.id = 'formation-modal-overlay';
  modal.className = 'formation-modal-overlay';
  modal.innerHTML = `
    <div class="formation-modal">
      <div id="modal-formation"></div>
      <button class="formation-modal-close" id="formation-modal-close" aria-label="Cerrar">×</button>
    </div>`;
  document.body.appendChild(modal);

  document.getElementById('formation-modal-close').addEventListener('click', closeFormationModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeFormationModal();
  });
}
function openFormationModal(idx) {
  ensureFormationModal();
  document.getElementById('modal-formation').replaceChildren(buildFormationCard(getPlayersByVoteOrder()[idx].team));
  document.getElementById('formation-modal-overlay').classList.add('show');
}

function closeFormationModal() {
  const modal = document.getElementById('formation-modal-overlay');
  if (modal) modal.classList.remove('show');
}