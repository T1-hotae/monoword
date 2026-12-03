# MONOWORD

DAY별 영어 단어를 등록하고 카드로 공부하는 단어장입니다. Svelte 5, TypeScript, Vite로 만들었습니다.

## 실행

```sh
npm ci
npm run dev
```

`npm run check`로 타입과 Svelte 진단을, `npm run build`로 배포 빌드를 확인할 수 있습니다.

## 저장 방식

단어, 뜻, 메모는 브라우저의 `localStorage`에 즉시 저장됩니다. 기존 버전의 `monoword.words.v1` 데이터를 그대로 읽습니다. 저장이 실패하면 변경을 적용하지 않고 오류를 표시합니다. **브라우저나 기기가 다르면 단어장이 자동으로 동기화되지 않습니다.** 화면의 JSON 내보내기·가져오기로 데이터를 옮기거나 백업하세요. 공개 저장소와 GitHub Pages에는 개인 단어 데이터가 올라가지 않습니다.

GitHub Pages 배포는 `main` 푸시 시 Actions에서 자동 실행됩니다.
