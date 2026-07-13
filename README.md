# ✈️ 여행 플래너

계획 세우기부터 여행 중까지 — 오프라인에서 동작하는 여행 일정·예산·준비물 PWA.

## 기능

- **계획 단계**: 날짜 미정 여행 생성, 후보 보관함(인박스)에 아이디어 수집
- **일정 확정**: 후보를 일자별 타임라인에 배정, 시간·메모·링크·비용 관리
- **여행 중**: 오늘 일정 자동 포커스, 지금/다음 일정 하이라이트, 빠른 지출 기록, 완전 오프라인
- **예산**: 총예산 대비 진행률, 카테고리·일자별 집계
- **계정·동기화**: Google 또는 이메일/비밀번호 로그인 → 데이터가 계정에 저장되어 여러 기기에서 동기화 (Firebase). 오프라인에서도 동작하고 온라인 복귀 시 자동 동기화
- **함께 여행**: 여행별 초대 링크(`#/join/{tripId}`)를 공유하면, 받은 사람이 로그인 후 그 여행을 함께 편집. 실시간 반영, 멤버만 접근
- **백업**: JSON 내보내기/가져오기

## 개발

```bash
npm install
npm run dev      # 개발 서버
npm test         # 단위 테스트 (vitest)
npm run build    # 타입체크 + 프로덕션 빌드
npm run preview  # 빌드 결과 미리보기 (PWA/SW 확인용)
npm run icons    # public/icons 재생성
```

## Firebase 설정

로그인·동기화는 Firebase(Authentication + Firestore)를 사용합니다. 앱을 쓰려면 본인 Firebase
프로젝트를 만들고 설정값을 넣어야 합니다.

1. [Firebase 콘솔](https://console.firebase.google.com)에서 프로젝트 생성.
2. **빌드 → Authentication → 시작하기** → **로그인 방법** 탭에서 두 가지 활성화:
   - **이메일/비밀번호**
   - **Google**
3. **빌드 → Firestore Database → 데이터베이스 만들기** (프로덕션 모드, 리전은 `asia-northeast3`(서울) 권장).
4. **Firestore → 규칙** 탭에 아래 규칙을 붙여넣고 게시 — 여행은 멤버만 읽고 쓰며, 초대 링크로
   본인만 멤버에 추가할 수 있게 잠급니다:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /trips/{tripId} {
         allow read: if request.auth != null && request.auth.uid in resource.data.memberUids;
         allow create: if request.auth != null
           && request.auth.uid == request.resource.data.ownerUid
           && request.auth.uid in request.resource.data.memberUids;
         allow update: if request.auth != null && (
           request.auth.uid in resource.data.memberUids
           || (
             !(request.auth.uid in resource.data.memberUids)
             && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['memberUids', 'updatedAt'])
             && request.resource.data.memberUids.hasAll(resource.data.memberUids)
             && request.resource.data.memberUids.hasOnly(resource.data.memberUids.concat([request.auth.uid]))
           )
         );
         allow delete: if request.auth != null && request.auth.uid == resource.data.ownerUid;
       }
     }
   }
   ```

5. **프로젝트 설정(⚙️) → 내 앱 → 웹 앱(</>) 추가** → 표시되는 `firebaseConfig` 값을
   `src/firebase/firebaseConfig.ts`에 붙여넣기. (이 값들은 공개돼도 안전하며 커밋해도 됩니다.
   실제 보안은 위의 Firestore 규칙과 인증이 담당합니다.)
6. **프로젝트 설정 → 일반 → 승인된 도메인**에 배포 도메인(`jseongeon.github.io`)이 있는지 확인.
   (`localhost`는 기본 포함되어 개발 시 바로 로그인 테스트 가능)

설정 전에는 앱이 "Firebase 설정 필요" 안내 화면을 표시합니다.

> 기존에 브라우저(localStorage)에 저장돼 있던 일정은 그 기기에서 **처음 로그인할 때 계정으로
> 자동 이전**됩니다.

## 배포

`main` 브랜치에 푸시하면 GitHub Actions가 자동으로 GitHub Pages에 배포합니다.
(Firebase 설정값은 커밋된 `firebaseConfig.ts`에 들어 있으므로 별도 CI 시크릿 설정이 필요 없습니다.)

## 스택

React 18 + TypeScript + Vite + vite-plugin-pwa, 인증·동기화는 Firebase(Auth + Firestore).
상태는 Context + useReducer(전체 `AppData`), 저장은 여행별 문서(`trips/{tripId}`)로 분리해
멤버십 기반 공유 + 실시간(onSnapshot) 동기화. 저장 계층이 `AppData` ↔ 여행 문서를 변환하므로
리듀서·뷰·셀렉터는 단일 `AppData`만 다룬다. 라우팅은 자체 해시 라우터.
