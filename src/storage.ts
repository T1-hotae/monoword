export type Word = {
  id: string;
  day: number;
  word: string;
  meaning: string;
  memo: string;
  createdAt: number;
};

export const STORAGE_KEY = 'monoword.words.v1';

const sampleWords: Word[] = [
  { id: 'sample-1', day: 1, word: 'serendipity', meaning: '뜻밖의 행운', memo: '', createdAt: 1 },
  { id: 'sample-2', day: 1, word: 'resilient', meaning: '회복력이 있는', memo: '', createdAt: 2 },
  { id: 'sample-3', day: 1, word: 'wander', meaning: '거닐다, 배회하다', memo: '', createdAt: 3 },
  { id: 'sample-4', day: 2, word: 'mellow', meaning: '부드럽고 온화한', memo: '', createdAt: 4 },
  { id: 'sample-5', day: 2, word: 'curiosity', meaning: '호기심', memo: '', createdAt: 5 }
];

function isWord(value: unknown): value is Word {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === 'string' && Number.isInteger(item.day) && Number(item.day) > 0 &&
    typeof item.word === 'string' && typeof item.meaning === 'string' &&
    (item.memo === undefined || typeof item.memo === 'string') &&
    (item.createdAt === undefined || typeof item.createdAt === 'number');
}

export function parseWords(value: unknown): Word[] {
  const list = Array.isArray(value) ? value : value && typeof value === 'object' && 'words' in value ? (value as { words: unknown }).words : null;
  if (!Array.isArray(list) || !list.every(isWord)) throw new Error('단어장 파일 형식이 올바르지 않습니다.');
  return list.map((word, index) => ({ ...word, memo: word.memo ?? '', createdAt: word.createdAt ?? index }));
}

export function persistWords(words: Word[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
}

export function loadWords(): { words: Word[]; error: string | null } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const words = structuredClone(sampleWords);
      persistWords(words);
      return { words, error: null };
    }
    return { words: parseWords(JSON.parse(raw)), error: null };
  } catch {
    return { words: [], error: '저장된 단어장을 읽을 수 없습니다. 브라우저 저장 공간을 확인해주세요.' };
  }
}
