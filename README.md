# ✈️ 여행 플래너

계획 세우기부터 여행 중까지 — 오프라인에서 동작하는 여행 일정·예산·준비물 PWA.

## 기능

- **계획 단계**: 날짜 미정 여행 생성, 후보 보관함(인박스)에 아이디어 수집
- **일정 확정**: 후보를 일자별 타임라인에 배정, 시간·메모·링크·비용 관리
- **여행 중**: 오늘 일정 자동 포커스, 지금/다음 일정 하이라이트, 빠른 지출 기록, 완전 오프라인
- **예산**: 총예산 대비 진행률, 카테고리·일자별 집계
- **백업**: JSON 내보내기/가져오기 (데이터는 브라우저 로컬에만 저장)

## 개발

```bash
npm install
npm run dev      # 개발 서버
npm test         # 단위 테스트 (vitest)
npm run build    # 타입체크 + 프로덕션 빌드
npm run preview  # 빌드 결과 미리보기 (PWA/SW 확인용)
npm run icons    # public/icons 재생성
```

## 배포

`main` 브랜치에 푸시하면 GitHub Actions가 자동으로 GitHub Pages에 배포합니다.

## 스택

React 18 + TypeScript + Vite + vite-plugin-pwa. 런타임 의존성은 react/react-dom뿐.
상태는 Context + useReducer, 저장은 localStorage(어댑터로 추상화, 추후 원격 동기화 교체 가능), 라우팅은 자체 해시 라우터.
