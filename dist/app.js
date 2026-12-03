const STORAGE_KEY = 'monoword.words.v1';
const sampleWords = [
  { id: 'sample-1', day: 1, word: 'serendipity', meaning: '뜻밖의 행운', memo: '', createdAt: 1 },
  { id: 'sample-2', day: 1, word: 'resilient', meaning: '회복력이 있는', memo: '', createdAt: 2 },
  { id: 'sample-3', day: 1, word: 'wander', meaning: '거닐다, 배회하다', memo: '', createdAt: 3 },
  { id: 'sample-4', day: 2, word: 'mellow', meaning: '부드럽고 온화한', memo: '', createdAt: 4 },
  { id: 'sample-5', day: 2, word: 'curiosity', meaning: '호기심', memo: '', createdAt: 5 }
];

function readWords() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === null) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleWords));
      return structuredClone(sampleWords);
    }
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter(w => w && typeof w.word === 'string' && typeof w.meaning === 'string' && Number.isInteger(w.day)) : [];
  } catch {
    return structuredClone(sampleWords);
  }
}

let words = readWords();
let currentView = ['study', 'all', 'add'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'study';
let studyDay = Math.min(...words.map(w => w.day).filter(d => d > 0), 1);
if (!Number.isFinite(studyDay)) studyDay = 1;
let addDay = studyDay;
let studyIndex = 0;
let revealed = false;
let allDay = 'all';
let editId = null;

const $ = id => document.getElementById(id);
const dayLabel = day => `DAY ${String(day).padStart(2, '0')}`;
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(words)); return true; } catch { return false; } };
const days = () => [...new Set(words.map(w => w.day).filter(d => d > 0))].sort((a, b) => a - b);
const dayWords = () => words.filter(w => w.day === studyDay).sort((a, b) => a.createdAt - b.createdAt);
const currentWord = () => dayWords()[studyIndex];
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
const englishWord = /^[A-Za-z]+(?:[ '\u2019-][A-Za-z]+)*$/;
const koreanMeaning = value => /\p{Script=Hangul}/u.test(value) && /^[\p{Script=Hangul}\p{Number}\p{Punctuation}\s]+$/u.test(value);

function entryProblem(term, meaning) {
  if (!term) return { field: 'word', message: '영어 단어를 입력해주세요.' };
  if (!englishWord.test(term)) return { field: 'word', message: '영어 단어에는 영문, 띄어쓰기, 하이픈, 아포스트로피만 사용할 수 있어요.' };
  if (!meaning) return { field: 'meaning', message: '한글 뜻을 입력해주세요.' };
  if (!koreanMeaning(meaning)) return { field: 'meaning', message: '뜻은 한글로 적어주세요. 숫자와 문장 부호는 함께 사용할 수 있어요.' };
  return null;
}

function setView(view) {
  currentView = view;
  document.querySelectorAll('.view').forEach(section => {
    const active = section.id === `${view}View`;
    section.classList.toggle('active', active);
    section.hidden = !active;
  });
  document.querySelectorAll('.nav-item').forEach(button => {
    const active = button.dataset.view === view;
    button.classList.toggle('active', active);
    button.setAttribute('aria-current', active ? 'page' : 'false');
  });
  history.replaceState(null, '', `#${view}`);
  render();
  if (view === 'add') setTimeout(() => $('wordInput').focus(), 0);
}

function renderDays() {
  const existing = days();
  if (existing.length && !existing.includes(studyDay)) { studyDay = existing[0]; studyIndex = 0; revealed = false; }
  $('dayTotal').textContent = `${existing.length} DAYS`;
  $('studyDays').innerHTML = existing.map(day => `<button class="day-button ${day === studyDay ? 'active' : ''}" data-day="${day}" type="button" aria-pressed="${day === studyDay}"><span class="day-name">${dayLabel(day)}</span><span class="day-count">${words.filter(w => w.day === day).length} words</span></button>`).join('');
  const addChoices = [...new Set([...existing, addDay])].sort((a, b) => a - b);
  $('addDays').innerHTML = addChoices.map(day => `<button class="add-day-button ${day === addDay ? 'active' : ''}" data-day="${day}" type="button" aria-pressed="${day === addDay}">${dayLabel(day)}</button>`).join('');
  $('selectedDayText').textContent = `현재 ${dayLabel(addDay)} 선택됨`;
  const filter = $('allDayFilter');
  if (allDay !== 'all' && !existing.includes(Number(allDay))) allDay = 'all';
  filter.innerHTML = `<option value="all">전체 DAY</option>${existing.map(day => `<option value="${day}">${dayLabel(day)}</option>`).join('')}`;
  filter.value = allDay;
}

function renderStudy() {
  const list = dayWords();
  if (studyIndex >= list.length) studyIndex = 0;
  const word = list[studyIndex];
  const card = $('flashcard');
  card.classList.toggle('revealed', Boolean(word && revealed));
  card.classList.toggle('empty-card', !word);
  $('studyDayLabel').textContent = word ? dayLabel(studyDay) : 'WELCOME';
  $('studyProgress').textContent = word ? `${String(studyIndex + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}` : '00 / 00';
  $('cardKicker').textContent = word ? `WORD ${String(studyIndex + 1).padStart(2, '0')}` : 'START HERE';
  $('cardWord').textContent = word ? word.word : '첫 단어를 등록해보세요';
  $('cardMeaning').textContent = word ? word.meaning : '';
  $('cardMeaning').title = word ? word.meaning : '';
  $('cardHint').textContent = word ? (revealed ? '카드를 누르면 다시 단어만 보입니다' : '카드를 누르면 뜻이 보입니다') : '단어 등록 탭에서 DAY와 단어, 뜻을 입력하세요.';
  card.setAttribute('aria-label', word ? (revealed ? '뜻 감추기' : '뜻 확인') : '단어 등록으로 이동');
  $('revealWord').textContent = revealed ? '뜻 감추기' : '뜻 확인';
  $('revealWord').disabled = !word;
  $('prevWord').disabled = list.length < 2;
  $('nextWord').disabled = list.length < 2;
  $('studyMemo').disabled = !word;
  $('studyMemo').value = word ? word.memo || '' : '';
  $('memoStatus').textContent = word ? '자동 저장' : '';
  fitCardMeaning();
}

function fitCardMeaning() {
  const meaning = $('cardMeaning');
  meaning.style.fontSize = '';
  meaning.classList.remove('scrollable');
  if (!revealed || !currentWord()) return;
  let size = window.innerWidth <= 720 ? 24 : 28;
  meaning.style.fontSize = `${size}px`;
  while (meaning.scrollWidth > meaning.clientWidth && size > 14) {
    size -= 1;
    meaning.style.fontSize = `${size}px`;
  }
  if (meaning.scrollWidth > meaning.clientWidth) {
    meaning.classList.add('scrollable');
    $('cardHint').textContent = '긴 뜻은 좌우로 밀어서 보세요';
  } else {
    $('cardHint').textContent = '카드를 누르면 다시 단어만 보입니다';
  }
}

function renderAll() {
  const query = $('searchInput').value.trim().toLocaleLowerCase();
  const filtered = words.filter(word => (allDay === 'all' || word.day === Number(allDay)) && (!query || `${word.word} ${word.meaning} ${word.memo || ''}`.toLocaleLowerCase().includes(query)))
    .sort((a, b) => a.day - b.day || a.createdAt - b.createdAt);
  $('listCount').textContent = `${filtered.length} WORDS`;
  $('wordList').innerHTML = filtered.length ? filtered.map(word => `<div class="word-row"><span class="word-day">${dayLabel(word.day)}</span><span class="word-term">${escapeHtml(word.word)}</span><span class="word-meaning">${escapeHtml(word.meaning)}</span><span class="row-actions"><button class="icon-button" data-edit="${escapeHtml(word.id)}" type="button" aria-label="${escapeHtml(word.word)} 수정">수정</button><button class="icon-button" data-delete="${escapeHtml(word.id)}" type="button" aria-label="${escapeHtml(word.word)} 삭제">삭제</button></span></div>`).join('') : `<div class="list-empty"><strong>${words.length ? '찾는 단어가 없습니다.' : '아직 등록된 단어가 없습니다.'}</strong><span>${words.length ? '검색어나 DAY를 바꿔보세요.' : '단어 등록 탭에서 첫 단어를 추가해보세요.'}</span></div>`;
}

function render() {
  $('headerCount').textContent = `MY WORDS ${String(words.length).padStart(2, '0')}`;
  renderDays(); renderStudy(); renderAll();
}

document.querySelectorAll('.nav-item').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
document.querySelector('.brand').addEventListener('click', event => { event.preventDefault(); setView('study'); });
$('sidebarAdd').addEventListener('click', () => setView('add'));
$('studyDays').addEventListener('click', event => {
  const button = event.target.closest('[data-day]');
  if (!button) return;
  studyDay = Number(button.dataset.day); studyIndex = 0; revealed = false; render();
});
$('addDays').addEventListener('click', event => {
  const button = event.target.closest('[data-day]');
  if (!button) return;
  addDay = Number(button.dataset.day); renderDays();
});
$('newDayBtn').addEventListener('click', () => {
  addDay = Math.max(0, ...days(), addDay) + 1;
  renderDays(); $('wordInput').focus();
});

function toggleReveal() {
  if (!currentWord()) { setView('add'); return; }
  revealed = !revealed; renderStudy();
}
$('flashcard').addEventListener('click', toggleReveal);
$('revealWord').addEventListener('click', toggleReveal);
function moveWord(step) {
  const count = dayWords().length;
  if (count < 2) return;
  studyIndex = (studyIndex + step + count) % count;
  revealed = false; renderStudy();
}
$('prevWord').addEventListener('click', () => moveWord(-1));
$('nextWord').addEventListener('click', () => moveWord(1));
$('studyMemo').addEventListener('input', event => {
  const word = currentWord(); if (!word) return;
  word.memo = event.target.value;
  $('memoStatus').textContent = save() ? '저장됨' : '저장할 수 없음';
});

$('wordInput').addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); $('meaningInput').focus(); }
});
['wordInput', 'meaningInput'].forEach(id => $(id).addEventListener('input', () => {
  $(id).removeAttribute('aria-invalid');
  $('formMessage').textContent = '';
}));
$('memoInput').addEventListener('keydown', event => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault(); $('addForm').requestSubmit();
  }
});
$('addForm').addEventListener('submit', event => {
  event.preventDefault();
  const word = $('wordInput').value.trim();
  const meaning = $('meaningInput').value.trim();
  const problem = entryProblem(word, meaning);
  if (problem) {
    const field = $(problem.field === 'word' ? 'wordInput' : 'meaningInput');
    field.setAttribute('aria-invalid', 'true');
    $('formMessage').textContent = problem.message;
    field.focus();
    return;
  }
  words.push({ id: newId(), day: addDay, word, meaning, memo: $('memoInput').value.trim(), createdAt: Date.now() + Math.random() });
  const saved = save();
  $('formMessage').textContent = saved ? `“${word}”가 ${dayLabel(addDay)}에 저장됐습니다.` : '브라우저 저장 공간에 저장할 수 없습니다.';
  $('wordInput').value = ''; $('meaningInput').value = ''; $('memoInput').value = ''; $('wordInput').focus();
  render();
});

$('searchInput').addEventListener('input', renderAll);
$('allDayFilter').addEventListener('change', event => { allDay = event.target.value; renderAll(); });
$('wordList').addEventListener('click', event => {
  const edit = event.target.closest('[data-edit]');
  const del = event.target.closest('[data-delete]');
  if (edit) {
    const word = words.find(w => w.id === edit.dataset.edit); if (!word) return;
    editId = word.id;
    $('editDay').value = word.day; $('editWord').value = word.word; $('editMeaning').value = word.meaning; $('editMemo').value = word.memo || '';
    $('editMessage').textContent = '';
    $('editDialog').showModal(); $('editWord').focus();
  }
  if (del) {
    const word = words.find(w => w.id === del.dataset.delete); if (!word) return;
    if (!confirm(`“${word.word}” 단어를 삭제할까요?`)) return;
    words = words.filter(w => w.id !== word.id); save();
    studyIndex = 0; revealed = false; render();
  }
});
function closeEdit() { $('editDialog').close(); editId = null; }
$('closeDialog').addEventListener('click', closeEdit);
$('cancelEdit').addEventListener('click', closeEdit);
$('editDialog').addEventListener('close', () => { editId = null; });
$('editForm').addEventListener('submit', event => {
  event.preventDefault();
  const word = words.find(w => w.id === editId); if (!word) return;
  const day = Number($('editDay').value);
  const term = $('editWord').value.trim(); const meaning = $('editMeaning').value.trim();
  if (!Number.isInteger(day) || day < 1 || day > 999) { $('editMessage').textContent = 'DAY는 1부터 999까지 입력해주세요.'; $('editDay').focus(); return; }
  const problem = entryProblem(term, meaning);
  if (problem) { $('editMessage').textContent = problem.message; $(problem.field === 'word' ? 'editWord' : 'editMeaning').focus(); return; }
  word.day = day; word.word = term; word.meaning = meaning; word.memo = $('editMemo').value;
  save(); closeEdit(); render();
});
window.addEventListener('hashchange', () => {
  const view = location.hash.slice(1);
  if (['study', 'all', 'add'].includes(view)) setView(view);
});
window.addEventListener('resize', fitCardMeaning);
setView(currentView);
