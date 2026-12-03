<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { loadWords, parseWords, persistWords, type Word } from './storage';

  type View = 'study' | 'all' | 'add';
  const dayLabel = (day: number) => `DAY ${String(day).padStart(2, '0')}`;
  const englishWord = /^[A-Za-z]+(?:[ '\u2019-][A-Za-z]+)*$/;
  const koreanMeaning = (value: string) => /\p{Script=Hangul}/u.test(value) && /^[\p{Script=Hangul}\p{Number}\p{Punctuation}\s]+$/u.test(value);
  const initialHash = location.hash.slice(1);
  let view: View = initialHash === 'all' || initialHash === 'add' ? initialHash : 'study';
  let words: Word[] = [];
  let storageError = '';
  let studyDay = 1;
  let addDay = 1;
  let studyIndex = 0;
  let revealed = false;
  let allDay = 'all';
  let search = '';
  let term = '';
  let meaning = '';
  let memo = '';
  let formMessage = '';
  let memoStatus = '자동 저장';
  let importMessage = '';
  let importInput: HTMLInputElement;
  let wordInput: HTMLInputElement;
  let editDialog: HTMLDialogElement;
  let editId = '';
  let editDay = 1;
  let editTerm = '';
  let editMeaning = '';
  let editMemo = '';
  let editMessage = '';

  $: days = [...new Set(words.map((word) => word.day))].sort((a, b) => a - b);
  $: dayWords = words.filter((word) => word.day === studyDay).sort((a, b) => a.createdAt - b.createdAt);
  $: currentWord = dayWords[studyIndex];
  $: filteredWords = words.filter((word) =>
    (allDay === 'all' || word.day === Number(allDay)) &&
    `${word.word} ${word.meaning} ${word.memo}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
  ).sort((a, b) => a.day - b.day || a.createdAt - b.createdAt);
  $: if (days.length && !days.includes(studyDay)) { studyDay = days[0]; studyIndex = 0; revealed = false; }
  $: if (studyIndex >= dayWords.length) studyIndex = 0;

  onMount(() => {
    const loaded = loadWords();
    words = loaded.words;
    storageError = loaded.error ?? '';
    studyDay = loaded.words.length ? Math.min(...loaded.words.map((word) => word.day)) : 1;
    addDay = studyDay;
    const onHashChange = () => {
      const hash = location.hash.slice(1);
      if (hash === 'study' || hash === 'all' || hash === 'add') view = hash;
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  });

  function commit(next: Word[]): boolean {
    try {
      persistWords(next);
      words = next;
      storageError = '';
      return true;
    } catch {
      storageError = '저장에 실패했습니다. 브라우저 저장 공간을 확인하고 다시 시도해주세요.';
      return false;
    }
  }

  async function setView(next: View) {
    view = next;
    history.replaceState(null, '', `#${next}`);
    if (next === 'add') { await tick(); wordInput?.focus(); }
  }

  function problem(word: string, translation: string): { field: 'word' | 'meaning'; message: string } | null {
    if (!word) return { field: 'word', message: '영어 단어를 입력해주세요.' };
    if (!englishWord.test(word)) return { field: 'word', message: '영어 단어에는 영문, 띄어쓰기, 하이픈, 아포스트로피만 사용할 수 있어요.' };
    if (!translation) return { field: 'meaning', message: '한글 뜻을 입력해주세요.' };
    if (!koreanMeaning(translation)) return { field: 'meaning', message: '뜻은 한글로 적어주세요. 숫자와 문장 부호는 함께 사용할 수 있어요.' };
    return null;
  }

  function addWord(event: SubmitEvent) {
    event.preventDefault();
    const word = term.trim();
    const translation = meaning.trim();
    const issue = problem(word, translation);
    if (issue) { formMessage = issue.message; document.getElementById(issue.field === 'word' ? 'wordInput' : 'meaningInput')?.focus(); return; }
    const next = [...words, { id: crypto.randomUUID(), day: addDay, word, meaning: translation, memo: memo.trim(), createdAt: Date.now() + Math.random() }];
    if (!commit(next)) { formMessage = storageError; return; }
    formMessage = `“${word}”가 ${dayLabel(addDay)}에 저장됐습니다.`;
    term = ''; meaning = ''; memo = '';
    wordInput.focus();
  }

  function updateMemo(event: Event) {
    if (!currentWord) return;
    const value = (event.currentTarget as HTMLTextAreaElement).value;
    const next = words.map((word) => word.id === currentWord.id ? { ...word, memo: value } : word);
    memoStatus = commit(next) ? '저장됨' : '저장 실패';
  }

  function moveWord(step: number) {
    if (dayWords.length < 2) return;
    studyIndex = (studyIndex + step + dayWords.length) % dayWords.length;
    revealed = false;
  }

  function openEdit(word: Word) {
    editId = word.id;
    editDay = word.day;
    editTerm = word.word;
    editMeaning = word.meaning;
    editMemo = word.memo;
    editMessage = '';
    editDialog.showModal();
  }

  function saveEdit(event: SubmitEvent) {
    event.preventDefault();
    if (!Number.isInteger(editDay) || editDay < 1 || editDay > 999) { editMessage = 'DAY는 1부터 999까지 입력해주세요.'; return; }
    const issue = problem(editTerm.trim(), editMeaning.trim());
    if (issue) { editMessage = issue.message; return; }
    const next = words.map((word) => word.id === editId ? { ...word, day: editDay, word: editTerm.trim(), meaning: editMeaning.trim(), memo: editMemo } : word);
    if (!commit(next)) { editMessage = storageError; return; }
    editDialog.close();
  }

  function deleteWord(word: Word) {
    if (!confirm(`“${word.word}” 단어를 삭제할까요?`)) return;
    if (commit(words.filter((item) => item.id !== word.id))) { studyIndex = 0; revealed = false; }
  }

  function exportWords() {
    const blob = new Blob([JSON.stringify({ format: 'monoword', version: 1, words }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `monoword-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importWords(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const incoming = parseWords(JSON.parse(await file.text()));
      if (!confirm(`현재 단어장 ${words.length}개를 파일의 ${incoming.length}개 단어로 바꿀까요? 먼저 내보내기로 백업할 수 있습니다.`)) return;
      if (!commit(incoming)) { importMessage = storageError; return; }
      studyDay = incoming.length ? Math.min(...incoming.map((word) => word.day)) : 1;
      addDay = studyDay; studyIndex = 0; revealed = false;
      importMessage = `${incoming.length}개 단어를 가져왔습니다.`;
    } catch {
      importMessage = '파일을 읽을 수 없습니다. MONOWORD JSON 파일을 선택해주세요.';
    } finally { input.value = ''; }
  }
</script>

<svelte:head><title>MONOWORD — 나만의 단어장</title></svelte:head>
<div class="shell">
  <header class="topbar">
    <a class="brand" href="#study" onclick={(event) => { event.preventDefault(); setView('study'); }} aria-label="MONOWORD 학습 화면"><span class="brand-mark" aria-hidden="true">M<span>·</span></span><span>MONOWORD</span></a>
    <nav class="topnav" aria-label="주 메뉴">
      <button class:active={view === 'study'} class="nav-item" aria-current={view === 'study' ? 'page' : undefined} onclick={() => setView('study')} type="button">학습</button>
      <button class:active={view === 'all'} class="nav-item" aria-current={view === 'all' ? 'page' : undefined} onclick={() => setView('all')} type="button">전체 단어</button>
      <button class:active={view === 'add'} class="nav-item" aria-current={view === 'add' ? 'page' : undefined} onclick={() => setView('add')} type="button">단어 등록</button>
    </nav>
    <div class="header-count" aria-live="polite">MY WORDS {String(words.length).padStart(2, '0')}</div>
  </header>

  {#if storageError}<p class="storage-error" role="alert">{storageError}</p>{/if}
  <main>
    {#if view === 'study'}
      <section class="view study-view active" aria-labelledby="studyTitle">
        <div class="page-heading"><div><p class="eyebrow">YOUR PERSONAL WORD BOOK</p><h1 id="studyTitle">오늘의 단어</h1></div><p class="heading-aside">단어를 보고, 뜻을 떠올리고,<br />기억하고 싶은 것을 적어두세요.</p></div>
        <div class="study-layout">
          <aside class="day-sidebar" aria-label="학습할 DAY">
            <div class="section-head"><span>DAY 선택</span><span>{days.length} DAYS</span></div>
            <div class="day-list">
              {#each days as day}
                <button class:active={day === studyDay} class="day-button" aria-pressed={day === studyDay} onclick={() => { studyDay = day; studyIndex = 0; revealed = false; }} type="button"><span class="day-name">{dayLabel(day)}</span><span class="day-count">{words.filter((item) => item.day === day).length} words</span></button>
              {/each}
            </div>
            <button class="text-link sidebar-add" onclick={() => setView('add')} type="button">+ 새 단어 등록</button>
          </aside>
          <div class="study-main">
            <div class="study-meta"><span>{currentWord ? dayLabel(studyDay) : 'WELCOME'}</span><span>{currentWord ? `${String(studyIndex + 1).padStart(2, '0')} / ${String(dayWords.length).padStart(2, '0')}` : '00 / 00'}</span></div>
            <button class:revealed={!!currentWord && revealed} class:empty-card={!currentWord} class="flashcard" type="button" aria-label={currentWord ? revealed ? '뜻 감추기' : '뜻 확인' : '단어 등록으로 이동'} onclick={() => currentWord ? revealed = !revealed : setView('add')}>
              <span class="card-kicker">{currentWord ? `WORD ${String(studyIndex + 1).padStart(2, '0')}` : 'START HERE'}</span>
              <span class="card-word">{currentWord?.word ?? '첫 단어를 등록해보세요'}</span>
              <span class="card-meaning" title={currentWord?.meaning ?? ''}>{currentWord?.meaning ?? ''}</span>
              <span class="card-hint">{currentWord ? revealed ? '카드를 누르면 다시 단어만 보입니다' : '카드를 누르면 뜻이 보입니다' : '단어 등록 탭에서 DAY와 단어, 뜻을 입력하세요.'}</span>
              <span class="card-corner" aria-hidden="true">M.</span>
            </button>
            <div class="study-actions"><button class="pill pill-outline" type="button" disabled={dayWords.length < 2} onclick={() => moveWord(-1)}>이전 단어</button><div class="study-actions-right"><button class="pill pill-outline" type="button" disabled={!currentWord} onclick={() => revealed = !revealed}>{revealed ? '뜻 감추기' : '뜻 확인'}</button><button class="pill pill-dark" type="button" disabled={dayWords.length < 2} onclick={() => moveWord(1)}>다음 단어</button></div></div>
            <div class="memo-section"><div class="memo-title"><span>나의 메모</span><span aria-live="polite">{currentWord ? memoStatus : ''}</span></div><textarea rows="3" placeholder="이 단어에 대해 기억하고 싶은 내용을 적어보세요." disabled={!currentWord} value={currentWord?.memo ?? ''} oninput={updateMemo}></textarea></div>
          </div>
        </div>
      </section>
    {:else if view === 'all'}
      <section class="view all-view active" aria-labelledby="allTitle">
        <div class="page-heading compact"><div><p class="eyebrow">ALL WORDS</p><h1 id="allTitle">전체 단어</h1></div><p class="heading-aside">등록한 단어를 한눈에 확인하세요.</p></div>
        <div class="list-toolbar"><div class="search-wrap"><span aria-hidden="true">⌕</span><input type="search" placeholder="단어 또는 뜻 검색" aria-label="단어 또는 뜻 검색" bind:value={search} /></div><select aria-label="DAY 필터" bind:value={allDay}><option value="all">전체 DAY</option>{#each days as day}<option value={String(day)}>{dayLabel(day)}</option>{/each}</select></div>
        <div class="list-summary"><span>{filteredWords.length} WORDS</span><span>WORD <span class="meaning-heading">MEANING</span></span></div>
        <div class="word-list">
          {#each filteredWords as word (word.id)}
            <div class="word-row"><span class="word-day">{dayLabel(word.day)}</span><span class="word-term">{word.word}</span><span class="word-meaning">{word.meaning}</span><span class="row-actions"><button class="icon-button" type="button" aria-label={`${word.word} 수정`} onclick={() => openEdit(word)}>수정</button><button class="icon-button" type="button" aria-label={`${word.word} 삭제`} onclick={() => deleteWord(word)}>삭제</button></span></div>
          {:else}
            <div class="list-empty"><strong>{words.length ? '찾는 단어가 없습니다.' : '아직 등록된 단어가 없습니다.'}</strong><span>{words.length ? '검색어나 DAY를 바꿔보세요.' : '단어 등록 탭에서 첫 단어를 추가해보세요.'}</span></div>
          {/each}
        </div>
        <div class="backup-panel"><div><h2>내 단어장 백업</h2><p>단어는 이 브라우저에 저장됩니다. 다른 기기나 공개 사이트로 옮길 때 JSON 파일을 사용하세요.</p></div><div class="backup-actions"><button class="pill pill-outline" type="button" onclick={exportWords}>JSON 내보내기</button><button class="pill pill-outline" type="button" onclick={() => importInput.click()}>JSON 가져오기</button><input class="sr-only" type="file" accept="application/json,.json" bind:this={importInput} onchange={importWords} aria-label="MONOWORD JSON 파일 선택" /></div><p class="form-message" role="status" aria-live="polite">{importMessage}</p></div>
      </section>
    {:else}
      <section class="view add-view active" aria-labelledby="addTitle">
        <div class="page-heading compact"><div><p class="eyebrow">ADD A WORD</p><h1 id="addTitle">단어 등록</h1></div><p class="heading-aside">영어 단어와 한글 뜻을 적고 바로 저장하세요.</p></div>
        <div class="add-layout"><div class="entry-panel">
          <div class="day-picker-heading"><div><span class="step-label">DAY 선택</span><h2>어느 DAY에 넣을까요?</h2></div><button class="text-link" type="button" onclick={() => { addDay = Math.max(0, ...days, addDay) + 1; wordInput.focus(); }}>+ 새 DAY 만들기</button></div>
          <div class="add-days">{#each [...new Set([...days, addDay])].sort((a, b) => a - b) as day}<button class:active={day === addDay} class="add-day-button" aria-pressed={day === addDay} type="button" onclick={() => addDay = day}>{dayLabel(day)}</button>{/each}</div>
          <span class="sr-only" aria-live="polite">현재 {dayLabel(addDay)} 선택됨</span>
          <form autocomplete="off" novalidate onsubmit={addWord}>
            <div class="field-grid"><label for="wordInput"><span class="field-label">영어 단어 <small>ENGLISH ONLY</small></span><input id="wordInput" bind:this={wordInput} bind:value={term} type="text" placeholder="serendipity" maxlength="100" autocapitalize="off" spellcheck="false" lang="en" onkeydown={(event) => { if (event.key === 'Enter') { event.preventDefault(); document.getElementById('meaningInput')?.focus(); } }} /><span class="field-help">영문, 띄어쓰기, 하이픈, 아포스트로피만 입력</span></label><label for="meaningInput"><span class="field-label">한글 뜻 <small>KOREAN ONLY</small></span><input id="meaningInput" bind:value={meaning} type="text" placeholder="뜻밖의 행운" maxlength="200" lang="ko" /><span class="field-help">한글과 숫자, 문장 부호 입력 가능</span></label></div>
            <label class="add-memo-label" for="memoInput"><span class="field-label">메모 <small>선택</small></span><textarea id="memoInput" bind:value={memo} rows="2" placeholder="예문이나 외우는 방법을 적어두세요." onkeydown={(event) => { if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); (event.currentTarget as HTMLTextAreaElement).form?.requestSubmit(); } }}></textarea></label>
            <div class="entry-bottom"><span>단어 → Tab → 뜻 → Enter로 빠르게 저장할 수 있어요.</span><button class="pill pill-dark" type="submit">단어 저장</button></div>
          </form>
          <p class="form-message" role="status" aria-live="polite">{formMessage}</p>
        </div></div>
      </section>
    {/if}
  </main>
  <footer><span>MONOWORD</span><span>작은 단어들이 쌓여, 나만의 언어가 됩니다.</span><span>© 2026</span></footer>
</div>

<dialog bind:this={editDialog} class="edit-dialog"><form novalidate onsubmit={saveEdit}><div class="dialog-head"><div><span class="step-label">EDIT WORD</span><h2>단어 수정</h2></div><button type="button" class="close-button" aria-label="닫기" onclick={() => editDialog.close()}>×</button></div><label>DAY<input type="number" min="1" max="999" bind:value={editDay} required /></label><label>영어 단어<input type="text" maxlength="100" lang="en" bind:value={editTerm} required /></label><label>한글 뜻<input type="text" maxlength="200" lang="ko" bind:value={editMeaning} required /></label><label>메모<textarea rows="3" bind:value={editMemo}></textarea></label><p class="form-message" role="status" aria-live="polite">{editMessage}</p><div class="dialog-actions"><button type="button" class="pill pill-outline" onclick={() => editDialog.close()}>취소</button><button type="submit" class="pill pill-dark">변경 저장</button></div></form></dialog>
