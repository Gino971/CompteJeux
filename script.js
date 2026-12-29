  // debug banner removed
  // Lance l'initialisation une fois le DOM chargé
  window.addEventListener('DOMContentLoaded', init);
  // Gestion du nombre de lettres via le select
  const wordlenSelect = document.getElementById('wordlen-select');
  function updateInputs() {
    const letterBoxesContainer = document.getElementById('letterBoxesContainer');
    const searchModeRow = document.getElementById('searchModeRow');
    const resultsDiv = document.getElementById('searchResults');
    if (!wordlenSelect || !letterBoxesContainer || !searchModeRow) return;
    const existingValues = Array.from(letterBoxesContainer.querySelectorAll('.letter-box')).map((input) => input.value);
    const selectedValue = wordlenSelect.value;
    const isAllLengths = selectedValue === 'tous';
    const len = isAllLengths ? 15 : (parseInt(selectedValue) || 0);
    const exactMode = document.querySelector('input[name="searchMode"][value="exact"]');
    const anywhereMode = document.querySelector('input[name="searchMode"][value="anywhere"]');
    const exactModeLabel = exactMode ? exactMode.closest('.mode-label') : null;
    letterBoxesContainer.innerHTML = '';
    if(resultsDiv) resultsDiv.innerHTML = '';
    if(len < 2 || len > 15){ searchModeRow.style.display = 'none'; return; }
    if(exactMode) exactMode.disabled = isAllLengths;
    if(exactModeLabel) exactModeLabel.style.display = isAllLengths ? 'none' : '';
    if(anywhereMode && isAllLengths) anywhereMode.checked = true;
    for(let i = 0; i < len; i++){
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.maxLength = 1;
      inp.className = 'letter-box';
      inp.setAttribute('data-pos', i);
      const preservedValue = String(existingValues[i] || '').toUpperCase().replace(/[^A-Z]/g, '');
      if(preservedValue){
        inp.value = preservedValue;
        inp.classList.add('filled');
      }
      inp.addEventListener('input', function(){
        this.value = this.value.toUpperCase().replace(/[^A-Z]/g, '');
        if(this.value) this.classList.add('filled');
        else this.classList.remove('filled');
        if(this.value && i < len - 1){
          const next = letterBoxesContainer.querySelectorAll('.letter-box')[i + 1];
          if(next) next.focus();
        }
      });
      inp.addEventListener('keydown', function(e){
        if(e.key === 'Backspace' && !this.value && i > 0){
          const prev = letterBoxesContainer.querySelectorAll('.letter-box')[i - 1];
          if(prev){ prev.focus(); prev.value = ''; prev.classList.remove('filled'); }
        }
        if(e.key === 'Enter'){ e.preventDefault(); $('searchWordsBtn')?.click(); }
      });
      letterBoxesContainer.appendChild(inp);
    }
    searchModeRow.style.display = 'flex';
    if(len > 0){
      const boxes = letterBoxesContainer.querySelectorAll('.letter-box');
      const firstEmpty = Array.from(boxes).find((box) => !box.value);
      (firstEmpty || boxes[Math.min(existingValues.length, len) - 1] || boxes[0]).focus();
    }
  }

  if(wordlenSelect){
    wordlenSelect.addEventListener('change', updateInputs);
  }
// Standalone app (no Electron/Capacitor). Uses localStorage only.
// const STORAGE_KEY = 'scorekeeper_history_v1' // supprimé
const LISTS_KEY = 'scorekeeper_lists_v1'
const BOARD_KEY = 'scorekeeper_board_v1'
const $ = id => document.getElementById(id)
let state = { available: [], game: [], board: { rounds: [], players: [] }, timer: { duration: 60, remaining: 60, running: false } } // history supprimé
// ODS wordlist set (loaded from ODS9.txt if present)
let odsSet = null
let wordsList = []
let odsAvailable = false

function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}

async function init(){
  // attempt to load local ODS file (non-blocking if missing)
  await loadODS()
  bind()
  initBoardKeyboardViewport()
  loadLists()
  // loadHistory() supprimé
  loadBoard()
  renderAll()
  showTab('giantCheck')
  // renderHistory() supprimé
}

async function loadODS(){
  odsSet = null
  wordsList = []
  odsAvailable = false
  try{
    const embeddedWords = Array.isArray(window.__ODS_WORDS__) ? window.__ODS_WORDS__ : []
    if(embeddedWords.length){
      wordsList = embeddedWords.map(w => String(w || '').trim()).filter(Boolean)
      odsSet = new Set(wordsList.map(w=>normalizeWord(w)))
      if(odsSet.size) odsAvailable = true
      if(odsAvailable) return
    }
  }catch(e){}
  try{
    const r = await fetch('ODS9.txt')
    if(r && r.ok){
      const txt = await r.text()
      const lines = txt.split(/\r?\n/)
      odsSet = new Set()
      for(const l of lines){ const w = (l||'').trim(); if(!w) continue; wordsList.push(w); odsSet.add(normalizeWord(w)) }
      if(odsSet.size) odsAvailable = true
      return
    }
  }catch(e){}
  // fallback to embedded seed element
  try{
    const seed = document.getElementById('seed-ods')
    if(seed){
      const words = (seed.textContent || '').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
      if(words.length){ wordsList = words; odsSet = new Set(words.map(w=>normalizeWord(w))); odsAvailable = true; return }
    }
  }catch(e){}
  odsSet = null
  wordsList = []
  odsAvailable = false
}

// Normalize a word: remove diacritics and uppercase for accent-insensitive comparisons
function normalizeWord(w){
  if(!w) return '';
  try{
    return String(w).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  }catch(e){
    return String(w).toUpperCase();
  }
}

function bind(){
        // Génération dynamique des options du select pour le nombre de lettres
        setTimeout(()=>{
          const wordlenSelect = document.getElementById('wordlen-select');
          if(wordlenSelect){
            // Toujours régénérer pour éviter les bugs d'affichage
            wordlenSelect.innerHTML = '';
            const allOpt = document.createElement('option');
            allOpt.value = 'tous';
            allOpt.textContent = 'Toutes';
            allOpt.selected = true;
            wordlenSelect.appendChild(allOpt);
            for(let i=2; i<=15; i++){
              const opt = document.createElement('option');
              opt.value = i;
              opt.textContent = i;
              wordlenSelect.appendChild(opt);
            }
            // Génère les inputs au chargement (valeur par défaut)
            updateInputs();
            // Suppression du hack mobile : laisser le comportement natif du select
          }
        }, 200);
        // Bouton reset du nombre de lettres (doit être dans bind pour exister au bon moment)
        setTimeout(()=>{
          const resetWordLengthBtn = document.getElementById('resetWordLengthBtn');
          const wordlenSelect = document.getElementById('wordlen-select');
          if(resetWordLengthBtn && wordlenSelect){
            resetWordLengthBtn.addEventListener('click', ()=>{
              const letterBoxesContainer = document.getElementById('letterBoxesContainer');
              if(letterBoxesContainer){
                letterBoxesContainer.querySelectorAll('.letter-box').forEach((input) => {
                  input.value = '';
                  input.classList.remove('filled');
                });
              }
              wordlenSelect.value = 'tous';
              wordlenSelect.dispatchEvent(new Event('change'));
              wordlenSelect.focus();
            });
          }
        }, 200);
    // Onglet jeux de lettres
    const _tabGiantCheck = $('tabGiantCheckBtn');
    if(_tabGiantCheck) _tabGiantCheck.addEventListener('click', ()=>showTab('giantCheck'));

  // Track next intended input target (mousedown/pointerdown happens before blur/change)
  document.addEventListener('pointerdown', function(e){
    try{
        var t = e.target && e.target.closest && e.target.closest('input.yams-input');
      if(t){ window.__yamsNextFocus = { player: t.getAttribute('data-player'), fig: t.getAttribute('data-fig') }; } else { window.__yamsNextFocus = null }
    }catch(e){ window.__yamsNextFocus = null }
  }, true);

  const _tabLists = $('tabListsBtn'); if(_tabLists) _tabLists.addEventListener('click', ()=>showTab('lists'))
  const _tabYams = $('tabYamsBtn'); if(_tabYams) _tabYams.addEventListener('click', ()=>{ renderYams(); showTab('yams') })
  const _tabSimon = $('tabSimonBtn'); if(_tabSimon) _tabSimon.addEventListener('click', ()=> showTab('simon'))
  const _tabMorpion = $('tabMorpionBtn'); if(_tabMorpion) _tabMorpion.addEventListener('click', ()=> showTab('morpion'))
  const _tab421 = $('tab421Btn');
  if(_tab421) _tab421.addEventListener('click', ()=> { showTab('421'); });
  const _tabTimer = $('tabTimerBtn'); if(_tabTimer) _tabTimer.addEventListener('click', ()=> showTab('timer'))
  // Bouton reset Yams
  setTimeout(()=>{
    const btn = $('yamsResetBtn');
    if(btn) btn.addEventListener('click', function(){
      if(!confirm('Remettre à zéro le tableau Yams ?')) return;
      window.yamsState = {};
      renderYams();
    });
  }, 300);
  const _addPlayerInput = $('addPlayerInput')
  if(_addPlayerInput){
    const _submitAdd = (e) => {
      const isEnter = e && (e.key === 'Enter' || e.key === 'Return' || e.keyCode === 13 || e.which === 13)
      if(!isEnter) return
      // prevent double submission from multiple key events
      if(_addPlayerInput.dataset._submitted === '1') return
      _addPlayerInput.dataset._submitted = '1'
      setTimeout(()=>{ delete _addPlayerInput.dataset._submitted }, 400)
      try{ e.preventDefault() }catch(e){}
      const v = (_addPlayerInput.value||'').trim()
      if(v){ addAvailable(v); _addPlayerInput.value = '' }
    }
    _addPlayerInput.addEventListener('keydown', _submitAdd)
    _addPlayerInput.addEventListener('keypress', _submitAdd)
    _addPlayerInput.addEventListener('keyup', _submitAdd)
    _addPlayerInput.addEventListener('input', (e)=>{})
    const _addPlayerBtn = $('addPlayerBtn')
    if(_addPlayerBtn){
      const _btnHandler = (ev) => { ev.preventDefault(); const v = (_addPlayerInput.value||'').trim(); if(!v) return; addAvailable(v); _addPlayerInput.value=''; _addPlayerInput.focus(); }
      _addPlayerBtn.addEventListener('click', _btnHandler)
      _addPlayerBtn.addEventListener('touchend', _btnHandler)
      _addPlayerBtn.addEventListener('pointerup', _btnHandler)
    }
    const _addPlayerForm = $('addPlayerForm')
    if(_addPlayerForm){ _addPlayerForm.addEventListener('submit', (ev)=>{ try{ ev.preventDefault() }catch(e){} const v = (_addPlayerInput.value||'').trim(); if(!v) return; addAvailable(v); _addPlayerInput.value=''; _addPlayerInput.focus(); }) }
  }
  // Click / touch handler for general list: row click = move to game; trash button = delete
  (function(){
    const list = $('generalTbody')
    if(!list) return
    const handler = (e) => {
      // Fallback universel : suppression sur tous les événements
      const delBtn = e.target.closest('.del');
      if(delBtn) {
        const tr = delBtn.closest('tr');
        if(!tr) return;
        const id = tr.dataset.id;
        e.preventDefault && e.preventDefault();
        e.stopPropagation && e.stopPropagation();
        deleteAvailable(id);
        return;
      }
      const tr = e.target.closest('tr');
      if(!tr) return;
      moveToGame(tr.dataset.id);
    }
    list.addEventListener('touchend', handler)
    list.addEventListener('pointerup', handler)
    list.addEventListener('click', handler)
  })()
  $('gameTbody').addEventListener('click', e=>{ const tr=e.target.closest('tr'); if(!tr) return; moveToAvailable(tr.dataset.id) })
  $('startGameBtn').addEventListener('click', ()=>startGame())
  // Icône quitter l'app
  const _quitAppBtn = $('quitAppBtn');
  if(_quitAppBtn){
    _quitAppBtn.addEventListener('click', ()=>{
      try{ window.close(); }catch(e){}
      try{
        document.body.innerHTML = `
          <div class="goodbye-screen">
            <div class="goodbye-inner">
              <h1>À bientôt</h1>
              <p>Tu peux fermer cet onglet.</p>
            </div>
          </div>`
      }catch(e){}
    });
  }
  const _resetScoresBtn = $('resetScoresBtn')
  if(_resetScoresBtn) _resetScoresBtn.addEventListener('click', ()=>resetBoard())
  // timer hooks
  const _timerStart = $('timerStartBtn')
  const _timerStop = $('timerStopBtn')
  const _timerDuration = $('timerDuration')
  if(_timerStart){ _timerStart.addEventListener('click', ()=>{ const v = Number((_timerDuration && _timerDuration.value) || 0); if(!v || v <= 0) return alert('Durée invalide'); startTimer(v) }) }
  if(_timerStop){ _timerStop.addEventListener('click', ()=> stopTimer()) }
  // Gestion du bouton global de réinitialisation
  const _globalResetBtn = $('globalResetBtn');
  if(_globalResetBtn){
    _globalResetBtn.addEventListener('click', ()=>{
      // Détecter l'onglet actif et appeler la fonction de reset correspondante
      const tabs = [
        {id: 'boardTab', fn: resetBoard},
        {id: 'yamsTab', fn: function(){ window.yamsState = {}; renderYams(); }},
        {id: '421Tab', fn: function(){ try{ if(window.reset421) window.reset421(); else if(window.resetFourTwoOne) window.resetFourTwoOne(); else { const btn = document.getElementById('reset421Btn'); if(btn) btn.click(); } }catch(e){} }},
        {id: 'timerTab', fn: function(){ try{ if(window.stopTimer) window.stopTimer(); const s = Math.max(1, Number(document.getElementById('timerCustom')?.value)||60); const disp = document.getElementById('bigTimerDisplay'); if(disp) disp.textContent = (window.formatTime?s*1000:(''+s)); }catch(e){} }},
        {id: 'simonTab', fn: function(){ try{ if(window.resetSimon) window.resetSimon(); }catch(e){} }},
      ];
      for(const t of tabs){
        const el = document.getElementById(t.id);
        if(el && !el.classList.contains('hidden')){ t.fn(); break; }
      }
    });
  }
  // Gestion robuste des boutons du modal "Terminer"
  const modalSave = $('modalSave');
  const modalResume = $('modalResume');
  const modalReset = $('modalReset');
  if (!modalSave || !modalResume || !modalReset) {
    console.error('[bind] Boutons du modal Terminer manquants:', {modalSave, modalResume, modalReset});
  } else {
    modalSave.addEventListener('click', ()=>{ try{ doEndGameSave() }catch(e){ console.error('save error',e) } finally{ hideModal() } });
    modalResume.addEventListener('click', ()=>{ hideModal() });
    modalReset.addEventListener('click', ()=>{ try{ state.board={rounds:[],players:[]} ; persistBoard(); renderBoard(); /* showTab('lists') */ }catch(e){ console.error('reset error', e) } finally{ hideModal() } });
    // quit button: try to close window, fallback to goodbye screen
    let modalQuit = document.getElementById('modalQuit');
    if (!modalQuit) {
      modalQuit = document.createElement('button');
      modalQuit.id = 'modalQuit';
      modalQuit.type = 'button';
      modalQuit.className = 'btn ghost';
      modalQuit.textContent = 'Quitter';
      const parent = modalSave.parentNode;
      if (parent) parent.appendChild(modalQuit);
    }
    modalQuit.addEventListener('click', ()=>{
      try{ window.close(); }catch(e){ /* fallback */ }
      try{
        document.body.innerHTML = `
          <div class="goodbye-screen">
            <div class="goodbye-inner">
              <h1>À bientôt</h1>
              <p>Tu peux fermer cet onglet.</p>
            </div>
          </div>`
      }catch(e){}
    });
  }
  // allow clicking backdrop to close modal and Esc to dismiss
  const _modal = $('endGameModal')
  if(_modal){
    _modal.addEventListener('click', (ev)=>{ if(ev.target === _modal) hideModal() })
  }
  document.addEventListener('keydown', (ev)=>{ if(ev.key === 'Escape') hideModal() })

  // Jeux de lettres : logique du vérificateur
  const giantInput = $('giantWordCheckInput');
  const giantBtn = $('giantWordCheckBtn');
  const giantResult = $('giantWordCheckResult');

  // Désactiver suggestions/autocomplétion et correction automatique du navigateur
  if(giantInput){
    try{
      giantInput.setAttribute('autocomplete','off');
      giantInput.autocomplete = 'off';
      giantInput.setAttribute('autocorrect','off');
      giantInput.setAttribute('autocapitalize','off');
      giantInput.setAttribute('spellcheck','false');
      giantInput.spellcheck = false;
      if(giantInput.form) giantInput.form.setAttribute('autocomplete','off');
    }catch(e){}
  }

  if(giantBtn && giantInput && giantResult){
    let lastGiantValue = '';
    giantInput.addEventListener('input', ()=>{ lastGiantValue = giantInput.value; });
    giantInput.addEventListener('compositionend', ()=>{ lastGiantValue = giantInput.value; });
    giantBtn.addEventListener('pointerdown', (e)=>{ lastGiantValue = giantInput.value; });
    function sortedLetters(str) {
      return str.normalize('NFD').replace(/[^A-Za-z]/g,'').toUpperCase().split('').sort().join('');
    }
    const handleGiantCheck = ()=>{
      const w = (giantInput.value || lastGiantValue || '').trim();
      if(!w) { giantResult.textContent = 'Entrez un mot'; giantResult.className = 'giant-wordcheck-result unknown'; return; }
      checkWord(w).then(r=>{
        if(r && r.valid){
          giantResult.textContent = `${w} est valide`;
          giantResult.className = 'giant-wordcheck-result valid';
        } else if(r && r.valid === false){
          // Chercher toutes les anagrammes autorisées (dédupliquées)
          const sorted = sortedLetters(w);
          const anagrams = wordsList.filter(word =>
            word.length === w.length &&
            sortedLetters(word) === sorted &&
            word.toUpperCase() !== w.toUpperCase()
          );
          // Dédupliquer en ignorant la casse tout en conservant la première occurrence
          const uniqueAnagrams = [...new Map(anagrams.map(a => [a.toUpperCase(), a])).values()];
          if(uniqueAnagrams.length > 0){
            giantResult.innerHTML = `${escapeHtml(w)} n'est pas valide.<br><span class="anagram-label">Anagrammes autorisées :</span> <strong class="anagram-list">${uniqueAnagrams.map(escapeHtml).join(', ')}</strong>`;
            giantResult.className = 'giant-wordcheck-result invalid';
          } else {
            giantResult.textContent = `${w} n'est pas valide et aucune anagramme autorisée trouvée.`;
            giantResult.className = 'giant-wordcheck-result invalid';
          }
        } else {
          giantResult.textContent = `Impossible de vérifier`;
          giantResult.className = 'giant-wordcheck-result unknown';
        }
        try{ giantInput.value=''; giantInput.focus(); }catch(e){}
      })
    };
    // Use assignment to ensure a single handler (avoid duplicate listeners)
    giantBtn.onclick = handleGiantCheck;
    giantInput.onkeydown = e=>{ if(e.key==='Enter'){ handleGiantCheck() } };
  }

  // Logique de recherche de mots
  // Recherche de mots : handler réutilisé
  const searchBtn = document.getElementById('searchWordsBtn');
  const searchMoreBtn = document.getElementById('searchMoreResultsBtn');
  const searchMoreLabel = document.getElementById('searchMoreResultsLabel');
  const SEARCH_INITIAL_LIMIT = 500;
  const SEARCH_MORE_STEP = 200;
  function updateMoreResultsButton(totalCount, visibleTotal) {
    if(!searchMoreBtn) return;
    if(!totalCount || !visibleTotal) {
      searchMoreBtn.style.display = 'none';
      if(searchMoreLabel) {
        searchMoreLabel.textContent = '';
        searchMoreLabel.style.display = 'none';
      }
      return;
    }
    const hiddenCount = Math.max(0, totalCount - visibleTotal);
    if(hiddenCount > 0) {
      searchMoreBtn.textContent = '+';
      searchMoreBtn.style.display = 'inline-flex';
      if(searchMoreLabel) {
        searchMoreLabel.textContent = `Cliquez sur + pour afficher ${Math.min(SEARCH_MORE_STEP, hiddenCount)} mots de plus (${hiddenCount} restants)`;
        searchMoreLabel.style.display = 'inline';
      }
    } else {
      searchMoreBtn.style.display = 'none';
      if(searchMoreLabel) {
        searchMoreLabel.textContent = 'Tous les resultats sont affiches.';
        searchMoreLabel.style.display = 'inline';
      }
    }
  }
  function renderGroupedResults(resultsDiv, allResults, visibleTotal, introNote) {
    const visibleResults = allResults.slice(0, visibleTotal);
    const hiddenCount = Math.max(0, allResults.length - visibleResults.length);
    const summaryNote = `<p>${visibleResults.length} mots affiches sur ${allResults.length}.${hiddenCount > 0 ? ` ${hiddenCount} restants, le bouton + en affiche ${Math.min(SEARCH_MORE_STEP, hiddenCount)} de plus.` : ''}</p>`;
    const groupedWords = new Map();
    for(const word of visibleResults){
      const groupKey = word.length;
      if(!groupedWords.has(groupKey)) groupedWords.set(groupKey, []);
      groupedWords.get(groupKey).push(word);
    }
    const groupedHtml = Array.from(groupedWords.keys())
      .sort((a, b) => a - b)
      .map(groupKey => {
        const words = groupedWords.get(groupKey) || [];
        const wordsHtml = words.map(word => `<li>${word}</li>`).join('');
        return `<section class="search-results-group"><div class="search-results-group-header"><h4>${groupKey} lettres</h4></div><ul>${wordsHtml}</ul></section>`;
      })
      .join('');
    resultsDiv.innerHTML = introNote + summaryNote + groupedHtml;
    updateMoreResultsButton(allResults.length, visibleResults.length);
  }
  function handleSearch() {
    const letterBoxesContainer = document.getElementById('letterBoxesContainer');
    const resultsDiv = document.getElementById('searchResults');
    if(!letterBoxesContainer) return;
    const boxes = letterBoxesContainer.querySelectorAll('.letter-box');
    const len = boxes.length;
    const isAllLengths = wordlenSelect && wordlenSelect.value === 'tous';
    if(searchMoreBtn) searchMoreBtn.style.display = 'none';
    if(!len){ if(resultsDiv) resultsDiv.innerHTML = '<p>Choisissez un nombre de lettres</p>'; return; }
    if(!odsAvailable || !wordsList.length){
      if(resultsDiv) resultsDiv.innerHTML = '<p>Liste de mots non disponible</p>';
      return;
    }
    const selectedMode = (document.querySelector('input[name="searchMode"]:checked') || {}).value || 'exact';
    const mode = isAllLengths ? 'anywhere' : selectedMode;
    const pattern = [];
    for(let i = 0; i < len; i++){
      pattern.push((boxes[i].value || '').toUpperCase());
    }
    const seenWords = new Set();
    const requiredLetters = pattern.filter(l => l);
    const lengthBuckets = new Map();
    const matchesWord = mode === 'exact'
      ? (word) => {
          if(word.length !== len) return false;
          const upper = word.toUpperCase();
          for(let i = 0; i < len; i++){
            if(pattern[i] && upper[i] !== pattern[i]) return false;
          }
          return true;
        }
      : (word) => {
          if(!isAllLengths && word.length !== len) return false;
          if(isAllLengths && (word.length < 2 || word.length > 15)) return false;
          const upper = word.toUpperCase();
          for(const letter of requiredLetters){
            if(!upper.includes(letter)) return false;
          }
          return true;
        };
    for(const word of wordsList){
      if(!matchesWord(word)) continue;
      const dedupeKey = word.toUpperCase();
      if(seenWords.has(dedupeKey)) continue;
      seenWords.add(dedupeKey);
      if(isAllLengths){
        const groupKey = word.length;
        if(!lengthBuckets.has(groupKey)) lengthBuckets.set(groupKey, []);
        lengthBuckets.get(groupKey).push(word);
      } else {
        if(!lengthBuckets.has(len)) lengthBuckets.set(len, []);
        lengthBuckets.get(len).push(word);
      }
    }
    const uniqueFiltered = isAllLengths
      ? Array.from(lengthBuckets.keys()).sort((a, b) => a - b).flatMap(groupKey => lengthBuckets.get(groupKey) || [])
      : (lengthBuckets.get(len) || []);
    if(uniqueFiltered.length === 0){
      if(resultsDiv) resultsDiv.innerHTML = '<p>Aucun mot trouvé</p>';
    } else {
      if(resultsDiv) {
        if(isAllLengths){
          const initialVisibleCount = Math.min(SEARCH_INITIAL_LIMIT, uniqueFiltered.length);
          const introNote = uniqueFiltered.length > SEARCH_INITIAL_LIMIT
            ? `<p>Affichage initial de ${SEARCH_INITIAL_LIMIT} mots, en commençant par les mots les plus courts.</p>`
            : '';
          resultsDiv.__allResults = uniqueFiltered;
          resultsDiv.__visibleTotal = initialVisibleCount;
          resultsDiv.__introNote = introNote;
          renderGroupedResults(resultsDiv, uniqueFiltered, initialVisibleCount, introNote);
        } else {
          delete resultsDiv.__allResults;
          delete resultsDiv.__visibleTotal;
          delete resultsDiv.__introNote;
          updateMoreResultsButton(0, 0);
          resultsDiv.innerHTML = '<p>' + uniqueFiltered.length + ' mots trouves.</p><ul>' + uniqueFiltered.map(word => `<li>${word}</li>`).join('') + '</ul>';
        }
      }
    }
  }

  const searchResultsDiv = document.getElementById('searchResults');
  if(searchBtn) searchBtn.onclick = handleSearch;
  if(searchMoreBtn) {
    searchMoreBtn.onclick = () => {
      if(!searchResultsDiv || !searchResultsDiv.__allResults || !searchResultsDiv.__visibleTotal) return;
      searchResultsDiv.__visibleTotal = Math.min(searchResultsDiv.__allResults.length, searchResultsDiv.__visibleTotal + SEARCH_MORE_STEP);
      renderGroupedResults(searchResultsDiv, searchResultsDiv.__allResults, searchResultsDiv.__visibleTotal, searchResultsDiv.__introNote || '');
    };
  }
}

// Le clavier iOS réduit le viewport visuel sans réduire le viewport CSS.
// Ancrer le tableau dans la zone réellement visible, même si Safari la décale.
let boardViewportFrame = null;
function scheduleBoardViewport(){
  if(boardViewportFrame !== null) return;
  boardViewportFrame = requestAnimationFrame(()=>{
    boardViewportFrame = null;
    syncBoardKeyboardViewport();
  });
}

function mountBoardShell(active){
  const tab = $('boardTab');
  const topbar = document.querySelector('.topbar');
  if(!tab || !topbar) return;
  let shell = tab.querySelector('.board-shell');
  if(active){
    if(!shell){
      shell = document.createElement('div');
      shell.className = 'board-shell';
      shell.appendChild(tab.querySelector('.box.active-game'));
      tab.appendChild(shell);
    }
    shell.prepend(topbar);
  } else if(shell && shell.contains(topbar)){
    document.body.insertBefore(topbar, document.querySelector('.container'));
  }
}

function initBoardKeyboardViewport(){
  const viewport = window.visualViewport;
  if(!viewport) return;
  viewport.addEventListener('resize', scheduleBoardViewport);
  viewport.addEventListener('scroll', scheduleBoardViewport);
  window.addEventListener('resize', scheduleBoardViewport);
  window.addEventListener('scroll', scheduleBoardViewport);
  document.addEventListener('focusin', e=>{
    if(e.target.matches('.board-score')) scheduleBoardViewport();
  });
  document.addEventListener('focusout', e=>{
    if(!e.target.matches('.board-score')) return;
    scheduleBoardViewport();
    // Relire la taille après l'animation de fermeture du clavier Safari.
    setTimeout(scheduleBoardViewport, 350);
  });
}

function syncBoardKeyboardViewport(){
  const viewport = window.visualViewport;
  const tab = $('boardTab');
  const box = document.querySelector('#boardTab .box.active-game');
  if(!viewport || !tab || tab.classList.contains('hidden') || !box) return;
  const shell = tab.querySelector('.board-shell');
  if(!shell) return;
  // Un seul repère DOCUMENT pour les menus et les scores. Ne pas additionner
  // offsetTop à des éléments fixed : Safari les décale déjà lors de la saisie.
  const pageTop = Number.isFinite(viewport.pageTop) ? viewport.pageTop : window.scrollY + viewport.offsetTop;
  shell.style.top = `${pageTop}px`;
  shell.style.height = `${viewport.height}px`;

  const input = document.activeElement;
  if(!input || !input.matches('.board-score') || !box.contains(input)) return;
  const scroll = box.querySelector('.scrabble-table-scroll');
  const foot = box.querySelector('tfoot');
  if(!scroll || !foot) return;
  const bounds = scroll.getBoundingClientRect();
  const field = input.getBoundingClientRect();
  const visibleTop = bounds.top + 4;
  const visibleBottom = bounds.bottom - foot.getBoundingClientRect().height - 4;
  if(field.bottom > visibleBottom) scroll.scrollTop += field.bottom - visibleBottom;
  else if(field.top < visibleTop) scroll.scrollTop -= visibleTop - field.top;
}

function updateBoardViewport(name){
  // Sur Safari iOS, maximum-scale empêche le zoom de focus ; le pincement
  // reste disponible. Ne pas appliquer cette restriction aux autres navigateurs.
  const ua = navigator.userAgent;
  const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /AppleWebKit/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if(!isIOS || !isSafari) return;
  const viewport = document.querySelector('meta[name="viewport"]');
  if(!viewport) return;
  const original = viewport.dataset.originalContent || viewport.content;
  viewport.dataset.originalContent = original;
  viewport.content = name === 'board' ? `${original},maximum-scale=1` : original;
}

function showTab(name){
  updateBoardViewport(name);
  mountBoardShell(name === 'board');
  document.body.classList.toggle('board-open', name === 'board');
  document.documentElement.classList.toggle('board-open', name === 'board');
  // hide all main tabs first
  const ids = ['listsTab','boardTab','yamsTab','simonTab','timerTab','morpionTab','421Tab','giantCheckTab']
  ids.forEach(id => { const el = document.getElementById(id); if(!el) return; el.classList.add('hidden') })
  // show requested tab
  if(name === 'lists') {
    $('listsTab').classList.remove('hidden')
  } else if(name === 'board') {
    $('boardTab').classList.remove('hidden')
    scheduleBoardViewport();
  } else if(name === 'yams') {
    $('yamsTab').classList.remove('hidden')
  } else if(name === 'simon') {
    const st = $('simonTab'); if(st) st.classList.remove('hidden')
  } else if(name === 'morpion') {
    const mt = $('morpionTab'); if(mt) mt.classList.remove('hidden')
  } else if(name === '421') {
    const ht = $('421Tab'); if(ht) ht.classList.remove('hidden')
  } else if(name === 'timer') {
    const tt = $('timerTab'); if(tt) tt.classList.remove('hidden')
  } else if(name === 'giantCheck') {
    const gt = $('giantCheckTab'); if(gt) gt.classList.remove('hidden')
    // Toujours régénérer les inputs à l’ouverture de l’onglet jeux de lettres
    setTimeout(()=>{ if(typeof updateInputs === 'function') updateInputs(); }, 0);
  }
}



function addAvailable(name){
  const p = { id: uid(), name };
  state.available.push(p);
  persistLists();
  try{ renderGeneral(); }catch(e){ try{ console.error('renderGeneral failed', e) }catch(_){} }
  try{ renderGame(); }catch(e){}
  // small visual feedback (toast)
  try{
    let t = document.getElementById('addToast')
    if(!t){ t = document.createElement('div'); t.id='addToast'; Object.assign(t.style,{position:'fixed',bottom:'16px',right:'16px',background:'#10b981',color:'#fff',padding:'8px 12px',borderRadius:'8px',zIndex:99999,boxShadow:'0 6px 20px rgba(0,0,0,0.2)'}); document.body.appendChild(t) }
    t.textContent = `+ ${name}`
    t.style.opacity = '1'
    setTimeout(()=>{ try{ t.style.transition='opacity 350ms'; t.style.opacity='0' }catch(e){} }, 800)
  }catch(e){}
}
function moveToGame(id){ const i=state.available.findIndex(p=>p.id===id); if(i===-1) return; const [p]=state.available.splice(i,1); state.game.push(p); persistLists(); renderAll() }
function moveToAvailable(id){ const i=state.game.findIndex(p=>p.id===id); if(i===-1) return; const [p]=state.game.splice(i,1); state.available.push(p); persistLists(); renderAll() }

function deleteAvailable(id){ const i = state.available.findIndex(p=>p.id===id); if(i===-1) return; state.available.splice(i,1); persistLists(); renderAll(); }

function renderAll(){ try{ renderGeneral() }catch(e){ console.error('renderAll.renderGeneral error',e) } try{ renderGame() }catch(e){ console.error('renderAll.renderGame error',e) } }
function renderGeneral(){
  try{
    const el = $('generalTbody');
    if(!el){ return }
    el.innerHTML = state.available.map(p => {
      return `<tr data-id="${p.id}"><td class="name-col">${escapeHtml(p.name)}</td><td class="action-col"><button type="button" class="del" title="Supprimer" aria-label="Supprimer">🗑</button></td></tr>`
    }).join('')
  }catch(e){ try{ console.error('renderGeneral catch', e, 'state.available=', state.available) }catch(_){} }
}
function renderGame(){ $('gameTbody').innerHTML = state.game.map(p=>`<tr data-id="${p.id}"><td class="name-col">${escapeHtml(p.name)}</td></tr>`).join('') }

// Board
function startGame(){
  if(state.game.length===0){
    alert('Sélectionner des joueurs');
    showTab('lists');
    return;
  }
  const players = state.game.map(p=>({id:p.id,name:p.name}));
  const currentPlayers = state.board.players || [];
  const samePlayers = players.length === currentPlayers.length && players.every((p,i)=>p.id === currentPlayers[i].id);
  if(!samePlayers || !state.board.rounds.length){
    state.board = {rounds:[{id:1,scores:{}}],players};
    persistBoard();
  }
  renderBoard();
  showTab('board');
}

function renderBoard(){
  const box = document.querySelector('#boardTab .box.active-game');
  if(!box) return;
  let names = box.querySelector('.board-names');
  if(!names){
    names = document.createElement('div');
    names.className = 'board-names';
    box.prepend(names);
  }
  // On cible le conteneur scrollable, pas directement le tableau
  let scrollDiv = document.querySelector('.scrabble-table-scroll');
  if(!scrollDiv) {
    // Création si absent
    const box = document.querySelector('#boardTab .box.active-game');
    if(!box) return;
    scrollDiv = document.createElement('div');
    scrollDiv.className = 'scrabble-table-scroll';
    box.appendChild(scrollDiv);
  }
  // Nettoyage du contenu
  scrollDiv.innerHTML = '';
  // Création du tableau
  const table = document.createElement('table');
  table.id = 'activeGameTableBoard';
  scrollDiv.appendChild(table);

  const players = (state.board && state.board.players) || [];
  const rounds = (state.board && state.board.rounds) || [];

  // Largeurs synchronisées avec le JS (responsive)
  let colWidth = 200;
  if(window.matchMedia && window.matchMedia('(max-width:520px)').matches) {
    colWidth = 100;
  }
  const colWidths = [colWidth].concat(players.map(()=>colWidth));
  const colgroupHtml = `<colgroup>${colWidths.map(w=>`<col style=\"width:${w}px;min-width:48px;max-width:${colWidth}px;\">`).join('')}</colgroup>`;

  // Build thead + tbody + tfoot from scratch
  const theadHtml = `<thead id="boardThead"><tr><th>Manche</th>${players.map(p=>`<th class="player-col" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</th>`).join('')}</tr></thead>`;

  let tbodyHtml = `<tbody id="activeGameTbodyBoard">`;
  rounds.forEach((rnd, ridx)=>{
    tbodyHtml += `<tr data-round="${ridx}"><td>M${ridx+1}</td>${players.map(p=>{ const v = (rnd.scores && (p.id in rnd.scores))? rnd.scores[p.id] : ''; return `<td><input type="number" class="board-score" aria-label="${escapeHtml(p.name)}, manche ${ridx+1}" data-player="${p.id}" data-round="${ridx}" value="${v}" inputmode="numeric" pattern="[0-9]*"></td>` }).join('')}</tr>`;
  });
  if(players.length){
    tbodyHtml += `<tr class="add-round-row"><td><button type="button" id="nextRoundBtn" class="add-round-btn" title="Ajouter une manche" aria-label="Ajouter une manche">+</button></td><td colspan="${players.length}"></td></tr>`;
  }
  tbodyHtml += `</tbody>`;

  const tfootHtml = `<tfoot id="boardTfoot"><tr><td>Total</td>${players.map(p=>{ const tot = rounds.reduce((s,r)=> s + Number((r.scores && r.scores[p.id])||0), 0); return `<td class="player-total">${tot}</td>` }).join('')}</tr></tfoot>`;

  // Les noms restent en dehors du conteneur des manches : aucun sticky requis.
  names.innerHTML = `<table id="boardNamesTable">${colgroupHtml}${theadHtml}</table>`;
  table.innerHTML = colgroupHtml + tbodyHtml + tfootHtml;
  const namesTable = names.querySelector('table');
  const alignColumns = ()=>{
    const width = Math.max(scrollDiv.clientWidth, colWidth * (players.length + 1));
    table.style.width = `${width}px`;
    namesTable.style.width = `${width}px`;
    names.scrollLeft = scrollDiv.scrollLeft;
  };
  alignColumns();
  scrollDiv.onscroll = ()=>{ names.scrollLeft = scrollDiv.scrollLeft; };
  // Recalculer les largeurs lors d'un changement d'orientation ou de fenêtre.
  if(box._boardResizeObserver) box._boardResizeObserver.disconnect();
  if(window.ResizeObserver){
    box._boardResizeObserver = new ResizeObserver(alignColumns);
    box._boardResizeObserver.observe(scrollDiv);
  }

  table.querySelector('#nextRoundBtn')?.addEventListener('click', nextRound);

  // attach handlers to inputs
  table.querySelectorAll('.board-score').forEach(inp=>{ inp.addEventListener('keydown', onBoardEnter); inp.addEventListener('blur', onBoardBlur) })
}

function onBoardEnter(e){
  if(e.key!=='Enter') return;
  e.preventDefault();
  const pid = e.target.dataset.player;
  const ridx = Number(e.target.dataset.round);
  const raw = e.target.value.trim();
  if(raw!=='' && !/^\d+$/.test(raw)){
    alert('Veuillez saisir un nombre entier.');
    e.target.value = '';
    e.target.focus();
    return;
  }
  const val = raw===''?0:Number(raw);
  if(!state.board.rounds[ridx].scores) state.board.rounds[ridx].scores = {};
  state.board.rounds[ridx].scores[pid]=val;
  persistBoard();
  const players = state.board.players;
  const playerIdx = players.findIndex(p=>p.id===pid);
  const isLastPlayerInRound = playerIdx === players.length -1;
  updateBoardTotals();
  if(isLastPlayerInRound && ridx === state.board.rounds.length - 1){
    $('nextRoundBtn')?.focus();
  } else {
    const nextRoundIdx = isLastPlayerInRound ? ridx+1 : ridx;
    const nextPlayerId = isLastPlayerInRound ? players[0].id : players[playerIdx+1].id;
    document.querySelector(`.board-score[data-round="${nextRoundIdx}"][data-player="${nextPlayerId}"]`)?.focus();
  }
}

function onBoardBlur(e){
  try{
    const pid = e.target.dataset.player;
    const ridx = Number(e.target.dataset.round);
    const raw = (e.target.value||'').trim();
    if(raw!=='' && !/^\d+$/.test(raw)){
      alert('Veuillez saisir un nombre entier.');
      e.target.value = '';
      e.target.focus();
      return;
    }
    const val = raw===''?0:Number(raw);
    if(Number.isNaN(val)){
      alert('Score invalide');
      e.target.focus();
      return;
    }
    if(!state.board.rounds[ridx].scores) state.board.rounds[ridx].scores = {};
    state.board.rounds[ridx].scores[pid]=val;
    persistBoard();
    updateBoardTotals();
  }catch(err){ console.error('onBoardBlur error', err) } }

function updateBoardTotals(){
  try{
    if(!state.board || !state.board.players || !state.board.rounds) return;
    const players = state.board.players;
    // Met à jour uniquement le contenu des cellules .player-total du tfoot existant
    const tfoot = document.getElementById('boardTfoot');
    if(tfoot) {
      const totalCells = tfoot.querySelectorAll('.player-total');
      // Si le nombre de cellules ne correspond pas au nombre de joueurs, on force un renderBoard
      if (totalCells.length !== players.length) {
        if (typeof renderBoard === 'function') renderBoard();
        return;
      }
      players.forEach((p, pi) => {
        const tot = state.board.rounds.reduce((s, r) => s + Number((r.scores && r.scores[p.id])||0), 0);
        if(totalCells[pi]) totalCells[pi].textContent = tot;
      });
    }
  }catch(e){ console.error('updateBoardTotals error', e) }
}

function computeRowTotals(rnd){ if(!rnd||!rnd.scores) return 0; return Object.values(rnd.scores).reduce((s,v)=>s+Number(v||0),0) }
function nextRound(){
  if(!state.board.players.length) return;
  const ridx = state.board.rounds.length;
  state.board.rounds.push({id:ridx+1,scores:{}});
  persistBoard();
  const tbody = document.querySelector('#activeGameTableBoard tbody');
  if(!tbody) { renderBoard(); return; }
  // Ajouter la manche sans remplacer les champs déjà présents ni leur focus.
  const addRow = tbody.querySelector('.add-round-row');
  const row = tbody.insertRow(addRow ? addRow.sectionRowIndex : -1);
  row.dataset.round = ridx;
  row.insertCell().textContent = `M${ridx+1}`;
  state.board.players.forEach(player=>{
    const input = document.createElement('input');
    input.type = 'number';
    input.className = 'board-score';
    input.setAttribute('aria-label', `${player.name}, manche ${ridx+1}`);
    input.dataset.player = player.id;
    input.dataset.round = ridx;
    input.setAttribute('inputmode', 'numeric');
    input.setAttribute('pattern', '[0-9]*');
    input.addEventListener('keydown', onBoardEnter);
    input.addEventListener('blur', onBoardBlur);
    row.insertCell().appendChild(input);
  });
  updateBoardTotals();
  row.querySelector('input')?.focus();
}

function endGame(){ showModal() }
function doEndGameSave(){ state.board = { rounds: [], players: [] }; persistBoard(); renderBoard(); showTab('lists') } // historique supprimé

function resetBoard(){
  // Conserve les joueurs, mais remet une seule manche vide pour la saisie
  const players = (state.board && state.board.players) ? state.board.players.slice() : [];
  state.board = {
    rounds: [{id: 1, scores: {}}],
    players: players
  };
  persistBoard();
  renderBoard();
  // On ne change plus d'onglet, on reste sur Scrabble
}

// persistence via localStorage only
function persistLists(){ try{ localStorage.setItem(LISTS_KEY, JSON.stringify({available:state.available,game:state.game})) }catch(e){} }
function loadLists(){ try{ const raw = localStorage.getItem(LISTS_KEY); if(raw){ const parsed = JSON.parse(raw); state.available = Array.isArray(parsed.available)?parsed.available:[]; state.game = Array.isArray(parsed.game)?parsed.game:[] } else { // seed from embedded
    const seed = document.getElementById('seed-players'); try{ const j = JSON.parse(seed.textContent); if(j && Array.isArray(j.players)){ state.available = j.players.map(n=>({id:uid(),name:n})) } }catch(e){} }
 }catch(e){ state.available=[]; state.game=[] } }

async function persistBoard(){ try{ localStorage.setItem(BOARD_KEY, JSON.stringify(state.board)) }catch(e){} }
function loadBoard(){ try{ const raw = localStorage.getItem(BOARD_KEY); if(raw){ state.board = JSON.parse(raw); return } // try seed
    const seed = document.getElementById('seed-board'); try{ const j = JSON.parse(seed.textContent); if(j && Array.isArray(j.rounds) && Array.isArray(j.players) && j.players.length>0){ state.board = j; localStorage.setItem(BOARD_KEY, JSON.stringify(j)); return } }catch(e){} state.board = { rounds: [], players: [] }
 }catch(e){ state.board = { rounds: [], players: [] } }
}

// fonctions persistHistory et loadHistory supprimées

function showModal(){ const m=$('endGameModal'); if(m){ m.classList.remove('hidden') } }
function hideModal(){ const m=$('endGameModal'); if(m){ m.classList.add('hidden') } }

function escapeHtml(s){ return String(s).replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]||c)) }
// Liste complète des figures Yams classiques
const yamsFigures = [
  { key: 'as', label: 'As', points: 0 },
  { key: 'deux', label: 'Deux', points: 0 },
  { key: 'trois', label: 'Trois', points: 0 },
  { key: 'quatre', label: 'Quatre', points: 0 },
  { key: 'cinq', label: 'Cinq', points: 0 },
  { key: 'six', label: 'Six', points: 0 },
  { key: 'brelan', label: 'Brelan', points: 20 },
  { key: 'carre', label: 'Carré', points: 30 },
  { key: 'full', label: 'Full', points: 25 },
  { key: 'petite_suite', label: 'Petite suite', points: 30 },
  { key: 'grande_suite', label: 'Grande suite', points: 40 },
  { key: 'yams', label: 'Yams', points: 50 },
  { key: 'chance', label: 'Chance', points: 0 }
];

function renderYams() {
  const tbody = document.getElementById('yamsTbody');
  const table = document.getElementById('yamsTable');
  if (!tbody || !table) return;
  const players = state.game.length ? state.game : state.board.players;
  
  if (!window.yamsState) window.yamsState = {};
  // Fonction pour nettoyer les clés
  function safeKey(key) {
    return String(key).replace(/[^a-zA-Z0-9_]/g, '_');
  }
  // En-tête horizontal : joueurs
  let thead = '<tr><th>Figure</th>';
  players.forEach(p => {
    thead += '<th>' + escapeHtml(p.name) + '</th>';
  });
  thead += '</tr>';
  /* removed automatic <colgroup> generation to avoid forcing column widths */
  var theadElem = table.querySelector('thead');
  if(!theadElem){
    theadElem = document.createElement('thead');
    const ref = table.querySelector('tbody') || table.firstChild;
    table.insertBefore(theadElem, ref);
  }
  theadElem.innerHTML = thead;
  // helper: show a small field-level error popup near an element
  function showFieldError(el, msg){
    try{
      var pop = document.createElement('div'); pop.className = 'field-error-popup'; pop.textContent = String(msg);
      document.body.appendChild(pop);
      var r = el.getBoundingClientRect();
      // position above if possible, otherwise below
      var top = window.scrollY + r.top - pop.offsetHeight - 6;
      if(top < window.scrollY + 6) top = window.scrollY + r.bottom + 6;
      var left = window.scrollX + Math.max(6, r.left);
      pop.style.position = 'absolute'; pop.style.left = left + 'px'; pop.style.top = top + 'px';
      // Ensure popup does not take focus, then refocus the input
      try{ pop.setAttribute('aria-hidden','true'); pop.tabIndex = -1; }catch(e){}
      try{ if(el && el.focus){ el.focus(); if(el.setSelectionRange) el.setSelectionRange((el.value||'').length,(el.value||'').length); } }catch(e){}
      // try again on next frames to make focus stick
      requestAnimationFrame(function(){
        try{ if(el && el.focus){ el.focus(); if(el.setSelectionRange) el.setSelectionRange((el.value||'').length,(el.value||'').length); } }catch(e){}
        requestAnimationFrame(function(){
          try{ if(el && el.focus){ el.focus(); } }catch(e){}
        });
      });
      clearTimeout(pop.__hide);
      pop.__hide = setTimeout(function(){ try{ pop.remove() }catch(e){} }, 2200);
    }catch(e){}
  }
  // Column widths are now handled in CSS (styles.css)
  // Corps : figures en lignes
  let rows = '';
    yamsFigures.forEach(function(fig) {
    // Vérifie si la figure est barrée pour au moins un joueur
    let isBarredRow = false;
    players.forEach(function(p) {
      if (!window.yamsState[p.id]) window.yamsState[p.id] = {};
      var barreKey = 'barre_' + safeKey(fig.key);
      if (window.yamsState[p.id][barreKey]) isBarredRow = true;
    });
    // Applique une classe CSS si la ligne est barrée
    rows += '<tr class="yams-row' + (isBarredRow ? ' yams-barred-row' : '') + '">';
    // Première colonne : nom + points
    rows += '<td class="yams-label">';
    rows += escapeHtml(fig.label);
    if (fig.points && typeof fig.points === 'number' && fig.points > 0) {
      rows += ' <span class="small">(' + fig.points.toString() + ')</span>';
    }
    rows += '</td>';
    // Colonnes joueurs
    players.forEach(function(p) {
      if (!window.yamsState[p.id]) window.yamsState[p.id] = {};
      var barreKey = 'barre_' + safeKey(fig.key);
      var barred = window.yamsState[p.id][barreKey];
      // Si barré, rien
      if (barred) {
          rows += '<td class="yams-barred-cell">Barré <button class="yams-barre-btn" data-player="' + p.id + '" data-fig="' + barreKey + '" title="Débarrasser">✖</button></td>';
        return;
      }
      // Figures à points fixes
      if(['full','petite_suite','grande_suite','yams','brelan','carre'].indexOf(fig.key) !== -1) {
        var checked = window.yamsState[p.id][safeKey(fig.key)] ? 'checked' : '';
          rows += '<td class="yams-cell-center">';
        rows += '<input type="checkbox" class="yams-check" data-player="' + p.id + '" data-fig="' + safeKey(fig.key) + '" ' + checked + '> ';
        rows += '<label class="small">' + fig.points.toString() + '</label> ';
        var existingVal = (window.yamsState[p.id] && typeof window.yamsState[p.id][safeKey(fig.key)] !== 'undefined') ? window.yamsState[p.id][safeKey(fig.key)] : null;
        var disabledClass = (typeof existingVal !== 'undefined' && existingVal !== false && existingVal !== null && existingVal !== '') ? ' disabled-look' : '';
          rows += '<button class="yams-barre-btn' + disabledClass + '" aria-disabled="' + (disabledClass ? 'true' : 'false') + '" data-player="' + p.id + '" data-fig="' + barreKey + '" title="Barrer">✖</button>';
        rows += '</td>';
      } else {
        var val = (window.yamsState[p.id] && typeof window.yamsState[p.id][safeKey(fig.key)] !== 'undefined') ? window.yamsState[p.id][safeKey(fig.key)] : '';
          rows += '<td class="yams-cell-center">';
          rows += '<input type="number" step="1" inputmode="numeric" pattern="[0-9]*" class="yams-input" data-player="' + p.id + '" data-fig="' + safeKey(fig.key) + '" value="' + val + '"> ';
        var existingValNum = (window.yamsState[p.id] && typeof window.yamsState[p.id][safeKey(fig.key)] !== 'undefined') ? window.yamsState[p.id][safeKey(fig.key)] : '';
        var disabledClassNum = (typeof existingValNum !== 'undefined' && existingValNum !== false && existingValNum !== '') ? ' disabled-look' : '';
          rows += '<button class="yams-barre-btn' + disabledClassNum + '" aria-disabled="' + (disabledClassNum ? 'true' : 'false') + '" data-player="' + p.id + '" data-fig="' + barreKey + '" title="Barrer">✖</button>';
        rows += '</td>';
      }
    });
    rows += '</tr>';
  });
  // Ligne de bonus
  rows += '<tr class="yams-bonus-row"><td class="yams-bold">Bonus (+35 si ≥63)</td>';
  players.forEach(function(p) {
    var upperSum = 0;
    ['as','deux','trois','quatre','cinq','six'].forEach(function(key) {
      var barreKey = 'barre_' + safeKey(key);
      if(window.yamsState[p.id] && window.yamsState[p.id][barreKey]) return;
      var v = (window.yamsState[p.id] && typeof window.yamsState[p.id][key] !== 'undefined') ? Number(window.yamsState[p.id][key]) : 0;
      upperSum += v;
    });
    var bonus = upperSum >= 63 ? 35 : 0;
    rows += '<td class="yams-cell-center yams-bold yams-bonus-cell">' + bonus + '</td>';
  });
  rows += '</tr>';
  // Ligne de total en bas
  rows += '<tr class="yams-total-row"><td class="yams-bold">Total</td>';
  players.forEach(function(p) {
    var total = 0;
    yamsFigures.forEach(function(fig) {
      var barreKey = 'barre_' + safeKey(fig.key);
      if(window.yamsState[p.id] && window.yamsState[p.id][barreKey]) return;
      // Points fixes
      if(['full','petite_suite','grande_suite','yams','brelan','carre'].indexOf(fig.key) !== -1) {
        if(window.yamsState[p.id][safeKey(fig.key)]) total += fig.points;
      } else {
        total += (window.yamsState[p.id] && typeof window.yamsState[p.id][fig.key] !== 'undefined') ? Number(window.yamsState[p.id][fig.key]) : 0;
      }
    });
    var upperSum = 0;
    ['as','deux','trois','quatre','cinq','six'].forEach(function(key) {
      var barreKey = 'barre_' + safeKey(key);
      if(window.yamsState[p.id] && window.yamsState[p.id][barreKey]) return;
      upperSum += (window.yamsState[p.id] && typeof window.yamsState[p.id][key] !== 'undefined') ? Number(window.yamsState[p.id][key]) : 0;
    });
    if (upperSum >= 63) total += 35;
    rows += '<td class="yams-cell-center yams-bold yams-total-cell">' + total + '</td>';
  });
  rows += '</tr>';
  tbody.innerHTML = rows;
  // Gestion des inputs numériques
    tbody.querySelectorAll('input.yams-input').forEach(function(inp) {
      inp.addEventListener('change', function() {
        var pid = this.getAttribute('data-player');
        var fig = safeKey(this.getAttribute('data-fig'));
        if (!window.yamsState[pid]) window.yamsState[pid] = {};
        var prev = (window.yamsState[pid] && typeof window.yamsState[pid][fig] !== 'undefined') ? window.yamsState[pid][fig] : '';
        var raw = (this.value||'').trim();
        var v = parseInt(raw, 10);
        if (isNaN(v) || v < 0) {
          showFieldError(this, 'Saisissez un nombre valide');
          this.value = prev || '';
          return;
        }
        // validation for figures 1-6: max = value*5, must be multiple of value
        var numMap = { as:1, deux:2, trois:3, quatre:4, cinq:5, six:6 };
        if(numMap.hasOwnProperty(fig)){
          var n = numMap[fig];
          var max = n * 5;
          if(v > max){ showFieldError(this, 'Maximum pour ' + n + ' : ' + max); this.value = prev || ''; return; }
          if(v % n !== 0){ showFieldError(this, 'Doit être un multiple de ' + n); this.value = prev || ''; return; }
        }
        // chance max 36
        if(fig === 'chance'){
          if(v > 36){ showFieldError(this, 'Maximum pour Chance : 36'); this.value = prev || ''; return; }
        }
        // Determine focused target: prefer detected next focus (pointerdown), fallback to activeElement
        var focused = null;
        try{
          if(window.__yamsNextFocus){ focused = window.__yamsNextFocus; }
          else { var ae = document.activeElement; if(ae && ae.matches && ae.matches('input.yams-input')){ focused = { player: ae.getAttribute('data-player'), fig: ae.getAttribute('data-fig') }; } }
        }catch(e){ focused = null }
        window.yamsState[pid][fig] = v;
        scheduleRenderYams(focused);
        window.__yamsNextFocus = null;
      });
    // Prevent mouse wheel from changing value when focused
    inp.addEventListener('wheel', function(e){ e.preventDefault(); });
    // Prevent arrow up/down from changing value (improves UX on small inputs)
    inp.addEventListener('keydown', function(e){ if(e.key === 'ArrowUp' || e.key === 'ArrowDown'){ e.preventDefault(); } });
  });
  // Gestion des cases à cocher
  tbody.querySelectorAll('input.yams-check').forEach(function(cb) {
    cb.addEventListener('change', function() {
      var pid = this.getAttribute('data-player');
      var fig = safeKey(this.getAttribute('data-fig'));
      if (!window.yamsState[pid]) window.yamsState[pid] = {};
      var focused = null;
      try{
        if(window.__yamsNextFocus){ focused = window.__yamsNextFocus; }
        else { var ae = document.activeElement; if(ae && ae.matches && ae.matches('input.yams-input')){ focused = { player: ae.getAttribute('data-player'), fig: ae.getAttribute('data-fig') }; } }
      }catch(e){ focused = null }
      window.yamsState[pid][fig] = this.checked;
      scheduleRenderYams(focused);
      window.__yamsNextFocus = null;
    });
  });
  // Gestion des boutons barré
  tbody.querySelectorAll('button.yams-barre-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var pid = this.getAttribute('data-player');
      var fig = safeKey(this.getAttribute('data-fig'));
      var focused = null;
      try{ var ae = document.activeElement; if(ae && ae.matches && ae.matches('input.yams-input')){ focused = { player: ae.getAttribute('data-player'), fig: ae.getAttribute('data-fig') }; } }catch(e){}
      // fig is like 'barre_<key>' — derive the underlying key
      var underlying = fig.indexOf('barre_') === 0 ? fig.slice(6) : fig;
      if (!window.yamsState[pid]) window.yamsState[pid] = {};
      // If already barred, this click should unbar
      if (window.yamsState[pid][fig]) {
        try{ delete window.yamsState[pid][fig]; }catch(e){}
        scheduleRenderYams(focused);
        return;
      }
      // Otherwise, prevent barring if underlying value exists
      var existing = window.yamsState[pid][underlying];
      if (typeof existing !== 'undefined' && existing !== false && existing !== '') {
        showToast('Impossible de barrer : la figure est déjà renseignée.');
        return;
      }
      // Set barred
      window.yamsState[pid][fig] = true;
      scheduleRenderYams(focused);
    });
  });
}

// Schedule a re-render with small debounce and restore focus to a given input afterwards
function scheduleRenderYams(focused){
  if(window.__yamsRenderTimer) clearTimeout(window.__yamsRenderTimer);
  window.__yamsRenderTimer = setTimeout(function(){
    try{ renderYams(); }catch(e){}
    if(focused){
      try{
            var sel = 'input.yams-input[data-player="'+focused.player+'"][data-fig="'+focused.fig+'"]';
        var el = document.querySelector(sel);
        if(el){
          try{ el.focus(); if(el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length); }catch(e){}
          // ensure focus sticks: try again in next frames
          requestAnimationFrame(function(){
            try{ el.focus(); if(el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length); }catch(e){}
            requestAnimationFrame(function(){ try{ el.focus(); }catch(e){} });
          });
        }
      }catch(e){}
    }
  }, 20);
}



    
  function playBeep(){ try{ const AudioCtx = window.AudioContext || window.webkitAudioContext; const ctx = __audioCtx || (AudioCtx ? new AudioCtx() : null); if(!ctx) return; if(ctx.state === 'suspended' && ctx.resume) ctx.resume(); const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.01); o.connect(g); g.connect(ctx.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6); setTimeout(()=>{ try{ o.stop(); if(!__audioCtx){ ctx.close() } }catch(e){} }, 700) }catch(e){} }
    
  function playShortBeep(){ try{ const ctx = __audioCtx; if(!ctx) return; if(ctx.state === 'suspended' && ctx.resume) ctx.resume(); const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'square'; o.frequency.value = 1200; g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.005); o.connect(g); g.connect(ctx.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12); setTimeout(()=>{ try{ o.stop() }catch(e){} }, 180) }catch(e){} }
    
  function playShortBeep(){ try{ const AudioCtx = window.AudioContext || window.webkitAudioContext; const ctx = __audioCtx || (AudioCtx ? new AudioCtx() : null); if(!ctx) return; if(ctx.state === 'suspended' && ctx.resume) ctx.resume(); const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'square'; o.frequency.value = 1200; g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.005); o.connect(g); g.connect(ctx.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.12); setTimeout(()=>{ try{ o.stop(); if(!__audioCtx){ ctx.close() } }catch(e){} }, 180) }catch(e){} }
    
  function playLongBeep(){ try{ const AudioCtx = window.AudioContext || window.webkitAudioContext; const ctx = __audioCtx || (AudioCtx ? new AudioCtx() : null); if(!ctx) return; if(ctx.state === 'suspended' && ctx.resume) ctx.resume(); const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 392; g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + 0.02); o.connect(g); g.connect(ctx.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 2.0); setTimeout(()=>{ try{ o.stop(); if(!__audioCtx){ ctx.close() } }catch(e){} }, 2100) }catch(e){} }
    
  // Timer control
  var __timerInterval = null;

  function updateTimerDisplay(){
    try{
      const el = $('timerText'); if(!el) return;
      const t = (state && state.timer) ? state.timer : { duration: 0, remaining: 0, running: false };
      const rem = (typeof t.remaining === 'number') ? t.remaining : (t.duration || 0);
      const m = Math.floor(rem/60).toString().padStart(1,'0');
      const s = (rem%60).toString().padStart(2,'0');
      el.textContent = m + ':' + s;
      const hg = document.querySelector('.hourglass'); if(hg){ if(t.running) hg.classList.add('running'); else hg.classList.remove('running') }
      // flash timer in last 5 seconds
      try{
        const td = $('timerDisplay'); if(td){ if(t.running && rem>0 && rem<=5) td.classList.add('urgent'); else td.classList.remove('urgent') }
      }catch(e){}
    }catch(e){}
  }

  function startTimer(seconds){
    try{
      if(!state) state = { timer: { duration: 0, remaining: 0, running: false } }
      if(typeof seconds === 'number' && seconds > 0){ state.timer.duration = seconds; state.timer.remaining = seconds }
      if(!state.timer || typeof state.timer.remaining !== 'number') state.timer.remaining = Number(state.timer.duration) || 0;
      state.timer.running = true;
      // Ensure AudioContext exists (user gesture: clicking Start)
      try{ const AudioCtx = window.AudioContext || window.webkitAudioContext; if(AudioCtx && !window.__audioCtx){ try{ window.__audioCtx = new AudioCtx(); }catch(e){} } }catch(e){}
      try{ if(window.__audioCtx && window.__audioCtx.state === 'suspended' && window.__audioCtx.resume){ window.__audioCtx.resume().catch(()=>{}) } }catch(e){}
      updateTimerDisplay();
      if(__timerInterval) clearInterval(__timerInterval);
      __timerInterval = setInterval(function(){
        try{
          if(!state.timer || !state.timer.running) return;
          state.timer.remaining = Math.max(0, (state.timer.remaining || 0) - 1);
          // play short beep for the last 5 seconds
          try{ if(state.timer.remaining > 0 && state.timer.remaining <= 5){ try{ playShortBeep() }catch(e){} } }catch(e){}
          updateTimerDisplay();
          if(state.timer.remaining <= 0){
            // time's up
            stopTimer();
            try{
              // play the final beep 5 times quickly
              for(var i=0;i<5;i++){ (function(i){ setTimeout(function(){ try{ playLongBeep() }catch(e){} }, i*150) })(i) }
            }catch(e){}
            try{ showToast('Temps écoulé') }catch(e){}
          }
        }catch(e){}
      }, 1000);
    }catch(e){}
  }

  function stopTimer(){ if(__timerInterval){ clearInterval(__timerInterval); __timerInterval = null } if(state.timer) state.timer.running = false; updateTimerDisplay() }

  // Toast helper (non-intrusive notifications)
  function showToast(msg, duration){
    // Toast UI removed: keep a console fallback for debug
    try{ if(!msg || String(msg).trim() === '') return; }catch(e){}
  }


 async function checkWord(word){
  const trimmed = (word||'').trim(); if(!trimmed) return { valid: null, source: null }
  // Si l'ODS est disponible, il est maître : présent => valide, absent => invalide
  try{
    if(odsSet){
      const norm = normalizeWord(trimmed);
      if(odsSet.has(norm)){
        return { valid: true, source: 'ODS9', defs: [] }
      } else {
        return { valid: false, source: 'ODS9' }
      }
    }
  }catch(e){}
  // Pas d'ODS : impossible de vérifier localement de manière fiable
  return { valid: null, source: null }
}
