const API_KEY = '3'; // Free API usa chave 3 na URL ou '1' (a documentação as vezes recomenda 1 ou 3, em /3/ tem alguns endpoints). Iremos usar '3' como recomendado na thesportsdb para free. Mas a v1 usa 1. Vamos usar v1/json/3.

const form = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const eventsGrid = document.getElementById('events-grid');
const resultsTitle = document.getElementById('results-title');
const selectedMatchSection = document.getElementById('selected-match-section');
const toastContainer = document.getElementById('toast-container');

// Eventos de Match (Armazenamento)
let currentSelectedMatch = null;
let homeTeamData = null;
let awayTeamData = null;

// Remove acentos e normaliza o texto para compatibilidade com a API (que não usa acentos)
function normalizeQuery(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const searchType = document.getElementById('search-type');
const searchHint = document.getElementById('search-hint');

// Filtros de Liga
const leagueFiltersBar = document.getElementById('league-filters');
const filterSport = document.getElementById('filter-sport');
const filterCountry = document.getElementById('filter-country');
const filterClearBtn = document.getElementById('filter-clear');

let currentResults = [];   // Armazena a lista total (times ou eventos) da busca atual
let currentSearchMode = ''; // 'team-list' ou 'event-list'

const HINTS = {
  date:   '📅 Ex: 2026-03-29 — retorna todos os jogos daquele dia.',
  event:  '⚽ Ex: Retro vs Ceara — pesquisa pelo confronto completo (mandante primeiro).',
  team:   '🏠 Encontra jogos pelo time mandante. Para jogos como visitante, pesquise pelo nome do mandante no modo Confronto.',
  league: '🏆 Ex: Copa do Nordeste — lista todos os times cadastrados no campeonato.',
};

const PLACEHOLDERS = {
  date:   '2026-03-29',
  event:  'Retro vs Ceara',
  team:   'Arsenal, Ceara, Flamengo...',
  league: 'Copa do Nordeste, Brasileirão, Premier League...',
};

searchType.addEventListener('change', () => {
  const t = searchType.value;
  searchHint.textContent = HINTS[t];
  document.getElementById('search-input').placeholder = PLACEHOLDERS[t];
});
// Inicializa hint e placeholder com o valor padrão
searchHint.textContent = HINTS[searchType.value];
document.getElementById('search-input').placeholder = PLACEHOLDERS[searchType.value];

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const query = searchInput.value.trim();
  const type = searchType.value;
  if (!query) return;

  clearGrid();
  hideMatchSection();

  if (type === 'date') {
    await searchByDate(query);
  } else if (type === 'event') {
    await searchByEvent(query);
  } else if (type === 'team') {
    await searchByTeam(query);
  } else if (type === 'league') {
    await searchByLeague(query);
  }
});

// Eventos de Filtro
filterSport.addEventListener('change', () => applyFilters());
filterCountry.addEventListener('change', () => applyFilters());
filterClearBtn.addEventListener('click', () => {
  filterSport.value = '';
  filterCountry.value = '';
  applyFilters();
});

function clearGrid() {
  eventsGrid.innerHTML = '';
  resultsTitle.classList.add('hidden');
}

function hideMatchSection() {
  selectedMatchSection.classList.add('hidden');
  currentSelectedMatch = null;
  homeTeamData = null;
  awayTeamData = null;
}

// Faz parse seguro da resposta: retorna null se o corpo for vazio ou inválido
async function safeJson(res) {
  const text = await res.text();
  if (!text || !text.trim()) return null;
  try { return JSON.parse(text); } catch { return null; }
}

async function searchByDate(dateStr) {
  showToast(`Buscando eventos em ${dateStr}...`, 'success');
  try {
    const res = await fetch(`https://www.thesportsdb.com/api/v1/json/3/eventsday.php?d=${dateStr}`);
    const data = await safeJson(res);
    if (data && data.events && data.events.length > 0) {
      renderEvents(data.events);
    } else {
      showToast('Nenhum evento encontrado para esta data.', 'error');
    }
  } catch (e) {
    showToast('Erro ao buscar API.', 'error');
    console.error(e);
  }
}

async function searchByEvent(eventName) {
  // Trocar espaços por _ para a URL e remover acentos
  const queryFormat = normalizeQuery(eventName).replace(/\s+/g, '_');
  showToast(`Buscando confronto: ${eventName}...`, 'success');
  try {
    const res = await fetch(`https://www.thesportsdb.com/api/v1/json/3/searchevents.php?e=${queryFormat}`);
    const data = await safeJson(res);
    if (data && data.event && data.event.length > 0) {
      renderEvents(data.event);
    } else {
      showToast('Confronto não encontrado. Tente verificar a ortografia (Em inglês).', 'error');
    }
  } catch (e) {
    showToast('Erro ao buscar API.', 'error');
    console.error(e);
  }
}

async function searchByTeam(teamName) {
  showToast(`Buscando partidas de: ${teamName}...`, 'success');
  const queryFormat = normalizeQuery(teamName).replace(/\s+/g, '_');
  try {
    const res = await fetch(`https://www.thesportsdb.com/api/v1/json/3/searchevents.php?e=${queryFormat}`);
    const data = await safeJson(res);
    if (data && data.event && data.event.length > 0) {
      renderEvents(data.event.sort((a, b) => new Date(b.dateEvent) - new Date(a.dateEvent)));
    } else {
      showToast('Nenhuma partida encontrada. Se o time for visitante, pesquise pelo mandante.', 'error');
    }
  } catch (e) {
    showToast('Erro ao buscar partidas do time.', 'error');
    console.error(e);
  }
}


// Dicionário de aliases para encontrar o nome exato da liga na API
const LEAGUE_ALIASES = {
  'copa do nordeste':        'Brazilian Copa do Nordeste',
  'copa nordeste':           'Brazilian Copa do Nordeste',
  'nordeste':                'Brazilian Copa do Nordeste',
  'brasileirao':             'Brazilian Serie A',
  'brasileirão':             'Brazilian Serie A',
  'serie a':                 'Brazilian Serie A',
  'série a':                 'Brazilian Serie A',
  'serie b':                 'Brazilian Serie B',
  'série b':                 'Brazilian Serie B',
  'serie c':                 'Brazilian Serie C',
  'série c':                 'Brazilian Serie C',
  'serie d':                 'Brazil Serie D',
  'série d':                 'Brazil Serie D',
  'copa do brasil':          'Copa do Brasil',
  'premier league':          'English Premier League',
  'championship':            'English League Championship',
  'la liga':                 'Spanish La Liga',
  'bundesliga':              'German Bundesliga',
  'serie a italiana':        'Italian Serie A',
  'ligue 1':                 'French Ligue 1',
  'champions league':        'UEFA Champions League',
  'europa league':           'UEFA Europa League',
};

// Estado de paginação do campeonato
let leaguePag = null; // { queryFormat, displayName, page, seenIds, history }

async function searchByLeague(leagueName) {
  showToast(`Buscando times em: ${leagueName}...`, 'success');
  leaguePag = null; // reset ao iniciar nova busca

  const normalized = normalizeQuery(leagueName).toLowerCase();
  const aliasMatch = LEAGUE_ALIASES[normalized] || LEAGUE_ALIASES[leagueName.toLowerCase()];
  const candidates = aliasMatch
    ? [aliasMatch, leagueName]
    : [leagueName, 'Brazilian_' + leagueName];

  for (const candidate of candidates) {
    const queryFormat = candidate.replace(/\s+/g, '_');
    try {
      const res = await fetch(
        `https://www.thesportsdb.com/api/v1/json/3/search_all_teams.php?l=${encodeURIComponent(queryFormat)}&p=1`
      );
      const data = await safeJson(res);
      if (data && data.teams && data.teams.length > 0) {
        const displayName = aliasMatch || candidate;
        const seenIds = new Set(data.teams.map(t => t.idTeam));
        const hasMore = data.teams.length >= 50;
        leaguePag = { queryFormat, displayName, page: 1, seenIds, history: [data.teams], hasMore };
        renderTeams(data.teams, displayName, hasMore, false);
        return;
      }
    } catch (e) { console.error(e); }
  }

  showToast(
    'Campeonato não encontrado. Tente: "Copa do Nordeste", "Brasileirao", "Serie A", "Premier League"...',
    'error'
  );
}

async function nextLeaguePage() {
  if (!leaguePag || !leaguePag.hasMore) return;
  leaguePag.page++;
  showToast(`Buscando página ${leaguePag.page}...`, 'success');
  try {
    const res = await fetch(
      `https://www.thesportsdb.com/api/v1/json/3/search_all_teams.php?l=${encodeURIComponent(leaguePag.queryFormat)}&p=${leaguePag.page}`
    );
    const data = await safeJson(res);
    if (data && data.teams) {
      const newTeams = data.teams.filter(t => !leaguePag.seenIds.has(t.idTeam));
      if (newTeams.length === 0) {
        leaguePag.hasMore = false;
        showToast('Todos os times do campeonato já foram listados.', 'error');
        leaguePag.page--;
        return;
      }
      newTeams.forEach(t => leaguePag.seenIds.add(t.idTeam));
      leaguePag.history.push(newTeams);
      leaguePag.hasMore = data.teams.length >= 50 && newTeams.length >= 40;
      renderTeams(newTeams, leaguePag.displayName, leaguePag.hasMore, true);
    }
  } catch (e) {
    console.error(e);
    showToast('Erro ao buscar próxima página.', 'error');
    leaguePag.page--;
  }
}

function prevLeaguePage() {
  if (!leaguePag || leaguePag.page <= 1) return;
  leaguePag.page--;
  const teams = leaguePag.history[leaguePag.page - 1];
  renderTeams(teams, leaguePag.displayName, true, leaguePag.page > 1);
}

function populateFilters(data) {
  // Pegar valores únicos de esporte e país (ou liga como fallback para país em eventos)
  const sports = [...new Set(data.map(item => item.strSport).filter(Boolean))].sort();
  
  // Para eventos, strCountry as vezes é null, então usamos strLeague como alternativa ou apenas strCountry se existir
  const countries = [...new Set(data.map(item => item.strCountry || item.strLeague).filter(Boolean))].sort();

  // Popular Select de Esportes
  const currentSport = filterSport.value;
  filterSport.innerHTML = '<option value="">🏅 Todos os Esportes</option>';
  sports.forEach(s => {
    const opt = document.createElement('option');
    opt.value = s;
    opt.textContent = s;
    filterSport.appendChild(opt);
  });
  filterSport.value = sports.includes(currentSport) ? currentSport : '';

  // Popular Select de Países/Ligas
  const currentCountry = filterCountry.value;
  filterCountry.innerHTML = '<option value="">🌍 Todos os Filtros (País/Liga)</option>';
  countries.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    filterCountry.appendChild(opt);
  });
  filterCountry.value = countries.includes(currentCountry) ? currentCountry : '';
}

function applyFilters() {
  if (!currentResults.length) return;
  
  const sport = filterSport.value;
  const country = filterCountry.value;

  const filtered = currentResults.filter(item => {
    const matchSport = !sport || item.strSport === sport;
    const matchCountry = !country || (item.strCountry === country || item.strLeague === country);
    return matchSport && matchCountry;
  });

  if (currentSearchMode === 'team-list') {
    renderTeams(filtered, leaguePag ? leaguePag.displayName : 'Busca', leaguePag ? leaguePag.hasMore : false, leaguePag ? (leaguePag.page > 1) : false, true);
  } else {
    renderEvents(filtered, true);
  }
}


function renderTeams(teams, leagueName, hasMore = false, hasPrev = false, isFiltering = false) {
  resultsTitle.classList.remove('hidden');

  // Controle de visibilidade da barra de filtros
  if (teams.length > 0 || isFiltering) {
    leagueFiltersBar.classList.remove('hidden');
  } else {
    leagueFiltersBar.classList.add('hidden');
  }

  // Só popula os filtros se NÃO estiver filtrando
  if (!isFiltering) {
    currentResults = teams;
    currentSearchMode = 'team-list';
    populateFilters(teams);
  }

  const pageNum = leaguePag ? leaguePag.page : 1;

  eventsGrid.innerHTML = `
    <p class="league-subtitle">
      🏆 <strong>${leagueName}</strong> — ${teams.length} time(s) nesta página · Pág. ${pageNum}<br>
      <small>Clique em um time para ver seus jogos.</small>
    </p>
  `;

  teams.forEach(team => {
    const el = document.createElement('div');
    el.className = 'event-card team-card';
    el.innerHTML = `
      ${team.strBadge
        ? `<img src="${team.strBadge}/tiny" class="team-card-badge" alt="${team.strTeam}" onerror="this.style.display='none'">`
        : `<div class="team-card-placeholder">🏟️</div>`
      }
      <div class="teams">${team.strTeam}</div>
      <div class="competition">${team.strLeague || leagueName}</div>
      <div class="datetime">${team.strCountry || ''} ${team.intFormedYear ? '· Fundado em ' + team.intFormedYear : ''}</div>
    `;
    el.onclick = () => {
      searchInput.value = team.strTeam;
      searchType.value = 'team';
      searchHint.textContent = HINTS['team'];
      searchByTeam(team.strTeam);
    };
    eventsGrid.appendChild(el);
  });

  // Botões de navegação de página
  if (hasPrev || hasMore) {
    const nav = document.createElement('div');
    nav.className = 'league-page-nav';
    nav.innerHTML = `
      ${hasPrev ? `<button class="league-nav-btn" onclick="prevLeaguePage()">← Página Anterior</button>` : '<span></span>'}
      <span class="league-page-indicator">Página ${pageNum}</span>
      ${hasMore ? `<button class="league-nav-btn" onclick="nextLeaguePage()">Próxima Página →</button>` : '<span></span>'}
    `;
    eventsGrid.appendChild(nav);
  }
}



function renderEvents(events, isFiltering = false) {
  resultsTitle.classList.remove('hidden');
  
  if (events.length > 0 || isFiltering) {
    leagueFiltersBar.classList.remove('hidden');
  } else {
    leagueFiltersBar.classList.add('hidden');
  }

  if (!isFiltering) {
    currentResults = events;
    currentSearchMode = 'event-list';
    populateFilters(events);
  }

  eventsGrid.innerHTML = '';

  events.forEach(ev => {
    const el = document.createElement('div');
    el.className = 'event-card';
    el.innerHTML = `
      <div class="competition">${ev.strLeague || 'Liga Desconhecida'}</div>
      <div class="teams">${ev.strEvent || (ev.strHomeTeam + ' vs ' + ev.strAwayTeam)}</div>
      <div class="datetime">${ev.dateEvent || 'S/ Data'} | ${ev.strTime || 'S/ Hora'}</div>
    `;
    el.onclick = () => selectMatch(ev);
    eventsGrid.appendChild(el);
  });
}

async function selectMatch(ev) {
  currentSelectedMatch = ev;
  showToast('Carregando informações do confronto...', 'success');

  window.scrollTo({
    top: selectedMatchSection.offsetTop,
    behavior: 'smooth'
  });

  // Atualizar nomes, data, hora, etc
  document.getElementById('match-date').textContent = ev.dateEvent || 'S/D';
  document.getElementById('match-time').textContent = ev.strTime ? ev.strTime.substring(0, 5) : 'S/H';
  document.getElementById('match-league').textContent = ev.strLeague || 'Amistoso';

  document.getElementById('name-team-home').textContent = ev.strHomeTeam;
  document.getElementById('name-team-away').textContent = ev.strAwayTeam;

  // Render placeholders pro badge por enquanto
  document.getElementById('img-team-home').src = 'https://via.placeholder.com/150?text=Logo+Casa';
  document.getElementById('img-team-away').src = 'https://via.placeholder.com/150?text=Logo+Fora';

  selectedMatchSection.classList.remove('hidden');

  // Buscar Badges (Brasões) se o evento tiver strHomeTeamBadge (algumas vezes tem), senão lookUp via id
  let homeBadgeURL = ev.strHomeTeamBadge || '';
  let awayBadgeURL = ev.strAwayTeamBadge || '';

  if (!homeBadgeURL && ev.idHomeTeam) {
    const tHome = await fetchTeamData(ev.idHomeTeam);
    if (tHome) { homeBadgeURL = tHome.strBadge; homeTeamData = tHome; }
  } else {
    homeTeamData = { strTeam: ev.strHomeTeam, strBadge: homeBadgeURL };
  }

  if (!awayBadgeURL && ev.idAwayTeam) {
    const tAway = await fetchTeamData(ev.idAwayTeam);
    if (tAway) { awayBadgeURL = tAway.strBadge; awayTeamData = tAway; }
  } else {
    awayTeamData = { strTeam: ev.strAwayTeam, strBadge: awayBadgeURL };
  }

  if (homeBadgeURL) document.getElementById('img-team-home').src = homeBadgeURL;
  if (awayBadgeURL) document.getElementById('img-team-away').src = awayBadgeURL;
}

async function fetchTeamData(teamId) {
  try {
    const res = await fetch(`https://www.thesportsdb.com/api/v1/json/3/lookupteam.php?id=${teamId}`);
    const data = await res.json();
    if (data.teams && data.teams.length > 0) {
      return data.teams[0];
    }
  } catch (e) {
    console.error('Falha ao obter time:', e);
  }
  return null;
}

// ==========================
// FUNÇÕES DE DOWNLOAD
// ==========================

// Função utilitária para download
function downloadFile(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  a.remove();
}

async function downloadImage(url, filename) {
  return new Promise((resolve) => {
    // Usa weserv.nl como proxy de imagem com suporte a CORS
    // Remove o protocolo (https://) pois weserv não o aceita na query string
    const strippedUrl = url.replace(/^https?:\/\//, '');
    const proxyUrl = `https://images.weserv.nl/?url=${strippedUrl}&output=png`;

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (blob) {
          downloadFile(blob, filename);
        } else {
          showToast('Falha ao gerar arquivo de imagem.', 'error');
        }
        resolve();
      }, 'image/png');
    };

    img.onerror = () => {
      showToast('Não foi possível baixar o brasão. Abrindo no navegador...', 'error');
      window.open(url, '_blank');
      resolve();
    };

    img.src = proxyUrl;
  });
}

document.getElementById('btn-download-badges').addEventListener('click', async () => {
  if (!currentSelectedMatch) return;
  const hTeam = document.getElementById('name-team-home').textContent;
  const aTeam = document.getElementById('name-team-away').textContent;

  const hImage = document.getElementById('img-team-home').src;
  const aImage = document.getElementById('img-team-away').src;

  showToast('Iniciando o download dos brasões...', 'success');
  if (!hImage.includes('placeholder')) await downloadImage(hImage, `brasao_${hTeam.replace(/\\s+/g, '_')}.png`);
  if (!aImage.includes('placeholder')) await downloadImage(aImage, `brasao_${aTeam.replace(/\\s+/g, '_')}.png`);
});

document.getElementById('btn-download-json').addEventListener('click', () => {
  if (!currentSelectedMatch) return;

  const partidaPayload = {
    time1: currentSelectedMatch.strHomeTeam,
    time2: currentSelectedMatch.strAwayTeam,
    data: currentSelectedMatch.dateEvent, // YYYY-MM-DD
    hora: currentSelectedMatch.strTime,   // HH:MM:SS
    campeonato: currentSelectedMatch.strLeague
  };

  const bgBlob = new Blob([JSON.stringify(partidaPayload, null, 2)], { type: 'application/json' });
  const filename = `partida_${partidaPayload.time1}_vs_${partidaPayload.time2}.json`.replace(/\\s+/g, '_');
  downloadFile(bgBlob, filename);
  showToast('JSON gerado e salvo!', 'success');
});

// ==========================
// COMPONENTE TOAST
// ==========================
function showToast(message, type = 'success') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${message}</span>`;
  toastContainer.appendChild(t);

  setTimeout(() => {
    t.style.animation = 'slideIn 0.3s ease reverse backwards';
    setTimeout(() => t.remove(), 300);
  }, 4000);
}
