# meetflow

AI 회의 녹음 · 전사 · 화자분리 · 회의록 자동 정리 서비스

**Stack**: React + TypeScript + Vite / NestJS + Prisma + PostgreSQL + Redis + BullMQ + MinIO

---

## 빠른 시작

### 비개발자 (Docker Desktop만 있으면 됩니다)

1. [Docker Desktop](https://www.docker.com/products/docker-desktop/) 설치 및 실행
2. **`start.bat`** 더블클릭
3. 브라우저가 자동으로 열립니다 → http://localhost:3030

종료할 때는 **`stop.bat`** 더블클릭.

> 첫 실행 시 이미지 빌드로 3~5분 소요됩니다. 이후 실행은 빠릅니다.

---

### 개발자 (로컬 Node.js 환경)

**사전 요구사항**: Node.js 20 LTS, pnpm 9

```bash
# 1. 인프라 실행 (PostgreSQL · Redis · MinIO)
docker compose -f infra/compose/docker-compose.yml up -d

# 2. 의존성 설치
pnpm install

# 3. .env 생성 (최초 1회)
cp .env.example .env

# 4. DB 마이그레이션
pnpm --filter @meetflow/api exec prisma migrate deploy

# 5. 개발 서버 실행 (api · worker · web 동시)
pnpm dev
```

또는 `dev-start.bat` 실행 — 위 과정을 자동으로 처리합니다.

#### 포트 안내

| 서비스    | 주소                  |
|-----------|-----------------------|
| Web       | http://localhost:3030 |
| API       | http://localhost:4030 |
| MinIO UI  | http://localhost:9101 |

MinIO 로그인: `meetflow-local` / `meetflow-local-secret-change-me`

---

## Prisma 명령어

> `npx prisma` 대신 아래 명령어를 사용하세요.  
> 전역에 설치된 Prisma 버전(v7+)과 프로젝트 버전(v5)이 충돌합니다.

```bash
# 클라이언트 코드 재생성
pnpm --filter @meetflow/api exec prisma generate

# 마이그레이션 상태 확인
pnpm --filter @meetflow/api exec prisma migrate status

# 마이그레이션 적용
pnpm --filter @meetflow/api exec prisma migrate deploy

# Prisma Studio (DB GUI)
pnpm --filter @meetflow/api exec prisma studio
```

---

## 기타 명령어

```bash
pnpm smoke       # API 스모크 테스트
pnpm lint        # 전체 패키지 lint
pnpm typecheck   # tsc --noEmit
pnpm test        # 전체 테스트
```
