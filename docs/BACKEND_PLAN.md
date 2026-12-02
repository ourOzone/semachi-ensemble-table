# 백엔드 개편 계획 (모노레포 + TypeScript 서버 + 자동 배포)

> 작성: 2026-11-27, 브랜치 `api3.0` (`ui3.0`에서 갈라짐). 백엔드·배포 작업을 지시받을 때마다 이 문서를 기준으로 한다.
> 고칠 문제의 상세 설명은 `docs/archive/BACKEND_SUGGESTIONS.md`(S·D·A·O·T 항목)와 `docs/ISSUES.md`(B1~B4)에 있다.
> 프론트 개편 기록은 `docs/archive/VIEW_REDESIGN_PLAN.md`, 진행 기록은 `docs/MIGRATION.md`.

## 요약

- **무엇을:** `api.js` 한 파일을 TypeScript 서버로 나누고, 저장소를 모노레포(`apps/web`·`apps/server`·`packages/shared`)로. 보안 문제·PIN·로그·입력 검증·API 형태를 고치고, 팀 자동 삭제를 켠다. 검색 엔진 차단
- **어떻게 배포:** `dev`에 푸시 → 베타(`test.semachi.net`), `main`에 푸시 → 운영(`semachi.net`)에 자동 배포. GitHub Actions + Docker + Caddy, 서버는 OCI
- **순서:** 서버·DB 없이 할 수 있는 코드 작업을 모두 먼저 하고(B-1~B-11), 서버에 들어갈 수 있게 되면 조사 → 베타 배포·확인 → 운영 한 번에 전환(B-12~B-15). 모든 단계를 마친 뒤 한 번에 운영에 올린다 (중간에 급히 내는 것 없음)
- **지금:** B-11까지 끝. 서버 SSH·Atlas 화면 접속 가능 (2026-11-28). 다음은 B-12 서버 조사 (`docs/DEPLOY_RUNBOOK.md`)
- **방식:** 사용자가 배우면서 따라간다. 개념 먼저 설명, 서버 명령은 하나씩, 단계마다 `docs/LEARNING_NOTES.md`

| 단계 | 내용 | 서버 필요 |
|---|---|---|
| B-1 ✅ | 모노레포 재구성 + 검색 엔진 차단 (2026-11-27) | – |
| B-2 ✅ | 지금 서버 동작을 테스트로 고정 (2026-11-27, 테스트 96개) | – |
| B-3 ✅ | 파일 나누기 + TypeScript + 최신 버전 (2026-11-27, Express 5·Mongoose 9, 내 PC 개발 서버) | – |
| B-4 ✅ | CI (PR·푸시마다 자동 검사, 2026-11-27 첫 실행 통과. 브랜치 보호는 사용자가 나중에) | – |
| B-5 ✅ | 보안·운영 수정 (2026-11-27) | – |
| B-6 ✅ | PIN (서버에서 확인, 응답에서 제거, 해시 저장 준비, 틀린 횟수 표시, 마스터 PIN을 DB에서) (2026-11-27) | – |
| B-7 ✅ | 활동 기록 고도화 + 관리자 화면 (2026-11-27) | – |
| B-8 ✅ | 입력 검증·데이터 정리 (2026-11-28, 공유 스키마·400, 한국 날짜, 합주 `type` 삭제, 팀 확인) | – |
| B-9 ✅ | 팀 자동 삭제 상시 적용 + 정리 작업 (2026-11-28) | – |
| B-10 ✅ | API 형태 정리 (2026-11-28, 오류 응답 통일, `/teams/:id`, 201·204) | – |
| B-11 ✅ | 배포 준비물 (2026-11-28, Docker 이미지·Caddy·compose·배포 워크플로·CI 이미지 확인·전환 절차서) | – |
| B-12 ✅ | 서버 조사·백업 (2026-11-28, nginx·pm2 구조, 베타 방식 A, 스왑·Docker 설치, 첫 백업) | ✅ |
| B-13 ✅ | 베타 배포 + 테스터 확인 (2026-11-28 ~ 12-02, 의견 반영 5차) | ✅ |
| B-14 ✅ | 운영 첫 배포 (전환) (2026-12-02. PIN 해시는 하지 않음, DB 비밀번호 바꾸기는 나중에) | ✅ |
| B-15 | 마무리 | ✅ |

## 목표

1. **`main`에 푸시하면 자동으로 운영 서버에 배포**, **`dev`에 푸시하면 베타 서버에 배포** (GitHub Actions)
2. 저장소를 **모노레포**(`apps/web`·`apps/server`·`packages/shared`)로 나누고, 서버를 **TypeScript**로. Node·Express·Mongoose는 최신으로
3. 알려진 문제(B1~B4, S·D·A·O 항목) **대부분을 고친다**
4. **활동 기록(로그) 고도화**: 익명이지만, 행동을 보고 어느 정도 누구인지 짐작할 수 있게
5. **팀 자동 삭제**(팀 `due`)를 실제로 켜고, 검색 엔진에 사이트가 나오지 않게

크게 벌이지 않는다: Express + Mongoose는 그대로 쓰고(프레임워크 교체 없음), 화면은 꼭 필요한 곳만 맞춘다.

## 안내 방식 (사용자가 배우면서 따라가기)

사용자는 프론트엔드 경험만 있고, 백엔드·Docker·CI/CD·서버 운영은 이번이 처음이다. 이번 기회에 배우는 것이 목표 중 하나다. 그래서:

- **새 개념이 처음 나올 때** "이게 뭔지 → 왜 필요한지 → 안 쓰면 어떻게 되는지"를 짧게 먼저 설명한다. 다른 선택지가 있으면 한 줄로 비교
- **서버·GitHub 화면에서 하는 일은 사용자가 직접 한다.** 명령은 한 번에 하나씩: 무엇을 하는 명령인지, 예상 출력, 성공 확인 방법, 잘못됐을 때 되돌리는 방법을 함께 준다
- **단계가 끝날 때마다** `docs/LEARNING_NOTES.md`에 "이번 단계에서 배운 것"을 남긴다 (개념, 자주 쓰는 명령, 실수하기 쉬운 곳). 나중에 혼자 운영할 때 찾아보는 용도
- 코드 변경은 커밋을 작게 나눠, 커밋 하나를 읽으면 그 단계에서 무엇을 했는지 보이게 한다
- 원하면 작은 부분을 사용자가 직접 짜 보게 제안한다 (강요하지 않음)

## 지금 상태 (코드로 확인한 것)

- `api.js` 한 파일(652줄): DB 연결, 스키마 4개, 미들웨어(CORS·방문자 쿠키·로그), API 23개, HTTPS 실행(포트 8081, Let's Encrypt 인증서 파일을 직접 읽음)
- 저장소의 `package.json`에 express·mongoose·dotenv가 없다 → 서버에서 저장소를 받은 뒤 `api.js`만 따로 옮겨 실행하는 것으로 보인다 (사용자 추측, 확인 필요)
- 비밀값(`MONGO_DB`, `MASTER_PIN`)은 서버의 `.env` (루트 `.env`는 저장소에 올리지 않는다)
- 웹은 `https://semachi.net:8081`로 요청한다 (`env/.env`의 `VITE_API_URL`)
- 로그: 요청마다 `log.txt`(최대 5만 줄)를 통째로 읽고 다시 씀. 한 줄 형식 `방문자id_시각_동작_내용`. 기록하는 동작은 페이지 열기(`GET /teams`), 팀·합주·한마디·공지의 추가·수정·삭제 정도. PIN 확인 실패·마스터 PIN 사용·IP·기기는 기록하지 않음
- 팀 `due`(자동 삭제 날짜): 웹은 다 만들어 두고 `TEAM_DUE_ENABLED = false`로 꺼 둠(V-3 10차). 서버 팀 스키마에는 `due`가 없음
- 테스트 없음, CI/CD 없음 (`.github/` 없음), 검색 엔진 차단 없음
- 모르는 것 (B-12에서 확인): 서버의 Node·Express·Mongoose 버전, 실행 방식(`node`·pm2·systemd), 서버 시간대, DB 위치(같은 서버인지 MongoDB Atlas인지), **웹이 어디서 서비스되는지**, 서버 CPU 종류(OCI 무료 서버는 ARM이 많다), `semachi.net` 도메인 DNS를 누가 관리하는지(베타 주소에 필요)

서버를 못 보는 동안의 대비:
- 서버 버전을 모르므로 B-2 테스트는 "코드에 적힌 동작"을 기준으로 고정한다. Express 4·Mongoose 8의 최신으로 돌려 보고, 최신 버전으로 올린 뒤(B-3)에도 같은 동작인지 본다
- 실제 데이터 모양은 공개된 조회 API(`GET /teams` 등)의 응답 형태로 확인할 수 있다 (웹 3-4에서 한 것처럼 값은 출력하지 않고 필드·형식만). DB에 직접 들어가지 않아도 된다
- 시간대(D1)는 서버 설정에 기대지 않고 코드에 `Asia/Seoul`을 명시하는 방향이라 서버 확인 없이 진행할 수 있다
- 서버 조사(B-12)에서 예상과 다른 것이 나오면 B-11 배포 준비물을 고친다 (예: ARM 서버, 웹 호스팅 위치)

## 사전 결정 (추천안, 사용자 확인 필요)

| # | 무엇 | 추천 | 이유 |
|---|---|---|---|
| 1 | 저장소 구조 | **모노레포**: `apps/web`(프론트), `apps/server`(백엔드), `packages/shared`(공유 Zod 스키마·타입·상수). pnpm workspace | 아래 "저장소 구조" |
| 2 | 런타임 | Node 최신 LTS(웹·서버 같게), Express 5, Mongoose 최신, Zod 4 | 사용자 결정(최신으로). Express 5는 async 오류를 자동으로 넘겨 `try/catch` 반복이 사라진다 |
| 3 | 서버 TypeScript 실행 | 개발·운영 모두 Node가 `.ts`를 바로 실행(type stripping). ~~운영 이미지는 `tsdown`으로 묶음~~ → B-11: 묶지 않는다 | 이미지 안에서도 `node_modules/@semachi/shared`가 `packages/shared`로 가는 링크라 `node_modules` 안 `.ts` 제약에 걸리지 않는다 (B-3·B-11에서 확인). 묶는 도구·단계가 없어 개발과 운영이 같다 |
| 4 | 배포 방식 | **Docker 이미지 + docker compose + Caddy** | 서버에는 Docker만 있으면 되고, 같은 이미지를 어디서나 똑같이 실행한다. 되돌리기도 이미지 이름 하나 |
| 5 | 주소 | 운영 `https://semachi.net`(API는 `/api`), 베타 `https://test.semachi.net`(2026-11-28 사용자 결정, 처음은 beta.semachi.net. DNS는 AWS Route 53) | 같은 주소라 CORS가 필요 없다(S3). `:8081`·인증서 직접 읽기(O3) 사라짐. ~~옮기는 동안 `:8081`도 잠깐 살림~~ → **하지 않는다** (사용자 결정 2026-11-28: 옛 웹은 새 API와 맞지 않아 넘겨도 동작하지 않음, B-10) |
| 6 | 브랜치 | 작업 브랜치 → PR → `dev`(베타 자동 배포) → PR → `main`(운영 자동 배포) | 베타 테스터가 먼저 써 보고, 문제없으면 운영으로 |
| 7 | 테스트 | Vitest + supertest + 메모리 MongoDB(`mongodb-memory-server`) | 웹과 같은 도구. 실제 DB를 건드리지 않는다 |
| 8 | 비밀값 | 서버의 `.env`에만 (운영·베타 각각, DB 주소는 같음). GitHub에는 서버 접속용 SSH 키만 | 비밀값이 GitHub로 나가지 않는다 |
| 9 | 데이터 변경 | 바꾸기 전에 항상 DB 백업(`mongodump`), 변경은 한 번만 실행하는 스크립트로, 실행 직전 확인 | PIN 해시(S4)·날짜 형식(D1)·필드 정리(D3)는 기존 데이터를 바꾼다 |
| 10 | DB | **운영·베타가 같은 DB를 쓴다** (사용자 결정, 2026-11-27) | 비용을 늘리지 않고, 베타 테스트를 운영 데이터 그대로 한다. 주의할 점은 아래 "같은 DB를 쓸 때 지킬 것" |

### 같은 DB를 쓸 때 지킬 것 (사전 결정 10)

- 베타에서 한 일은 **실제 데이터에 그대로 반영**된다 (팀 삭제 = 진짜 삭제). 베타 테스터에게 미리 알린다
- 운영 전환(B-14) 전까지는 옛 `api.js`(운영)와 새 서버(베타)가 같은 DB를 함께 쓴다. 그래서 새 서버는 **옛 서버·옛 웹이 읽을 수 있는 모양으로만 쓴다**:
  - PIN: 베타 기간에는 평문으로 저장(옛 서버가 평문으로 비교하므로). 해시 저장은 환경변수로 켜고, 운영 전환 때 켠 뒤 기존 PIN을 해시로 바꾸는 스크립트를 실행 (B-6)
  - 합주의 `day`·`teamName`: 옛 웹이 읽는다(합주표 칸·이름) → 새 서버가 직접 계산해 계속 저장한다 (B-8). `type`은 옛 웹·옛 서버 모두 읽지 않아 새 서버는 쓰지 않는다. 저장된 `type`은 B-14에 스크립트로 지운다 (B-8, 사용자 결정)
  - 새 필드(팀 `due`)·새 컬렉션(활동 기록)은 옛 서버가 무시하므로 괜찮다
- 내 PC 서버를 운영 DB에 연결할 때(`pnpm dev:server`, 사용자 허용 2026-11-27. 예시 데이터는 `pnpm dev:server:sample`)도 같다: 실제 데이터가 바뀌고, 위 규칙(옛 서버가 읽을 수 있는 모양, 정리 작업 끔)을 그대로 지킨다. 이 PC에서 운영 DB에 접속할 수 없으면(서버 안에서만 열린 DB 등) 쓸 수 없다
- 날짜 지난 팀·합주를 지우는 **정리 작업은 운영 서버 하나에서만** 돈다 (환경변수로 베타는 끔, B-9). 둘 다 돌면 같은 일을 두 번 한다
- 활동 기록에는 어느 서버(운영·베타)에서 온 요청인지 남긴다 (B-7)

## 저장소 구조 (사전 결정 1)

```
repo/
├── apps/
│   ├── web/            프론트 (지금 루트의 src·public·index.html·vite 설정·env/를 그대로 옮김)
│   └── server/         백엔드 (api.js를 나눠서 TypeScript로)
├── packages/
│   └── shared/         공유: 요청·응답 Zod 스키마, 타입, 상수(시간칸·요일 등)
├── deploy/             compose.yaml, Caddyfile (서버에 올라가는 배포 설정)
├── .github/workflows/  CI·CD
├── pnpm-workspace.yaml
└── package.json        루트 스크립트 (전체 검사·테스트를 한 번에)
```

옮길 때 비용 (B-1에서 처리):
- 웹 파일 전체를 `git mv`로 옮긴다 (기록은 이어진다). 바뀌는 설정: `vite.config.mts`(`envDir`·출력 폴더), `tsconfig.json`, `components.json`(shadcn), 린트·포맷 설정 위치, `.gitignore`
- 명령이 바뀐다: 루트의 `pnpm test:run` 등은 루트 스크립트가 각 앱에 넘기게 해 그대로 쓸 수 있게 한다. 앱 하나만: `pnpm --filter web test:run`
- 문서의 경로(`src/...` → `apps/web/src/...`): `CLAUDE.md`, `docs/DIRECTORY_STRUCTURE.md`
- Turborepo·Nx 같은 모노레포 도구는 쓰지 않는다 (앱 2개 + 패키지 1개라 pnpm workspace로 충분)

## 배포 구조

```
개발자 PC ──push──▶ GitHub
                     │  GitHub Actions
                     │   ① 검사: 타입·린트·테스트·빌드 (모든 PR·푸시)
                     │   ② 이미지 만들기 → GHCR에 올리기 (dev·main 푸시)
                     │   ③ SSH로 서버 접속 → 새 이미지 받아 다시 켜기 → /health 확인
                     ▼
              OCI 서버 (Docker)
               ├─ caddy        : 80·443. HTTPS 인증서 자동 발급·갱신, 주소별로 나눠 줌
               │     semachi.net       → 운영 웹 파일, /api → api
               │     test.semachi.net  → 베타 웹 파일, /api → api-beta (암호 걸기)
               ├─ api          : 운영 Node 서버 (외부에 직접 열지 않음)
               ├─ api-beta     : 베타 Node 서버 (운영과 같은 DB, 사전 결정 10)
               └─ (DB)         : 지금 쓰는 MongoDB 하나 (위치는 B-12에서 확인)
```

용어 (처음 나올 때 다시 설명한다):
- **Docker 이미지**: 프로그램과 실행에 필요한 것(Node, 패키지, 코드)을 통째로 묶은 파일. 어느 서버에서든 똑같이 실행된다
- **컨테이너**: 이미지를 실행한 것. 서버에 Node를 따로 설치할 필요가 없다
- **docker compose**: 컨테이너 여러 개를 `compose.yaml` 파일 하나로 함께 켜고 끄는 도구
- **GHCR**(GitHub Container Registry): 이미지를 올려 두는 GitHub의 저장소. Actions가 올리고 서버가 받아 간다
- **Caddy**: 웹 서버. HTTPS 인증서를 알아서 받고 갱신한다(O3 해결). 설정 파일(`Caddyfile`)이 몇 줄
- **GitHub Actions**: 저장소의 `.github/workflows/*.yml`에 적은 일을 GitHub의 컴퓨터가 대신 해 준다 (푸시·PR 때 자동으로)
- **GitHub Environments**: 배포 대상(운영·베타)마다 비밀값·승인 규칙을 따로 두는 기능. 예: 운영 배포는 사용자가 버튼을 눌러야 진행
- **되돌리기**: 이미지마다 커밋 해시 태그를 붙여 둔다. 문제가 생기면 이전 태그로 다시 켠다

## 단계 상세

순서의 이유:
- 서버·DB에 들어갈 수 없는 동안 할 수 있는 코드 작업(B-1~B-11)을 모두 먼저 한다. 운영에는 모든 단계를 마친 뒤 한 번에 올린다
- 모노레포(B-1)를 먼저: 이후 모든 파일이 처음부터 제자리에 생긴다. 옮기기만 하는 단계라 웹 테스트 223개로 확인할 수 있다
- 테스트(B-2)를 먼저 만들어야 나누기·TS·버전 올리기(B-3)가 동작을 바꾸지 않았는지 알 수 있다 (웹 3단계와 같은 방식)
- CI(B-4)를 일찍: 이후 단계마다 푸시하면 GitHub이 검사해 준다. 서버가 없어도 된다
- 활동 기록(B-7)은 PIN(B-6) 뒤: "누가 어떤 PIN(자기 팀 PIN·마스터 PIN)으로 무엇을 바꿨는지"를 기록하려면 서버가 PIN을 직접 확인해야 한다
- 팀 자동 삭제(B-9)는 입력 검증(B-8) 뒤: 새 필드를 처음부터 검증과 함께 넣는다
- 서버가 열리면 베타(B-13)에서 운영 데이터 그대로(같은 DB) 전체를 먼저 확인하고, 그다음 운영(B-14)을 한 번에 바꾼다
- 처리하지 않는 것: **D2**(서버가 다음 합주 날짜 계산, 건너뛸 날짜 목록) — 데이터 모델과 합주판 계산을 다시 짜야 해서 이번 범위에서 뺀다 (ISSUES V9와 함께 나중에)
- 이미 해결된 것: **D4**·**D5**(사용자가 날적이 자동 삭제·100개 제한을 지움, 2026-11-26. 공지 문구도 V-5에서 바뀜)

## 지금 할 수 있는 단계 (서버·DB 없이)

### B-1 모노레포 재구성 + 검색 엔진 차단

- `apps/web`: 지금 웹 전체를 `git mv` (설정 경로만 고침). 웹 테스트·빌드가 그대로 통과해야 한다
- `apps/server`: `api.js`를 옮기기만 (`package.json`에 express 4·mongoose 8 최신, B-2에서 이 버전으로 지금 동작을 고정)
- `packages/shared`: 빈 패키지로 시작 (B-8에서 채움)
- 루트: `pnpm-workspace.yaml`, 루트 스크립트(`pnpm typecheck`·`test:run`·`lint` 등이 모든 앱에)
- **검색 엔진 차단** (사용자 요청): 구글 등에 사이트가 나오지 않게
  - `index.html`에 `<meta name="robots" content="noindex, nofollow">`
  - B-11에서 Caddy가 모든 응답에 `X-Robots-Tag: noindex, nofollow` 헤더 (웹 파일·API 모두)
  - `robots.txt`로 막기만 하면 안 된다: 검색 엔진이 페이지를 아예 읽지 않아 "색인하지 말라"는 표시를 못 보고, 주소만 검색 결과에 남을 수 있다. 읽게 두고 noindex로 거절하는 것이 맞다
  - 이미 검색에 나오고 있다면 Google Search Console의 "삭제" 기능으로 빨리 뺄 수 있다 (도메인 소유 확인 필요, 사용자 작업으로 안내)
- `CLAUDE.md`·`docs/DIRECTORY_STRUCTURE.md` 경로 갱신

### B-2 지금 서버 동작을 테스트로 고정

- `apps/server`: `app.js`(앱 조립, 테스트가 가져다 씀) + `main.js`(DB 연결·HTTPS 실행)로만 나눔. 코드는 그대로
- 테스트: API 23개의 정상·없는 대상(404)·잘못된 ID 등 **지금 동작 그대로** (이상한 동작도 "현재 동작"으로 표시해 고정)
- 테스트 데이터 모양은 실제 조회 API 응답의 형태(필드·형식)를 따른다 (값은 보지 않음)
- ✅ 결과 (2026-11-27): `apps/server/test/` 5개 파일·96개 (팀·합주·날적이·공지 + CORS·방문자 쿠키·요청 본문·로그 파일·`GET /`), 변형 검사 24/24. 상세는 `docs/MIGRATION.md`
  - 바꾼 곳 (동작 같음): 로그 파일 위치를 `LOG_FILE` 환경변수로 바꿀 수 있게 (없으면 지금처럼 `log.txt`, 테스트는 임시 파일). `body-parser` 1.x (B-1에 넣은 2.x는 Express 4 안의 1.x와 함께 쓰면 JSON 요청이 모두 500 → 운영은 1.x로 판단)
  - B-3·B-5에서 볼 것: 같은 요청 본문을 두 번 읽는 미들웨어(B-3에서 하나 지울 때 테스트 그대로), 로그 동시 쓰기에 줄이 사라짐(O1), 서버 시간대가 UTC면 KST 오전 9시 전에 시작하는 오늘 일회성 합주가 9시부터 목록에서 빠짐(D1)

### B-3 파일 나누기 + TypeScript + 최신 버전

```
apps/server/
  package.json · tsconfig.json · Dockerfile(B-11)
  src/
    main.ts          DB 연결 → 서버 실행 (실패하면 종료, O4)
    app.ts           express 앱 조립
    config.ts        환경변수 읽기·검사 (없으면 시작하지 않음)
    models/          team · ensemble · note · notice (+ B-7 activity)
    routes/          teams · ensembles · notes · notices · health
    middleware/      cors · visitor(쿠키) · errors
    lib/             log · time
```
- 커밋을 나눈다: ① JS 그대로 파일 나누기 ② TypeScript ③ Express 5·Mongoose·Node 최신 (버전을 올리며 바뀐 API만 고침)
- 단계마다 B-2 테스트가 그대로 통과해야 한다
- 같이 정리 (동작 동일): 중복 `bodyParser`, `PORT` 상수(O6), `GET /health`(O4: DB 연결까지 확인)
- `packages/shared`를 서버가 개발 중 바로 실행할 수 있는지 확인 (사전 결정 3)
- 개발용 실행: 내 PC에서 메모리 MongoDB로 서버를 띄워 웹과 연결해 보는 방법 (실제 DB 없이 화면까지 확인)
- ✅ 결과 (2026-11-27): 커밋 넷 ① 파일 나누기(JS, ES 모듈) ② TypeScript ③ Express 5.3·Mongoose 9.13 ④ 시작 검사·`GET /health`·개발 서버. 테스트 105개(B-2 96 + 본문 없는 요청 2 + 설정 5 + health 2). 상세는 `docs/MIGRATION.md`
  - 사전 결정 3 확인: `packages/shared`의 `.ts`를 서버가 Node로 바로 가져올 수 있다 (pnpm 링크가 실제 경로 `packages/shared/src`로 풀려 `node_modules` 안 `.ts` 제약에 걸리지 않음). 운영 이미지는 그대로 `tsdown`으로 묶는다(B-11)
  - 동작이 바뀐 것: 설정(MONGO_DB·MASTER_PIN)이 없거나 DB에 연결하지 못하면 바로 끝남(O4, 이전엔 떠 있었다), HTTPS는 인증서 환경변수(`TLS_KEY_FILE`·`TLS_CERT_FILE`)가 있을 때만(없으면 HTTP, 운영은 B-11부터 Caddy가 HTTPS), 종료 신호에 하던 요청을 마치고 끝냄, Express 5의 쿼리 해석(`?id[a]=1` 같은 중첩 객체를 더 만들지 않음)
  - 그대로 둔 것: 오류 응답 형식(`middleware/errors`는 응답 형식을 정하는 B-10에서), 로그 파일(B-7), Node 버전(PC는 24.14. B-4에서 `.nvmrc`를 26으로)

### B-4 CI (GitHub Actions)

- `.github/workflows/ci.yml`: PR과 모든 브랜치 푸시 때
  - pnpm 설치(캐시) → 웹 `typecheck`·`lint`·`format:check`·`test:run`·`build` → 서버 `typecheck`·`test`
- `main`·`dev` 브랜치 보호: CI가 통과해야 병합 (GitHub 설정 화면에서 사용자가 켬, 위치 안내)
- 배울 것: 워크플로 파일 읽는 법, 결과 보는 곳(PR의 Checks 탭), 실패 로그 보는 법, 일부러 테스트를 하나 깨뜨려 빨간불 보기
- 사용자가 `api3.0`을 푸시하면 바로 돌아간다 (서버 필요 없음)
- ✅ 파일 (2026-11-27): `.github/workflows/ci.yml` 작업 하나("검사"): 코드 받기 → pnpm(`packageManager`) → Node(`.nvmrc`, pnpm 캐시) → `pnpm install --frozen-lockfile` → 린트 → 포맷 → 타입 → MongoDB 실행 파일 캐시 → 테스트(웹·서버) → 빌드. 같은 브랜치의 이전 실행은 멈춤, 읽기 권한만, 15분 제한
  - Node: `.nvmrc` 24 → **26** (사전 결정 2: 최신 LTS = 26.13, 2026-11-27 nodejs.org 기준). CI가 Node 26으로 처음 확인한다 (이 PC에서 임시 Node 26으로 미리 돌려 보려 했으나 권한 규칙에 막힘). 사용자 PC도 26으로 (안내: `docs/LEARNING_NOTES.md` B-4)
  - 액션 버전 (2026-11-27 최신): checkout v7, setup-node v7, cache v6, pnpm/action-setup v6
  - 남은 것 (사용자): `api3.0` 푸시 → Actions 탭에서 첫 결과 확인, `main`·`dev` 브랜치 보호 (저장소 관리자 권한 필요: 저장소 주인이 `ourozone` 계정)

### B-5 보안·운영 수정 (항목마다 승인)

- S1: `GET /` 로그 공개 삭제 (관리자 보기는 B-7)
- B2: `DELETE /teams` 삭제
- S3: CORS는 개발용 주소만 허용 (운영은 같은 주소라 필요 없음, 사전 결정 5)
- S2: PIN 확인 API에 시도 횟수 제한 (`express-rate-limit`, IP·방문자 쿠키 기준). 마스터 PIN을 길게 바꾸는 것은 사용자 작업으로 안내 (B-14 때)
- O5: 삭제 API를 조회 한 번으로, 팀 삭제는 팀 먼저
- O6: `helmet`(보안 헤더), `ensembles.teamId` 인덱스, 생성 시각을 서버가(`timestamps`)
- 방문자 쿠키: 같은 주소가 되므로 `SameSite=None` → `Lax`
- ✅ 결과 (2026-11-27): 항목마다 커밋 하나 (되돌리기 쉽게). 테스트 105 → 124. 상세는 `docs/MIGRATION.md`
  - S2 기준: 틀린 시도만, 같은 IP·같은 대상 15분 10번 + 같은 IP 전체 30번. 방문자 쿠키는 기준에서 뺌 (지우면 그만이라). 학교 와이파이처럼 IP 하나를 여럿이 쓰는 경우 때문에 대상별로도 센다
  - S3: `CORS_ORIGINS` 환경변수 (기본 없음). 개발 서버는 `http://localhost:3000`
  - O5: id가 없으면 DB에 묻지 않고 404 (조건 없는 삭제를 막음)
  - O6: 인덱스는 새 서버가 DB에 처음 연결할 때 만든다 (같은 DB라 운영 DB에도 생긴다. 데이터는 바뀌지 않고 옛 서버에 영향 없음)
  - 웹: 429일 때 지금 문구("PIN을 확인하지 못했어요. 잠시 후 다시…")가 그대로 나온다. "너무 많이 틀렸어요" 문구는 B-6(웹 PIN 바꿀 때) 제안

### B-6 PIN (웹과 함께)

- B1: 변경 API(팀 수정·삭제, 합주 추가·수정·삭제, 날적이 삭제, 공지 올리기·삭제)가 요청 본문의 PIN을 서버에서 확인, 틀리면 403. 마스터 PIN도 통과
- 웹: 지금은 "PIN 확인 API → 맞으면 변경 API" 두 번 호출 → PIN을 변경 요청에 함께 보냄 (`src/api/`·mutation 훅). PIN 칸의 "입력하자마자 맞는지 표시"는 확인 API를 그대로 써서 유지
- B3: 목록 응답에서 PIN 제거 (`select: false`)
- S4: PIN을 해시로 저장 (`argon2` 또는 `bcrypt`), 마스터 PIN 비교는 `timingSafeEqual`
  - **기존 평문 PIN을 해시로 바꾸는 1회 스크립트**: 지금 작성하고 메모리 DB로 테스트, 실행은 B-13(베타)·B-14(운영)에서 백업 후 (되돌릴 수 없음 → 실행 전 확인)
  - 서버는 전환 기간 동안 평문·해시 둘 다 읽을 수 있게 해, 스크립트 실행 전후로 깨지지 않게 한다

- ✅ 결과 (2026-11-27): 서버 `f54c467`, 웹 `6501cbf`. 테스트 서버 124 → 144, 웹 223 → 228. 상세는 `docs/MIGRATION.md`
  - 변경 API의 PIN은 요청 본문 `pin` (삭제도 본문. 헤더로 보내면 Caddy 접속 기록에 남을 수 있어서). 틀리면 403 `{ error: 'Wrong PIN' }`
  - 합주 수정·삭제는 그 합주 팀의 PIN (팀이 없는 합주는 마스터 PIN만). **합주 추가는 PIN 없이 그대로** (웹에 합주 잡기 PIN 단계가 없다. 넣을지는 사용자 결정)
  - 해시: Node 내장 `scrypt` (argon2·bcrypt는 설치 때 빌드가 필요해서). 4자리라 해시만으로는 약하고 진짜 보호는 시도 제한(S2)
  - 사용자 요청 ①: 틀릴 때 "PIN이 맞지 않아요. 다시 입력해 주세요 (7/10)" → 서버가 `Pin-Attempts` 헤더(확인·변경 API가 같은 대상이면 함께 셈), 막히면 "너무 많이 틀렸어요. N분 뒤에 다시 입력해 주세요"
  - B-6 뒤 사용자 결정 (2026-11-27, 서버 `cc9c239`·웹 `4c8694b`):
    - 틀린 횟수: 대상별(팀 — 그 팀 합주의 잡기·수정·삭제 포함, 날적이 — 전체를 하나로, 마스터 — 공지·관리자) 10번, **맞추면 그 대상만 0으로**. IP 전체 30번은 **맞춰도 그대로** (내 팀 PIN으로 0으로 돌려 가며 마스터 PIN을 찾는 것을 막음). 한도에 닿으면 처음 틀린 때부터 15분까지 429. express-rate-limit 대신 `lib/pin-guard.ts` (대상을 DB를 읽은 뒤에야 알 수 있고, 맞추면 그 대상만 지워야 해서)
    - 합주 잡기도 그 팀의 PIN: 팀·일정 정보에서는 PIN 먼저 → 팀이 고정된 합주 잡기, 합주판(빈 칸·같은 시간에 다른 팀)에서는 다 고른 뒤 같은 Drawer 안에서 고른 팀의 PIN. 서버 `POST /ensemble`도 확인 (없는 팀은 마스터 PIN만: ISSUES B4)
  - 사용자 요청 ②: 마스터 PIN을 관리자 화면에서 → DB `settings.masterPin`(해시)이 있으면 그것, 없으면 `.env`의 `MASTER_PIN`. API `PUT /admin/master-pin { currentPin, newPin }` (지금 마스터 PIN으로 확인, 숫자 4자리). 화면은 B-7. 옛 서버(api.js)는 계속 `.env` 값을 쓰므로, 운영 전환(B-14) 전에 바꾸면 운영·베타의 마스터 PIN이 달라진다

### B-7 활동 기록 고도화 (사용자 요청)

목표: 실명은 몰라도, 기록을 보고 "이 행동을 한 사람이 누구일지" 어느 정도 짐작할 수 있게. 모두 오프라인에서 서로 아는 사이라, 익명 뒤에 숨는 행동을 줄이는 것이 목적이다.

두 가지 로그를 나눈다:
- **운영 로그**: 서버가 잘 돌고 있는지 (요청·오류·응답 시간). `pino`로 JSON 한 줄씩 표준 출력 → `docker logs`로 본다. 며칠 보관
- **활동 기록**(감사 로그): 사용자가 무엇을 했는지. MongoDB `activities` 컬렉션. 아래 내용

활동 기록 한 건에 남길 것:
- 언제: 시각 (보기는 KST)
- 누가 (짐작용 단서): 방문자 id(쿠키, 1년), IP, 기기(User-Agent를 기기·OS·브라우저로 풀어서), 처음 본 날
- 무엇을: 동작 종류(페이지 열기, 팀·합주·날적이·공지의 추가·수정·삭제, 미루기, PIN 확인 성공·실패)
- 대상: 팀·합주 id와 이름, 날적이·공지는 글 내용
- 바뀐 내용: 수정이면 바뀌기 전·후 (예: 팀 이름 A → B), 삭제면 지운 내용 전체 (지워져도 무엇이었는지 남게)
- **어떤 PIN으로**: 그 팀의 PIN인지 마스터 PIN인지 (PIN 값 자체는 절대 남기지 않음). 팀 PIN을 아는 사람 = 대개 그 팀원이라 가장 강한 단서
- 결과: 성공·실패(PIN 틀림·이미 삭제됨 등)

관리자 화면에 함께 (사용자 요청, B-6에서 API 먼저): **마스터 PIN 바꾸기** (`PUT /admin/master-pin`, 지금 마스터 PIN·새 PIN 4자리). 관리자 화면에는 마스터 PIN을 넣고 들어간다 (사용자 결정, 2026-11-27)

짐작을 돕는 보기 (관리자만):
- 방문자별 타임라인: 한 방문자 id의 모든 행동, 같은 IP·같은 기기에서 온 다른 방문자 id (쿠키를 지운 같은 사람일 가능성)
- 대상별 이력: 한 팀·날적이를 누가 만들고 고치고 지웠는지
- PIN 실패가 많은 방문자, 마스터 PIN 사용 내역
- 보는 방법: 관리자 페이지(`/admin`, 마스터 PIN + B-11에서 Caddy 기본 인증). 처음에는 표 하나와 검색 몇 개로 단순하게

같이 할 것:
- O1: 기존 `log.txt` 통째로 다시 쓰기 → 없앰 (기존 파일은 B-14에서 보관, 원하면 새 기록으로 옮겨 넣는 스크립트)
- O2: 페이지 열기 기록을 `GET /teams`에서 떼어 `POST /visits`로 (웹은 처음 열 때 한 번)
- 보관 기간: TTL 인덱스로 자동 삭제 (예: 1년, 사용자 결정)
- **알리기 (권장)**: IP·기기 정보처럼 사람을 짐작할 수 있는 정보를 모으는 것이라, 설정 화면이나 푸터에 "운영을 위해 활동 기록(접속 정보 포함)을 ○개월 보관하고, 관리자만 열람해요" 정도를 적어 두기를 권한다. 숨기지 않고 알리는 편이 목적(익명 뒤에 숨는 행동 줄이기)에도 맞다
- 비밀값·PIN 값은 어떤 로그에도 남기지 않는다

- ✅ 결과 (2026-11-27): 서버 `cf6dc01`, 웹 `c0ccade`. 테스트 서버 150 → 153, 웹 229 → 235. 상세는 `docs/MIGRATION.md`
  - 활동 기록: `activities` 컬렉션, 보관 **1년**(TTL 인덱스, 추천안대로. 바꾸려면 `models/activity.ts`와 운영 DB 인덱스를 함께). 남기는 것은 위 목록 그대로이고 "처음 본 날"은 따로 저장하지 않고 관리자 화면이 기록에서 계산
  - 동작 이름: `visit`·`team.create|update|delete`·`ensemble.*`·`note.create|delete`·`notice.create|delete`·`pin.check`·`admin.login`·`admin.master-pin`. 결과: `ok`·`wrong-pin`·`not-found`·`blocked`
  - 운영 로그: pino(JSON 한 줄, 메서드·주소·상태·시간만), `LOG_LEVEL`. 서버 구분: `APP_ENV`(production·beta·development)
  - 관리자: 마스터 PIN 로그인 → 서명한 쿠키(12시간, 서버를 다시 켜면 다시 로그인). 조회 API와 화면(`/admin`) — 요약(24시간 방문자·PIN 많이 틀린 방문자·마스터 PIN 사용)·활동 기록(거르기·더 보기·자세히)·방문자(같은 IP·기기의 다른 방문자)·마스터 PIN 바꾸기
  - O1·O2: 옛 `log.txt`와 `GET /teams`의 "페이지 열기" 삭제 → `POST /visits`(웹을 열 때 한 번). 기존 `log.txt`를 새 기록으로 옮기는 스크립트는 만들지 않았다 (B-14에서 파일만 보관, 필요하면 그때)
  - 알리기: 푸터에 "운영을 위해 활동 기록(접속 정보 포함)을 1년 보관하고, 관리자만 열람해요."
  - B-11에 넘김: Caddy가 `/admin`도 웹 파일(index.html)로 (화면 주소), 원하면 `/admin`에 Caddy 기본 인증 한 겹 더, 컨테이너마다 `APP_ENV`

### B-8 입력 검증·데이터 정리

- S5: `packages/shared`에 요청·응답 Zod 스키마(웹 `src/types/`의 응답 스키마를 옮김), 서버 라우트 앞에서 검증 → 잘못된 요청은 400. 잘못된 ID 형식도 500 대신 400
- B4: 합주 추가 때 팀이 있는지 서버가 확인 (웹의 사전 확인 요청을 없앨 수 있다)
- D1: 시간대를 `Asia/Seoul`로 코드·컨테이너(`TZ`)에 명시, "오늘" 계산 통일. 저장된 날짜 형식은 그대로 읽을 수 있게 두고, 바꿀지는 B-12에서 실제 데이터를 본 뒤 결정
- D3: 레거시 필드 정리 — `type`(반복 여부에서 나옴), `day`(날짜에서 나옴), `teamName`(팀 id로 채움). **합주 `due`는 반복 종료 날짜라 남긴다** (V-2 23차). 서버는 계속 채워서 보내고 웹이 읽지 않게 먼저 바꾼 뒤, 저장된 필드를 지우는 스크립트는 B-14에서

- 사전 결정 (사용자, 2026-11-28)
  - 검증은 새로 들어오는 요청만. 목록 응답은 지금처럼 보내고 웹이 항목별로 거른다. `endTime: null` 합주(ISSUES P9)는 사용자가 실제 DB에서 지움
  - 팀 종류는 문자열이면 된다 (옛 종류 그대로, 새 운영 오픈 뒤 사용자가 DB에서 바꿈)
  - 합주 `type`은 **완전히 없앤다** (repeat·due로 충분). 새 코드(웹·서버)에서 흔적을 지우고, 저장된 값은 B-14에 서버를 내린 시간(1~2시간 괜찮음)에 지운다
  - 길이 제한은 웹 입력칸과 같은 값 (API를 직접 부르면 웹 제한에 안 걸리므로)
  - 시간대(D1)·`day`·`teamName`·팀 확인(B4)은 Claude 제안대로
- ✅ 결과 (2026-11-28): 커밋 일곱 (공유 패키지 → D1 → D3·B4 서버 → S5 → 웹 → `type` 지우기 스크립트 → 문서). 테스트 공유 5·서버 153 → 205·웹 235 → 230(응답 스키마 테스트 4개는 공유로 옮김). 상세는 `docs/MIGRATION.md`
  - `packages/shared`: `limits.ts`(팀명 20·팀원 12·셋리스트 200·날적이 200, 공지는 제한 없음), `request.ts`(요청 스키마), `response.ts`(웹에서 옮긴 응답 스키마). 웹 입력칸·서버 검사·웹 응답 검증이 같은 파일을 쓴다
  - S5: 라우트 안에서 `lib/validate.ts`로 검사 → 틀리면 400 `{ error: 'Invalid request', issues: [{ path, message }] }` (받은 값은 담지 않음). id 형식이 틀리면 DB에 묻지 않고 400 (이전: 500). 수정 API는 모든 칸을 받는다 (이전: 빠진 칸이 지워졌다). 본문이 틀리면 PIN을 확인하지 않는다. 변경 API의 PIN(확인용)은 그대로 403
  - D1: `lib/time.ts`(한국 날짜의 0시·한국 요일, UTC+9 고정 계산). 저장된 날짜 형식은 그대로 (`due`는 그날 UTC 0시, `nextDate`는 시작 시각)
  - D3: `teamName`·`day`는 서버가 채운다 (`day` = nextDate의 한국 요일). **처음 제안(웹이 `teamName`을 읽지 않게)과 다르게, 웹은 `teamName`·`day`를 계속 읽는다**: 서버가 채우면 어긋날 일이 없고, 옛 웹이 베타 기간에 이 둘을 읽고, 팀이 없는 옛 합주·활동 기록에도 이름이 필요해서. 그래서 지울 레거시 필드는 `type` 하나다. 합주 수정은 팀을 바꾸지 않는다 (웹도 못 바꾼다)
  - B4: 합주 잡기의 팀이 없으면 404 (마스터 PIN이어도). 웹의 저장 직전 팀 확인 요청은 없앴다
  - 데이터 변경 스크립트: `scripts/remove-ensemble-type.ts` (세어 보기 → `--apply`). 절차는 아래 B-14
  - 400 응답 형식: 지금 다른 오류와 같은 `{ error: 'Invalid request', issues }` 모양으로 두고 B-10에서 한 번에 통일 (사용자 결정 2026-11-28, 추천안 A)
  - B-10에 넘김: 400 응답 형식, 존재 확인 API(`GET /team/:id` 등)
  - B-11에 넘김: 컨테이너에 `TZ=Asia/Seoul`(로그를 사람이 볼 때용. 계산은 코드가 한국 시간으로 해서 없어도 맞다), 스크립트 모음에 `remove-ensemble-type.ts`

### B-9 팀 자동 삭제 상시 적용 + 정리 작업 (사용자 요청)

V-3 10차에 웹 쪽을 다 만들어 두고 `TEAM_DUE_ENABLED = false`로 꺼 둔 기능 (상세: `docs/archive/VIEW_REDESIGN_PLAN.md` "적용 예정: 팀 자동 삭제"). 이번에 켜는 것이 아니라 **꺼 두는 장치 자체를 없애고 늘 적용**한다.

- 서버
  - 팀 스키마에 `due` (합주 `due`와 같은 형식: `'YYYY-MM-DD'`, 계속 유지는 `'2099-12-31'`. B-8의 날짜 결정을 따름: 그날 UTC 0시로 저장, "오늘"은 `lib/time.ts`의 한국 날짜)
  - 팀 추가·수정 API가 `due`를 받고 검증(오늘 이후 날짜), 목록 응답에 포함. 검증은 `packages/shared/request.ts`의 `teamUpdateBodySchema`에 더한다 (B-8)
  - **정리 작업**: 매일 새벽(예: 04:00 KST) 서버가 직접 실행 + 서버 시작 때 한 번
    - 삭제 날짜가 지난 팀과 그 팀의 합주 삭제
    - 반복 종료 날짜가 지난 반복 합주, 날짜가 지난 일회성 합주 삭제 (지금은 목록에서 숨기기만 하고 DB에 남음, MIGRATION "남은 것")
    - 지운 내용은 활동 기록(B-7)에 "시스템" 동작으로 남김
    - 운영 첫 실행(B-14)은 무엇이 지워질지 먼저 세어 보고 확인받은 뒤 (지난 합주가 한꺼번에 지워진다)
- 웹
  - `src/features/teams/team-due.ts`의 `TEAM_DUE_ENABLED`와 그 분기를 모두 삭제 → 팀 추가·수정 Drawer에 "팀 자동 삭제" 칸이 늘 보이고 `due`를 늘 보냄
  - 읽는 쪽(팀 정보 "…까지", 합주 잡기의 매주 반복 제한)은 이미 켜져 있어 그대로
- 테스트
  - 서버: `due` 저장·검증(지난 날짜 거절)·목록 응답, 정리 작업(가짜 시각으로 어제 날짜 팀·합주가 지워지고 오늘 날짜는 남는지)
  - 웹: `teams.test`의 "아직 보내지 않는다"(`not.toHaveProperty('due')`)를 보낸 값 확인으로, 계속 유지·날짜 지정 두 경우, 수정 Drawer에서 `due` 바꾸기
  - 베타(B-13)에서 실제로 내일 날짜 팀을 만들어 다음 날 지워지는지 확인
- 기존 팀: `due`가 없으면 계속 유지로 본다 (데이터 변경 없음)

- ✅ 결과 (2026-11-28): 서버 `5b2252b`, 웹 `d2f5b09`. 테스트 서버 205 → 220, 웹 230 → 233. 상세는 `docs/MIGRATION.md`
  - 팀 `due`: 만들기·수정 모두 필수(웹이 늘 보냄), 오늘(한국 날짜)보다 앞이면 400. 수정은 저장된 날짜 그대로면 받는다 (정리 작업 전 새벽에 다른 칸만 고치는 경우). 오늘 날짜도 받는다 → 다음 날 04:00에 지워진다
  - 정리 작업 `src/jobs/cleanup.ts`: 기준은 `GET /ensembles`가 목록에서 빼는 것과 같다 (그래서 화면은 지우기 전후가 같다). `repeat`가 없는 이상한 문서는 건드리지 않는다. 지우는 사이 바뀐 문서는 건너뜀
  - 활동 기록: 새 동작 `team.expire`(지운 팀 + 그 팀 합주 전체)·`ensemble.expire`, 방문자·IP 없음. 관리자 화면에 "팀 자동 삭제"·"합주 자동 삭제", 방문자 칸은 "자동"
  - 켜기: `CLEANUP_ENABLED=true`일 때만 (기본 꺼짐). 서버 시작 때 한 번 + 매일 04:00 KST. 내 PC 서버(`dev:server`·`dev:server:sample`)는 늘 끈다 (운영 DB를 지우지 않게)
  - 손으로 돌리기: `scripts/cleanup.ts` (세어 보기: 지울 팀의 이름·날짜·합주 수, 합주 개수 → `--apply`)
  - 계획과 바뀐 것: **베타에서는 정리 작업이 돌지 않는다** (베타는 끔, 새 운영 서버는 B-14부터). 그래서 B-13의 "다음 날 지워지는지"는 `scripts/cleanup.ts` 세어 보기에 그 팀이 잡히는지로 확인하고, 실제 삭제는 B-14 첫 실행에서 본다 (아래 B-13·B-14)
  - B-11에 넘김: 운영 api 컨테이너만 `CLEANUP_ENABLED=true` (api-beta는 넣지 않음), 스크립트 모음에 `cleanup.ts`

### B-10 API 형태 정리 (웹 `src/api/` 함께)

- A1: 오류 응답 `{ error: { code, message } }`로 통일, 생성 201·삭제 204
- A2: `/teams/:id`처럼 복수형·경로 id로 (`PUT /team?id=` → `PUT /teams/:id`), 존재 확인 전용 API는 대상 조회로
- 웹은 `src/api/` 파일만 바꾸면 된다 (3단계에서 모아 둠). 같은 배포로 함께

- ✅ 결과 (2026-11-28): 서버 `bedeeda`, 웹 `7419b5f`. 테스트 서버 220 → 222, 웹 233 그대로. 상세는 `docs/MIGRATION.md`
  - 오류: 모두 `{ error: { code, message, issues? } }`. 코드 6개 (`INVALID_REQUEST` 400, `ADMIN_LOGIN_REQUIRED` 401, `WRONG_PIN` 403, `NOT_FOUND` 404, `TOO_MANY_PIN_ATTEMPTS` 429, `INTERNAL_ERROR` 500) — `packages/shared`의 `API_ERROR_CODES`·`apiErrorSchema`, 서버 `lib/errors.ts`
  - `middleware/errors.ts`: 없는 경로·깨진 JSON·던져진 오류를 JSON으로 (이전: Express 기본 HTML). 라우트의 try/catch를 지웠다 (Express 5가 async 오류를 넘겨 줌)
  - 주소: 팀·합주·날적이·공지 모두 `/복수형`·`/복수형/:id`. PIN 확인 `/teams/:id/check-pin`·`/notes/:id/check-pin`·`/notices/check-pin` (본문 `{ pin }`). 관리자(`/admin/…`)·`/visits`·`/health`는 그대로
  - 존재 확인 전용 API(true/false) → 대상 조회(`GET /teams/:id`가 그 문서, PIN 없음, 없으면 404)
  - 만들기 201 `{ id }`, 수정 200 `{ id }`, 삭제·마스터 PIN 바꾸기 204. 공지 삭제는 대상 확인을 PIN보다 먼저 (다른 삭제와 같게)
  - 웹은 상태 코드·헤더만 봐서 화면 동작은 그대로
  - **B-11에 넘김 (결정 필요)**: 옛 웹은 새 API와 맞지 않는다 (B-6부터 변경 요청에 PIN 본문, B-8 검증, B-10 주소). 그래서 계획의 "옮기는 동안 `:8081` → 새 api"를 해도 옛 웹이 동작하지 않는다. 추천: `:8081` 넘기기를 하지 않고, 전환 때 `semachi.net`이 새 웹을 주게 한다 (열어 둔 옛 탭은 새로 고치면 새 웹). 그러면 `CORS_ORIGINS`도 운영에는 필요 없다

### B-11 배포 준비물 (서버 없이 만들 수 있는 것 전부)

- `apps/server/Dockerfile`: Node LTS 이미지 + 운영 의존성 + 묶은 서버 파일. ARM·x86 둘 다 만들 수 있게 (서버 CPU를 모르므로)
- 웹: Actions에서 `pnpm build` → Caddy 이미지에 넣음 (운영·베타는 `VITE_API_URL`·`VITE_APP_ENV`만 다르게 두 번 빌드)
- `deploy/compose.yaml`(caddy·api·api-beta), `deploy/Caddyfile`:
  - `semachi.net` → 운영 웹, `/api/*` → api (앞의 `/api`를 떼고 전달)
  - `test.semachi.net` → 베타 웹 + 기본 인증, `/api/*` → api-beta
  - ~~옮기는 동안 `semachi.net:8081` → api~~ → B-10 결과: 옛 웹은 새 API와 맞지 않아 넘겨도 동작하지 않는다. 하지 않는 것을 추천 (사용자 확인)
  - 모든 응답에 `X-Robots-Tag: noindex, nofollow` (B-1)
  - api 환경변수: `CLEANUP_ENABLED=true` (운영 api만, B-9. api-beta는 넣지 않는다: 같은 DB라 두 번 돌거나 베타가 운영 데이터를 지운다), `TRUST_PROXY=1` (Caddy 뒤라 진짜 사용자 IP로 PIN 시도를 센다, B-5 S2. 안 정하면 모든 사용자가 한 IP로 세어져 서로 막힌다), `CORS_ORIGINS`는 `:8081` 넘기기를 하지 않으면 운영에 필요 없다 (B-5 S3, B-10 결과)
- `.github/workflows/deploy.yml`: `dev` 푸시 → Environment `beta`, `main` 푸시 → Environment `production`(원하면 사용자 승인). 순서: CI 통과 → 이미지 → GHCR → SSH로 서버에서 새 이미지 받아 다시 켜기 → `/health` 확인, 실패하면 이전 이미지로. 서버 정보(Secrets)가 없는 동안은 이미지 만들기까지만 돈다
- **CI에서 이미지 확인**: 만든 이미지를 Actions 안에서 MongoDB와 함께 띄워 `/health`·조회 API가 응답하는지 (서버 없이 배포물 검증)
- 베타 화면: `VITE_APP_ENV=beta`면 헤더에 "베타" 표시와 건의사항 링크
- **데이터 변경 스크립트 모음** (`apps/server/scripts/`): PIN 해시(`hash-pins.ts`, B-6), 합주 `type` 지우기(`remove-ensemble-type.ts`, B-8), 정리 작업 손으로 돌리기(`cleanup.ts`, B-9), 기존 `log.txt` 옮기기(B-7, 선택). 모두 "미리 세어 보기(dry run)" 모드부터. 운영 이미지에서 실행할 수 있게 넣거나, 서버에서 실행하는 방법을 절차서에
- 컨테이너 환경변수 `TZ=Asia/Seoul` (B-8 D1: 로그 시각을 사람이 볼 때. 날짜 계산은 코드가 한국 시간으로 한다)
- **전환 절차서** (`docs/DEPLOY_RUNBOOK.md`): B-12~B-14에서 할 일을 명령 단위로 (사용자가 따라 하는 문서, 되돌리기 포함)

- ✅ 결과 (2026-11-28). 테스트 웹 233 → 236 (서버 222 그대로). 상세는 `docs/MIGRATION.md`
  - 사용자 결정: `:8081` 넘기기를 하지 않는다 (추천안). 운영에 `CORS_ORIGINS` 없음
  - 이미지 두 가지 (저장소 루트에서 만든다, `.dockerignore`)
    - API `apps/server/Dockerfile`: 패키지 설치 단계 + Node 26 slim에 운영 의존성·소스. **묶지 않고 Node가 `.ts`를 바로 실행** (사전 결정 3 변경). root가 아닌 `node` 사용자, `TZ=Asia/Seoul`. 운영·베타가 같은 이미지(설정만 다름)
    - 웹 `apps/web/Dockerfile`: Vite 빌드 + 작은 Caddy(`apps/web/Caddyfile`: `/assets/*` 1년 캐시·없으면 404, 그 밖 no-cache, 없는 주소는 index.html → `/admin`). 운영·베타를 `VITE_APP_ENV`만 다르게 따로 만든다
    - ARM·x86 둘 다: 설치·빌드 단계는 만드는 컴퓨터의 CPU로 돌고(`--platform=$BUILDPLATFORM`, 서버 의존성에 CPU별 컴파일 패키지가 없다), 최종 단계는 복사만이라 에뮬레이션이 거의 없다
  - 서버 묶음 `deploy/`: `compose.yaml`(caddy + 운영 api·web(profile production) + 베타 api-beta·web-beta(profile beta) + 백업 도구 db-tools(profile tools)), `caddy/Caddyfile`(주소별 나누기, `/api` 떼고 넘기기, `X-Robots-Tag`, 압축, 베타 기본 인증), `deploy.sh`(한쪽만 새 이미지 → healthy까지 기다림 → 실패하면 이전 이미지), `backup.sh`(mongodump), `*.env.example`(비밀값 틀)
    - 웹을 Caddy 이미지에 넣지 않고 쪽마다 웹 컨테이너를 둔 이유: 베타를 배포해도 운영 웹이 바뀌지 않게
    - api 환경변수는 compose에 고정: `APP_ENV`, `TZ`, `TRUST_PROXY=1`, `CLEANUP_ENABLED`(운영 api만 true). 비밀값(`MONGO_DB`·`MASTER_PIN`·`PIN_HASH`)은 서버의 `production.env`·`beta.env`
  - `.github/workflows/deploy.yml`: `dev`·`main` 푸시 → ① `ci.yml` 그대로(재사용) ② 이미지(ARM·x86)를 GHCR에 (`semachi-api:<커밋>`, `semachi-web:<beta|production>-<커밋>`) ③ SSH로 `deploy.sh`. ③은 저장소 변수 `DEPLOY_BETA`·`DEPLOY_PRODUCTION`이 `true`일 때만 (그 전엔 ②까지). 서버가 GHCR에서 받을 때는 그 실행의 토큰을 잠깐 쓴다 (따로 둘 토큰 없음). 되돌리기는 이전 실행의 "서버에 배포" Re-run
  - `ci.yml`: 작업 "이미지 확인" 추가 — 이미지 셋을 만들어 `deploy/compose.yaml` + 빈 MongoDB로 띄우고 `deploy/smoke/run.sh`로 주소 나누기·`/admin`·캐시·noindex 헤더·베타 인증·베타 표시를 확인 (서버 없이 배포물 검증). `dev`·`main` 푸시는 deploy.yml이 불러서 돌린다 (두 번 돌지 않게)
  - 웹: API 주소 `https://semachi.net:8081` → 같은 주소의 `/api` (`env/.env`). `pnpm dev`는 Vite 개발 서버가 `/api`를 `https://semachi.net`으로 넘긴다(운영 전환 뒤부터 동작). 테스트 주소는 `env/.env.test`. 베타 빌드면 헤더에 "베타"
  - 확인한 것 (이 PC에 Docker가 없어 이미지 자체는 CI가 처음 만든다): Dockerfile과 같은 설치(운영 의존성만)를 임시 폴더에서 재현해 서버를 켜고 `/health`·`/teams`·`POST /visits` 응답, compose의 healthcheck 명령, 웹 운영·베타 빌드의 `/api`·"베타" 유무, 셸 스크립트 문법
  - 계획과 바뀐 것: Docker 설치를 B-13에서 B-12로 (백업 `backup.sh`가 Docker의 `mongo:8` 이미지를 쓴다. 기존 서비스에는 영향 없음). `/admin` 추가 기본 인증은 넣지 않았다 (마스터 PIN + 시도 제한으로 충분하고, 웹의 API 요청에도 인증을 맞춰야 해 복잡. 원하면 Caddyfile에 몇 줄). 기존 `log.txt` 옮기기 스크립트는 만들지 않음 (B-7 결정)
  - B-12에서 정할 것: 80·443을 지금 누가 쓰는지·semachi.net이 어디를 가리키는지·로드 밸런서 유무에 따라 베타 방식(절차서 "갈리는 것")

## 서버에 들어갈 수 있게 된 뒤

### B-12 서버 조사·백업 (OCI 계정·DB 접근을 받은 뒤)

명령 단위 순서는 `docs/DEPLOY_RUNBOOK.md` "B-12". 지금 아는 것 (사용자, 2026-11-28): 서버 SSH 접속 가능, MongoDB는 Atlas 웹 화면으로 접속 가능, 포트 포워딩·로드 밸런싱은 되어 있지만 어떻게인지 모름(필요하면 처음부터 다시 해도 됨), CI/CD·Docker 없음.

조사 결과 (2026-11-28 ✅):
- 서버: Ubuntu, `x86_64`, Node 22.14(옛 서버용. 새 서버는 이미지 안의 Node 26이라 올리지 않는다), 시간대 Asia/Seoul, Docker 없음
- 포트 (`ss -tlnp`): 80·443 = **nginx**, 8081 = `node /home/ubuntu/smch3/cookie_back.js`(옛 API), 8080 = `node /home/ubuntu/smch3/index-prod.js`(무엇인지 확인 중, 웹일 가능성), 22 = sshd. 둘 다 **root의 pm2 v6.0.5**(`/root/.pm2`, 2026-09-01부터)가 켜고 있다(2026-11-18 재시작). 재부팅 때 pm2·nginx가 다시 켜질 가능성이 크다 → 전환 때 "멈춤"과 함께 "부팅 때 켜지 않기"(nginx `systemctl disable`, pm2 `delete`+`save`). pm2 목록(`sudo pm2 list`): `cookie_back`(online, 8081) · `index-prod`(online, 8080) · `back`(stopped, 더 옛 API로 보임). 새 구조의 재부팅 대비는 Docker(부팅 때 켜짐) + compose `restart: unless-stopped` (사용자 요청 2026-11-28)
- nginx (`/etc/nginx/sites-available/default`, sites-enabled에는 그 바로가기): 80 → https로 301, 443(`semachi.net`·`www.semachi.net`, 인증서 `/etc/letsencrypt/live/semachi.net/`) → 모두 `localhost:8080`(= `index-prod.js`, 옛 웹). 그래서 semachi.net은 이 서버를 가리킨다고 본다. 새 Caddyfile에 www → semachi.net 301 추가
- **베타 기간의 80·443 (사용자 결정 A, 2026-11-28)**: B-13 시작 때 Caddy가 nginx 자리를 맡는다. `semachi.net`은 베타 기간 동안 Caddy → 옛 웹(호스트 8080, `caddy.env`의 `PROD_WEB_UPSTREAM`), `test.semachi.net` → 베타. nginx는 끄고 부팅에서도 뺀다. 전환(B-14)은 그 줄만 지우면 새 웹. 고른 이유: 입구 교체(인증서·Caddy)를 전환 전에 운영에서 검증, 전환 날 바뀌는 것이 적다. B안(nginx 앞 그대로 + 베타만 뒤에)은 nginx·certbot 설정이 따로 들고 전환 날 입구를 처음 바꾼다
  - 그래서 생긴 것: 웹이 꺼져 있을 때 "점검 중" 안내(Caddy `handle_errors`, 전환 중), compose의 `host.docker.internal`. 확인할 것: 옛 API(8081)가 읽는 인증서 만료일과 갱신 방식(nginx를 끄면 certbot의 nginx 방식 갱신이 멈춘다), 서버 방화벽이 컨테이너 → 호스트 8080을 막지 않는지
- DNS: `semachi.net` → 서버 IP (SSH 주소와 같음, 확정). **DNS는 AWS Route 53** (네임서버 `awsdns`). 베타 주소 레코드는 Route 53에서 만든다 → AWS 계정 접근 필요
- AWS에 들어갈 수 없음 → **베타 주소는 무료 주소 `test.158-180-85-102.sslip.io`** (사용자 결정 2026-11-28. sslip.io는 이름 안의 IP를 그대로 답하는 공개 DNS라 설정이 필요 없다). 서버 `caddy.env`의 `BETA_SITE`, GitHub 변수 `BETA_URL`. 저장소 기본값은 그대로 `test.semachi.net`(Route 53에 들어갈 수 있게 되면 그쪽으로)
- 한 일: 스왑 2G, Docker 29.10 설치(부팅 때 켜짐), `/srv/semachi` 준비(설정 파일 셋, 값은 옛 `.env`에서 화면에 띄우지 않고 옮김), **첫 DB 백업** `backups/semachi-20261128-201530.gz`(12K)
- Atlas: **FREE(M0) → Atlas 자동 백업 없음** (backup.sh가 유일한 백업). Network Access에 서버 IP와 함께 `0.0.0.0/0`(어디서나) → 비밀번호 노출과 겹쳐 위험 → **사용자가 지움** (2026-11-28, 서버 IP는 남김)
- 백업 내용 (`mongorestore --dryRun`): 서비스 데이터는 **`test` DB** (MONGO_DB 주소에 DB 이름이 없어 기본값) — teams·ensembles·notes·notices + 새 서버의 activities·settings. 그 밖에 **`semachi` DB의 ensembles** (지금 쓰지 않는 옛 데이터로 보임, 전환 뒤 확인·정리 대상)
- **B-13 진행 (2026-11-28)**: GitHub Environments(beta·production)·Secrets·Variables(`BETA_URL`·`DEPLOY_BETA=true`) 입력 완료. nginx → Caddy 교체 ✅ (몇 초 끊김, 인증서 셋 — semachi.net·www·test.158-180-85-102.sslip.io — 바로 발급. 처음의 `default.json: no such file`은 ACME 계정을 처음 만들 때의 정상 메시지)
- **첫 베타 배포 성공** (2026-11-28, `dev` 푸시 → `3dfdc14`, api-beta·web-beta healthy). 베타 기본 인증은 끌 수 있게 (`caddy.env`의 `BETA_AUTH=no-auth`, 사용자 요청: 테스터에게 아이디·암호를 알리기 번거롭다. 베타도 같은 데이터·PIN 확인이라 운영보다 더 열리지 않는다. 기본은 켬)
- GitHub: 저장소 주인이 `ourozone`이라 사용자는 Environments·Secrets·Variables를 만들 수 없다 → 주인이 대신 입력 (사용자 결정 2026-11-28, 배포 키는 파일로 건네고 입력 뒤 지움). `DEPLOY_BETA=true`·`BETA_URL`도 함께, `DEPLOY_PRODUCTION`은 B-14에 다시 부탁
- 메모리 956Mi(남은 약 460Mi), **스왑 없음**, 디스크 45G 중 37G 남음 → 컨테이너 5개 + 베타 기간의 옛 pm2 둘이면 빠듯해 **스왑 2G를 만든다** (절차서 B-12)
- 서버 방화벽 (`iptables -S INPUT`): 기본 ACCEPT, 22·80·443·8081 허용 줄, 막는 규칙 없음 → Caddy 컨테이너 → 호스트 8080 열림, 할 일 없음
- 인증서 (O3 그대로): 파일 `/etc/letsencrypt/live/semachi.net/`은 **2027-02-25**까지 (11월 말에 자동 갱신됨). 그런데 옛 API(8081)는 켤 때(11-18) 읽은 **옛 인증서를 써서 2026-12-27 10:43 KST에 만료** → 2026-11-28 사용자가 `sudo pm2 restart cookie_back` ✅ (8081도 이제 2027-02-25까지). A안으로 nginx를 끄면 certbot 갱신(nginx 방식으로 보임)이 멈추므로, 옛 API는 파일 만료일(2027-02-25) 전까지 운영 전환을 마쳐야 한다. 새 구조는 Caddy가 인증서를 받아 해당 없음
- 베타 주소 이름은 `test` (사용자 결정, 처음은 `beta`). 바깥 주소만 바꾸고 서버 안의 이름(`api-beta`·`beta.env`·`APP_ENV=beta`·헤더 "베타" 표시)은 그대로 (바꾸면 코드·배포 파일 수십 곳이라 비용 대비 이득이 없다)
- 폴더: `/home/ubuntu/smch3` 하나 (소스 없이 빌드 결과·`.env`·로그 파일)
- OCI 콘솔: **들어갈 수 없음** (비밀번호 재설정 메일이 오지 않음). 80·443·8081은 지금 서비스 중이라 바깥 방화벽에서 이미 열려 있다 → 새 구조(80·443만)는 콘솔 없이 갈 수 있다. 서버 복구 등을 위해 계정 복구는 따로 계속
- DB: MongoDB Atlas (`mongodb+srv`). 사용자는 Atlas 웹 화면에 들어갈 수 있음
- ⚠ DB 접속 비밀번호가 채팅에 노출됨 (2026-11-28) → **B-14 전환 때 Atlas에서 DB 사용자 비밀번호를 바꾸고** 새 `production.env`·`beta.env`에만 넣는다 (옛 서버는 그때 멈추므로 함께 바꿀 필요 없음)

서버에서 확인할 것 (값은 기록하지 않고 "있음/없음·버전"만):
- OCI 콘솔: 인스턴스 Shape(CPU·메모리), Load Balancer 유무와 Listener, Security List의 열린 포트
- Atlas: 클러스터 등급(M0면 Atlas 자동 백업 없음), Network Access에 서버 IP
- 서버: CPU 종류(`uname -m`: `aarch64`면 ARM), OS, 남은 디스크·메모리
- 지금 실행 방식: 무엇이 `api.js`를 켜고 있는지 (`ps`, `pm2`, `systemctl`, `crontab`)
- 버전: `node -v`, 실행 폴더의 express·mongoose 버전
- 시간대: `timedatectl` (D1)
- 인증서: `/etc/letsencrypt/` 갱신 설정(certbot 타이머)
- DB: `.env`의 `MONGO_DB`가 가리키는 곳(같은 서버인지 Atlas인지). 값은 출력하지 않는다
- 웹: `semachi.net`(443)을 누가 서비스하는지 (nginx·Apache·다른 호스팅)
- 도메인: `semachi.net`의 DNS를 어디서 관리하는지 (`test.semachi.net`을 만들 수 있는지)
- 열린 포트: 서버 방화벽과 OCI 콘솔의 Security List(80·443·8081)
- 로그 파일 `log.txt` 위치·크기 (보관)
- Docker 설치 여부

그 다음:
- **DB 백업** (`mongodump`) → 백업 파일을 서버 밖에도 한 부
- 조사 결과가 예상과 다르면 B-11 배포 준비물·절차서를 고친다
- 실제 데이터로 데이터 변경 스크립트를 "미리 세어 보기" 모드로 돌려 본다 (DB를 바꾸지 않음)

### B-13 베타 배포 + 테스터 확인

- 배포용 SSH 키, GitHub Environments·Secrets·Variables(`DEPLOY_BETA`), DNS(`test.semachi.net`), 방화벽 (`docs/DEPLOY_RUNBOOK.md` "B-13". Docker는 B-12에서 설치)
- 베타는 운영과 같은 DB를 쓴다. 데이터 변경 스크립트는 실행하지 않는다 (옛 운영 서버가 아직 같은 DB를 쓰므로, B-14에서)
- 베타 테스터에게 "실제 데이터라 지우면 진짜 지워진다"고 알린다
- `dev` 푸시 → 베타 자동 배포 → 사용자·베타 테스터가 전체 기능 확인. 팀 자동 삭제는 베타에서 실제로 지워지지 않으므로(정리 작업은 운영에서만, B-9) 오늘 날짜로 시험 팀을 만들고 다음 날 `scripts/cleanup.ts`(세어 보기)에 그 팀이 잡히는지 본 뒤, 그 팀은 직접 지운다
- 이 기간에 나온 문제는 고쳐서 다시 `dev`로 (`dev`에서 직접 작업, 사용자 결정 2026-11-30)
- 테스터 의견 반영 기록은 `docs/MIGRATION.md` "B-13 베타 의견"

### B-14 운영 첫 배포 (전환)

- 정한 시간에 (사용자가 적은 시간대), `docs/DEPLOY_RUNBOOK.md` 순서대로:
  - (B-11) 절차서의 순서는 아래와 조금 다르다: 옛 서버를 먼저 멈춘 뒤 스크립트를 이미 켜 둔 베타 api 이미지로 돌리고(`docker compose run --rm api-beta node scripts/…`), 그다음 운영 배포. 정리 작업은 운영 api가 켜질 때 처음 돈다
  1. 운영 DB 백업
  2. 새 컨테이너를 켜서 `/health` 확인 (아직 기존 `api.js`가 서비스 중)
  3. 데이터 변경 스크립트 실행 (확인 후). 서비스를 내린 시간에 (사용자 결정: 1~2시간 괜찮음)
     - PIN: 새 서버를 `PIN_HASH=true`로 켜고 `node scripts/hash-pins.ts`(세어 보기) → `--apply` (B-6. 되돌릴 수 없음, 옛 서버는 이 뒤로 PIN 확인이 모두 틀린다)
     - 합주 `type` (B-8 D3, 사용자 결정): `node scripts/remove-ensemble-type.ts`(세어 보기: 전체·type 있음·repeat와 어긋남 개수) → 확인 → `--apply`(type만 지움, 다른 필드 그대로) → 한 번 더 세어 보기로 type 있음 0 확인. 되돌리기는 1의 백업. 옛 서버·옛 웹·새 서버 모두 type을 읽지 않아 화면은 그대로다
  4. 기존 `api.js`·기존 웹 서버 중지 → Caddy로 전환 → 화면 확인
  5. 문제가 있으면 절차서의 되돌리기 (기존 실행을 다시 켜고 백업 복원)
- 이때 `ui3.0`(새 화면)·`api3.0`이 `main`에 처음 들어간다 → 첫 운영 자동 배포가 곧 새 화면 공개
- 마스터 PIN 바꾸기 (S2, 사용자 작업): 관리자 화면(B-7)에서. 웹의 PIN 칸이 숫자 4자리라 4자리 그대로다 (더 길게 하려면 웹의 마스터 PIN 칸부터 바꿔야 함)
- 정리 작업 첫 실행 (B-9, 사용자 확인): ① `node --env-file=<운영 .env> scripts/cleanup.ts`로 세어 보기 (지울 팀 이름·날짜, 지난 합주 개수. 그동안 숨기기만 했던 지난 합주가 한꺼번에 잡힌다) → ② 확인 → ③ `--apply` 또는 운영 api를 `CLEANUP_ENABLED=true`로 켜면 시작하며 한 번 돈다 → ④ 관리자 화면 활동 기록의 "자동 삭제"로 확인. 되돌리기는 1의 백업

- **결과 (2026-12-02 ✅)**: 절차서 순서대로, 서비스 중단 약 1시간
  1. 백업 `backups/semachi-20261202-102124.gz` (20K: `test` DB 팀 37·합주 111·날적이 4·공지 2·활동 기록 155, `settings` 0) → 내 PC 문서 폴더에 한 부
  2. 옛 서버 멈춤 (`sudo pm2 stop cookie_back index-prod`, `back`은 원래 stopped) → `semachi.net` "점검 중" 안내 확인
  2-1. DB 비밀번호 바꾸기: **미룸** (Atlas 담당자 부재). 할 때는 절차서 B-14 "남은 일"
  3. `api-beta` 멈춤
  4. 합주 `type` 삭제: 세어 보기 전체 111·type 있음 111·어긋남 0 → `--apply` 111개 → 다시 세어 보기 type 있음 0
  5. PIN 해시: **하지 않음 (사용자 결정)**. 팀·합주 PIN은 보안 중요도가 높지 않아 평문으로 둔다 (잊은 PIN을 관리자가 찾아 줄 수도 있다). 새 PIN도 같은 규칙으로 `production.env`의 `PIN_HASH=false` (`beta.env`는 원래 false). `scripts/hash-pins.ts`·`PIN_HASH`는 코드에 남긴다 (나중에 켜려면 백업 → 세어 보기 → `--apply` → `PIN_HASH=true`)
  6. 정리 작업 세어 보기: 팀 0·반복 합주 0·**지난 일회성 합주 92개** (옛 서버는 지우지 않아 쌓였다. 옛·새 서버 모두 목록에서 빼서 화면에는 이미 안 보임) → 사용자 확인
  7. `caddy.env`의 `PROD_WEB_UPSTREAM` 줄 삭제 (`caddy.env.bak` 남김)
  8. `git push origin dev:main` (fast-forward, `aab7472`) → Actions 검사·이미지·서버 배포 모두 통과. 운영 api가 켜지며 정리 작업이 일회성 합주 92개 삭제
  9. 확인 (사용자): api·web healthy, `semachi.net` 새 화면·팀·합주, 관리자 화면 "합주 자동 삭제" 기록
  10. 베타 PIN 해시: 해당 없음 (5를 하지 않음). 베타 api는 **꺼 둔 채** (사용자 결정, 필요할 때 켠다. `dev` 푸시로 베타를 배포하면 다시 켜진다)
- 남은 일: 8-1 옛 pm2 목록 정리 (하루 뒤), 8-2 재부팅 확인 (선택), DB 비밀번호 바꾸기 (Atlas 접근이 되면), `caddy.env.bak` 지우기 → 절차서 B-14 "남은 일"

### B-15 마무리

- `BACKEND_SUGGESTIONS.md`·ISSUES의 B 항목 상태, MIGRATION, `CLAUDE.md`(서버 작업 규칙), 운영 안내(배포 확인·되돌리기·로그 보기·백업·베타 운영)
- 옛 `:8081` 주소 정리 (한동안 뒤)
- `docs/LEARNING_NOTES.md` 정리

## OCI 작업 안내 (계정을 받은 뒤 채운다)

> 명령 단위는 `docs/DEPLOY_RUNBOOK.md` (B-11). 실제로 할 때는 B-12 조사 결과를 보고 하나씩 다시 안내한다 (안내 방식 참고).

1. **접속**: OCI 콘솔에서 인스턴스(서버) 찾기 → 공인 IP, 접속 사용자(`ubuntu`/`opc`), SSH 키 확인 → 내 PC에서 `ssh`로 접속
2. **조사**: B-12 목록
3. **백업**: `mongodump` → 서버 밖에도 보관
4. **Docker 설치**: 서버 OS에 맞는 공식 방법 (`docker`, `docker compose`). B-12에서 (백업에 쓴다)
5. **배포용 키**: GitHub Actions가 접속할 전용 SSH 키 만들기 → 공개키는 서버에, 비밀키는 GitHub Environment Secrets에. 서버 주소·사용자도 Secrets로
6. **서버 폴더**: `/srv/semachi/` 아래 `compose.yaml`·`caddy/Caddyfile`·`deploy.sh`·`backup.sh`(배포가 복사) + `production.env`·`beta.env`·`caddy.env`(사용자가 만듦, 기존 `.env`의 값을 옮김)
7. **방화벽**: OCI Security List와 서버 방화벽에서 80·443 열기 (Caddy 인증서 발급에 80 필요), 8081은 옮기는 동안만, 베타를 포트로 하면 8443
8. **DNS**: `test.semachi.net` A 레코드를 서버 IP로 (관리하는 곳에서)
9. **베타 → 운영 전환**: B-13·B-14
10. **확인 후**: GitHub에서 `main`·`dev` 보호 규칙, Environments 설정, 자동 배포를 한 번 일부러 돌려 보기

## 멈추고 보고할 조건

- B-2 테스트가 B-3 이후 깨진다 (나누기·버전 올리기가 동작을 바꿨다는 뜻)
- 웹 테스트가 B-1 이후 깨진다 (옮기기가 무언가를 바꿨다는 뜻)
- 서버의 실제 데이터가 테스트의 가정과 다르다 (예: 스키마에 없는 필드, 형식이 다른 날짜)
- 기존 데이터를 바꾸는 작업(PIN 해시, 필드 제거, 날짜 형식, 정리 작업의 첫 실행) 직전 — 항상 확인받는다
- 서버에서 지금 서비스를 멈춰야 하는 작업 직전 — 시간과 되돌리기 방법을 먼저 안내
- 비밀값을 화면·로그·커밋에 내보내야만 진행할 수 있는 경우 (그렇게 하지 않고 보고)

## 작업마다 갱신할 문서

| 문서 | 무엇을 |
|---|---|
| 이 문서 | 단계 ✅, 사전 결정 확정 내용, B-12 조사 결과, 바뀐 계획 |
| `docs/LEARNING_NOTES.md` | 이번 단계에서 배운 것 (B-1부터) |
| `docs/MIGRATION.md` | 작업 로그 (지금 → 바꾼 후, 검증 결과) |
| `docs/ISSUES.md` | B 항목 상태. 새로 발견한 서버 문제는 B5부터 |
| `docs/archive/BACKEND_SUGGESTIONS.md` | 처리한 S·D·A·O·T 항목 표시 |
| `CLAUDE.md` | 작업 규칙·명령어·경로 (B-1에서 모노레포 경로로) |

## 공통 검증 (작업마다)

- 웹: 타입 검사·테스트·린트·포맷·빌드 (B-1 이후 루트 명령 하나로)
- 서버(B-2부터): 타입 검사·테스트
- 실제 서버·DB에는 테스트를 보내지 않는다. 서버 데이터를 확인할 때는 값을 출력하지 않는다 (PIN 등)
- 운영에는 B-13 베타 확인을 마친 뒤 한 번에 올린다
