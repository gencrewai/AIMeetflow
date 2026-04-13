---

### 6.10 회의 목록 (/meetings)

- **목적**: 전체 회의 검색·필터·목록 조회
- **대상 사용자**: Member, Owner
- **호출 기능**: F017

#### 6.10.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| search_keyword | Search Input | string | N | — | — | 제목·트랜스크립트·회의록 본문 전문검색 |
| filter_status | Multi-select Dropdown | enum[] | N | 전체 | — | created, recording, processing, transcribed, summarized, confirmed, archived |
| filter_date_range | Date Range Picker | { from, to } | N | 최근 30일 | from ≤ to | 회의 일시 범위 |
| filter_participant | Tag Input | string[] | N | — | — | 참석자 이름으로 필터 |
| sort_by | Dropdown | enum | N | "created_at:desc" | — | 최신순, 오래된순, 제목순 |
| meeting_list | Table / Card List | Meeting[] | — | — | — | 제목, 날짜, 상태배지, 참석자, 녹음길이 |
| pagination | Pagination | — | — | page=1, size=20 | — | 페이지네이션 |
| btn_new_meeting | Button (Primary) | — | — | — | — | /meetings/new 이동 |
| empty_state | Illustration + Text | — | — | — | — | 검색 결과 없음 안내 |

#### 6.10.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | 인증 완료 | 기본 필터(최근 30일)로 목록 로딩 | 목록 렌더링 | 에러 토스트 | E001, E006 |
| search_keyword 입력 (debounce 300ms) | — | 목록 재조회, 매칭 텍스트 하이라이트 | — | — | — |
| 필터 변경 | — | URL 쿼리파라미터 반영 + 목록 재조회 | — | — | — |
| 회의 행 클릭 | — | /meetings/:id 이동 | — | — | — |
| pagination 변경 | — | 해당 페이지 로딩 | — | — | — |

#### 6.10.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/workspaces/:wsId/meetings | GET | ?q=&status=&from=&to=&participant=&sort=&page=&size= | { meetings: Meeting[], total, page, size } | Member+ | E001, E002, E006 |

---

### 6.11 프로필 설정 (/settings/profile)

- **목적**: 개인 정보 수정, 비밀번호 변경, 알림 설정
- **대상 사용자**: Member, Owner
- **호출 기능**: (프로필 관련 - Feature Tree에 미포함, 공통 기능)

#### 6.11.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| avatar | Image Upload | file | N | 기본 아바타 | jpg/png, 최대 2MB | 프로필 사진 |
| name | Text Input | string | Y | 현재 이름 | 2~50자 | — |
| email | Email Input (읽기전용) | string | — | 현재 이메일 | — | 변경 불가 (OAuth 연동 시) |
| current_password | Password Input | string | Y(변경 시) | — | — | 비밀번호 변경 섹션 |
| new_password | Password Input | string | Y(변경 시) | — | 8자 이상, 영문+숫자+특수문자 | — |
| new_password_confirm | Password Input | string | Y(변경 시) | — | new_password와 일치 | — |
| notification_email | Toggle | boolean | N | true | — | 이메일 알림 수신 |
| notification_meeting_complete | Toggle | boolean | N | true | — | 회의록 생성 완료 알림 |
| btn_save_profile | Button (Primary) | — | — | — | — | 프로필 저장 |
| btn_change_password | Button (Secondary) | — | — | — | — | 비밀번호 변경 |
| btn_delete_account | Button (Danger) | — | — | — | — | 계정 탈퇴 |

#### 6.11.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| btn_save_profile 클릭 | name 변경 | 로딩 → 성공 토스트 | "프로필이 저장되었습니다" | 유효성 에러 인라인 | E004, E006 |
| btn_change_password 클릭 | 3개 필드 입력 | 로딩 | "비밀번호가 변경되었습니다" | "현재 비밀번호가 일치하지 않습니다" | E001, E004 |
| btn_delete_account 클릭 | — | 2단계 확인 모달: 비밀번호 재입력 → "모든 데이터가 삭제됩니다" 경고 | 로그아웃 + / 이동 | — | E001, E006 |

#### 6.11.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/user/profile | GET | — | { user: User } | Member+ | E001 |
| /api/user/profile | PATCH | { name?, avatar? } | { user: User } | Member+ | E001, E004 |
| /api/user/password | PUT | { current_password, new_password } | { success: true } | Member+ | E001, E004 |
| /api/user/avatar | POST (multipart) | file | { avatar_url } | Member+ | E001, E004 |
| /api/user/account | DELETE | { password } | { success: true } | Member+ | E001 |

---

### 6.12 워크스페이스 설정 (/settings/workspace)

- **목적**: 워크스페이스 정보 수정, 멤버 초대·관리·역할 변경
- **대상 사용자**: Owner
- **호출 기능**: F003, F004, F005

#### 6.12.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| workspace_name | Text Input | string | Y | 현재 이름 | 2~50자 | 워크스페이스 이름 |
| workspace_slug | Text Input | string | Y | 현재 slug | 영문소문자+숫자+하이픈, 3~30자 | URL용 식별자 |
| btn_save_workspace | Button (Primary) | — | — | — | — | 워크스페이스 정보 저장 |
| member_list | Table | WorkspaceMember[] | — | — | — | 이름, 이메일, 역할, 가입일, 상태 |
| invite_email | Email Input | string | Y(초대 시) | — | 이메일 형식 | — |
| invite_role | Dropdown | enum | Y(초대 시) | "member" | member/owner | — |
| btn_invite | Button | — | — | — | — | 초대 이메일 발송 |
| btn_change_role | Dropdown (인라인) | enum | — | 현재 역할 | — | 멤버 역할 변경 |
| btn_remove_member | Icon Button (Danger) | — | — | — | — | 멤버 제거 |
| btn_delete_workspace | Button (Danger) | — | — | — | — | 워크스페이스 삭제 |

#### 6.12.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| btn_save_workspace 클릭 | 필드 유효 | 저장 완료 토스트 | — | slug 중복 에러 | E004, E005 |
| btn_invite 클릭 | 이메일 유효 | 로딩 → "초대 이메일을 발송했습니다" | 멤버 리스트에 pending 상태 추가 | 이미 멤버인 경우 에러 | E004, E005, E006 |
| btn_change_role 변경 | Owner 권한 | 즉시 반영, 확인 토스트 | — | 자기 자신 역할 변경 불가 | E002, E004 |
| btn_remove_member 클릭 | Owner 권한 | 확인 모달 → 제거 | 멤버 리스트에서 제거 | 자기 자신 제거 불가 | E002 |
| btn_delete_workspace 클릭 | Owner 권한 | 2단계 확인: 워크스페이스명 입력 확인 + "모든 회의 데이터가 삭제됩니다" 경고 | /dashboard 이동 | — | E006 |

#### 6.12.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/workspaces/:wsId | GET | — | { workspace: Workspace, members: WorkspaceMember[] } | Owner | E001, E002 |
| /api/workspaces/:wsId | PATCH | { name?, slug? } | { workspace: Workspace } | Owner | E001, E002, E004, E005 |
| /api/workspaces/:wsId/members/invite | POST | { email, role } | { member: WorkspaceMember, invitation_sent: true } | Owner | E001, E002, E004, E005 |
| /api/workspaces/:wsId/members/:memberId/role | PATCH | { role } | { member: WorkspaceMember } | Owner | E001, E002, E004 |
| /api/workspaces/:wsId/members/:memberId | DELETE | — | { success: true } | Owner | E001, E002 |
| /api/workspaces/:wsId | DELETE | { confirm_name } | { success: true } | Owner | E001, E002 |

---

### 6.13 플랜·결제 (/settings/billing)

- **목적**: 구독 플랜 확인·변경, 결제 내역 조회
- **대상 사용자**: Owner
- **호출 기능**: F019, F020

#### 6.13.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| current_plan | Card (Highlighted) | — | — | — | — | 현재 플랜명, 가격, 기간 표시 |
| plan_comparison | Card Grid | Plan[] | — | — | — | Free vs Pro 기능 비교 |
| btn_upgrade | Button (Primary) | — | — | — | Free 플랜일 때 | Stripe Checkout 호출 |
| btn_downgrade | Button (Secondary) | — | — | — | Pro 플랜일 때 | 다운그레이드 확인 모달 |
| btn_cancel_subscription | Button (Danger) | — | — | — | 유료 구독 중 | 구독 취소 |
| usage_stats | Stat Cards | — | — | — | — | 이번 달 사용량 (녹음 시간, 회의 수, 저장 용량) |
| usage_chart | Bar/Line Chart | — | — | — | — | 최근 6개월 사용량 추이 |
| payment_history | Table | PaymentRecord[] | — | — | — | 결제 일시, 금액, 상태, 영수증 링크 |
| payment_method | Card Info | — | — | — | — | 등록된 카드 정보 (마스킹) |
| btn_update_payment | Button | — | — | — | — | Stripe 결제수단 변경 |

#### 6.13.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Owner 권한 | 현재 플랜 + 사용량 + 결제 내역 로딩 | — | — | E001, E002 |
| btn_upgrade 클릭 | Free 플랜 | Stripe Checkout 리다이렉트 | 결제 완료 → 플랜 변경 반영 + 토스트 | 결제 실패 안내 | E006 |
| btn_downgrade 클릭 | Pro 플랜 | 확인 모달 "현재 결제 기간 종료 후 Free 플랜으로 전환됩니다" | 다운그레이드 예약 표시 | — | E006 |
| btn_cancel_subscription 클릭 | 유료 구독 | 2단계 확인: 사유 선택 + 최종 확인 | "구독이 취소되었습니다. 현재 기간까지 이용 가능합니다." | — | E006 |
| btn_update_payment 클릭 | — | Stripe Customer Portal 리다이렉트 | — | — | — |

#### 6.13.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/workspaces/:wsId/subscription | GET | — | { subscription: Subscription, usage: UsageSummary } | Owner | E001, E002 |
| /api/workspaces/:wsId/subscription/checkout | POST | { plan: "pro" } | { checkout_url } | Owner | E001, E002, E006 |
| /api/workspaces/:wsId/subscription/downgrade | POST | — | { scheduled_downgrade_at } | Owner | E001, E002 |
| /api/workspaces/:wsId/subscription/cancel | POST | { reason? } | { canceled_at, effective_until } | Owner | E001, E002 |
| /api/workspaces/:wsId/usage | GET | ?period=6months | { monthly_usage: UsageRecord[] } | Owner | E001, E002 |
| /api/workspaces/:wsId/payments | GET | ?page=&size= | { payments: PaymentRecord[], total } | Owner | E001, E002 |
| /api/workspaces/:wsId/subscription/portal | GET | — | { portal_url } | Owner | E001, E002 |

---

### 6.14 관리자 대시보드 (/admin)

- **목적**: 전체 시스템 현황 모니터링
- **대상 사용자**: Admin
- **호출 기능**: F023

#### 6.14.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| total_users | Stat Card | number | — | — | — | 전체 사용자 수 |
| total_workspaces | Stat Card | number | — | — | — | 전체 워크스페이스 수 |
| total_meetings_today | Stat Card | number | — | — | — | 오늘 생성된 회의 수 |
| active_recordings_now | Stat Card | number | — | — | — | 현재 진행 중인 녹음 수 |
| api_cost_this_month | Stat Card | currency | — | — | — | 이번 달 외부 API 비용 (Whisper + GPT) |
| daily_meetings_chart | Line Chart | — | — | — | — | 최근 30일 일별 회의 생성 수 |
| daily_api_cost_chart | Line Chart | — | — | — | — | 최근 30일 일별 API 비용 |
| recent_errors | Table | ErrorLog[] | — | — | — | 최근 처리 실패 건 (STT/Diarization/LLM) |
| storage_usage | Progress Bar | — | — | — | — | 전체 스토리지 사용량 |

#### 6.14.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Admin 권한 | 전체 통계 로딩 | 대시보드 렌더링 | 권한 에러 → /dashboard 리다이렉트 | E002 |
| 차트 기간 변경 | — | 차트 데이터 재조회 | — | — | E006 |
| recent_errors 행 클릭 | — | 해당 회의 상세(/meetings/:id)로 이동 | — | — | — |

#### 6.14.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/dashboard/stats | GET | — | { total_users, total_workspaces, meetings_today, active_recordings, api_cost_month } | Admin | E001, E002 |
| /api/admin/dashboard/charts | GET | ?period=30d | { daily_meetings: [], daily_api_costs: [] } | Admin | E001, E002 |
| /api/admin/dashboard/errors | GET | ?limit=10 | { errors: ErrorLog[] } | Admin | E001, E002 |

---

### 6.15 관리자 워크스페이스 관리 (/admin/workspaces)

- **목적**: 전체 워크스페이스 목록 조회·상태 관리
- **대상 사용자**: Admin
- **호출 기능**: F021

#### 6.15.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| search_keyword | Search Input | string | N | — | — | 워크스페이스명, 소유자 이메일 검색 |
| filter_status | Dropdown | enum | N | 전체 | — | active, suspended, deleted |
| filter_plan | Dropdown | enum | N | 전체 | — | free, pro |
| workspace_table | Table | Workspace[] | — | — | — | 이름, 소유자, 플랜, 멤버 수, 회의 수, 상태, 생성일 |
| btn_suspend | Button (Warning) | — | — | — | active 상태 | 워크스페이스 정지 |
| btn_activate | Button (Success) | — | — | — | suspended 상태 | 워크스페이스 활성화 |
| btn_delete | Button (Danger) | — | — | — | — | 워크스페이스 삭제 |
| pagination | Pagination | — | — | page=1, size=20 | — | — |

#### 6.15.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Admin 권한 | 워크스페이스 목록 로딩 | — | — | E001, E002 |
| btn_suspend 클릭 | — | 확인 모달 + 사유 입력 → 상태 변경 | 상태 배지 업데이트 | — | E006 |
| btn_activate 클릭 | suspended 상태 | 확인 모달 → 상태 변경 | 상태 배지 업데이트 | — | E006 |
| btn_delete 클릭 | — | 2단계 확인 + 워크스페이스명 입력 | 목록에서 제거 | — | E006 |
| 워크스페이스 행 클릭 | — | 워크스페이스 상세 패널/모달 (소유자 정보, 멤버 목록, 사용량 요약) | — | — | — |

#### 6.15.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/workspaces | GET | ?q=&status=&plan=&page=&size= | { workspaces: Workspace[], total } | Admin | E001, E002 |
| /api/admin/workspaces/:wsId | GET | — | { workspace: Workspace, owner: User, stats: {} } | Admin | E001, E002, E003 |
| /api/admin/workspaces/:wsId/suspend | POST | { reason } | { status: "suspended" } | Admin | E001, E002 |
| /api/admin/workspaces/:wsId/activate | POST | — | { status: "active" } | Admin | E001, E002 |
| /api/admin/workspaces/:wsId | DELETE | { confirm_name } | { success: true } | Admin | E001, E002 |

---

### 6.16 관리자 사용자 관리 (/admin/users)

- **목적**: 전체 사용자 목록 조회·상태·역할 관리
- **대상 사용자**: Admin
- **호출 기능**: F022

#### 6.16.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| search_keyword | Search Input | string | N | — | — | 이름, 이메일 검색 |
| filter_status | Dropdown | enum | N | 전체 | — | active, suspended, deleted |
| user_table | Table | User[] | — | — | — | 이름, 이메일, 가입 방식, 소속 워크스페이스 수, 상태, 가입일 |
| btn_suspend_user | Button (Warning) | — | — | — | active 상태 | 사용자 정지 |
| btn_activate_user | Button (Success) | — | — | — | suspended 상태 | 사용자 활성화 |
| btn_delete_user | Button (Danger) | — | — | — | — | 사용자 삭제 |
| pagination | Pagination | — | — | page=1, size=20 | — | — |

#### 6.16.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Admin 권한 | 사용자 목록 로딩 | — | — | E001, E002 |
| btn_suspend_user 클릭 | — | 확인 모달 + 사유 입력 | 상태 변경 | — | E006 |
| btn_activate_user 클릭 | — | 확인 모달 | 상태 변경 | — | E006 |
| btn_delete_user 클릭 | — | 2단계 확인: "해당 사용자의 모든 개인정보 및 데이터가 삭제됩니다" | 목록에서 제거 | — | E006 |
| 사용자 행 클릭 | — | 사용자 상세 패널 (소속 워크스페이스, 최근 활동, 사용량) | — | — | — |

#### 6.16.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/users | GET | ?q=&status=&page=&size= | { users: User[], total } | Admin | E001, E002 |
| /api/admin/users/:userId | GET | — | { user: User, workspaces: [], recent_activity: [] } | Admin | E001, E002, E003 |
| /api/admin/users/:userId/suspend | POST | { reason } | { status: "suspended" } | Admin | E001, E002 |
| /api/admin/users/:userId/activate | POST | — | { status: "active" } | Admin | E001, E002 |
| /api/admin/users/:userId | DELETE | — | { success: true } | Admin | E001, E002 |

---

### 6.17 관리자 사용량·과금 (/admin/usage)

- **목적**: 전체 시스템 사용량, 외부 API 비용, 과금 현황 모니터링
- **대상 사용자**: Admin
- **호출 기능**: F023

#### 6.17.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| period_selector | Date Range Picker | { from, to } | N | 이번 달 | — | 조회 기간 |
| total_recording_hours | Stat Card | number | — | — | — | 전체 녹음 시간 (시간) |
| total_meetings | Stat Card | number | — | — | — | 전체 회의 수 |
| total_storage_gb | Stat Card | number | — | — | — | 전체 스토리지 사용량 (GB) |
| whisper_api_cost | Stat Card | currency | — | — | — | Whisper API 비용 |
| gpt_api_cost | Stat Card | currency | — | — | — | GPT API 비용 |
| diarization_cost | Stat Card | currency | — | — | — | 화자 분리 비용 |
| cost_breakdown_chart | Stacked Bar Chart | — | — | — | — | 일별 API 유형별 비용 |
| top_workspaces_table | Table | — | — | — | — | 사용량 상위 워크스페이스 (녹음 시간, 비용) |
| subscription_summary | Pie Chart | — | — | — | — | Free/Pro 워크스페이스 비율 |
| revenue_stat | Stat Card | currency | — | — | — | 이번 달 구독 매출 |

#### 6.17.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Admin 권한 | 이번 달 기준 통계 로딩 | — | — | E001, E002 |
| period_selector 변경 | — | 전체 통계 재조회 | — | — | E006 |
| top_workspaces 행 클릭 | — | /admin/workspaces → 해당 워크스페이스 상세 | — | — | — |

#### 6.17.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/usage/summary | GET | ?from=&to= | { recording_hours, meetings, storage_gb, costs: { whisper, gpt, diarization } } | Admin | E001, E002 |
| /api/admin/usage/daily | GET | ?from=&to= | { daily: [{ date, whisper_cost, gpt_cost, diarization_cost }] } | Admin | E001, E002 |
| /api/admin/usage/top-workspaces | GET | ?from=&to=&limit=10 | { workspaces: [{ ws_id, name, recording_hours, total_cost }] } | Admin | E001, E002 |
| /api/admin/usage/subscriptions | GET | — | { free_count, pro_count, monthly_revenue } | Admin | E001, E002 |

---

### 6.18 관리자 시스템 설정 (/admin/settings)

- **목적**: LLM 프롬프트 템플릿, 모델 설정, 기능 플래그 관리
- **대상 사용자**: Admin
- **호출 기능**: F024

#### 6.18.1 UI Field Spec

| 필드명 | UI타입 | 데이터타입 | 필수 | 기본값 | 검증룰 | 비고 |
|--------|--------|------------|------|--------|--------|------|
| whisper_model | Dropdown | string | Y | "whisper-1" | — | Whisper 모델 선택 |
| whisper_language_default | Dropdown | string | Y | "ko" | — | 기본 STT 언어 |
| llm_model | Dropdown | string | Y | "gpt-4o" | — | 회의록 생성 LLM 모델 |
| llm_temperature | Slider | number | Y | 0.3 | 0~1 | LLM 창의성 파라미터 |
| llm_max_tokens | Number Input | number | Y | 4096 | 256~16384 | 최대 출력 토큰 |
| prompt_template_summary | Textarea | string | Y | 기본 프롬프트 | 최대 5000자 | 요약 생성 프롬프트 |
| prompt_template_action_items | Textarea | string | Y | 기본 프롬프트 | 최대 3000자 | 액션아이템 추출 프롬프트 |
| prompt_template_decisions | Textarea | string | Y | 기본 프롬프트 | 최대 3000자 | 결정사항 추출 프롬프트 |
| diarization_model | Dropdown | string | Y | "pyannote/speaker-diarization-3.1" | — | 화자 분리 모델 |
| max_file_size_mb | Number Input | number | Y | 500 | 50~2000 | 최대 업로드 파일 크기 |
| max_recording_minutes | Number Input | number | Y | 180 | 10~480 | 최대 녹음 시간 (분) |
| feature_flag_realtime_stt | Toggle | boolean | Y | true | — | 실시간 STT 기능 활성화 |
| feature_flag_export | Toggle | boolean | Y | true | — | 내보내기 기능 활성화 |
| btn_save_settings | Button (Primary) | — | — | — | — | 설정 저장 |
| btn_reset_defaults | Button (Secondary) | — | — | — | — | 기본값으로 복원 |

#### 6.18.2 Interaction & State

| 트리거 | 전제조건 | UI 변화 | 성공 | 실패 | 에러코드 |
|--------|----------|---------|------|------|----------|
| 페이지 로드 | Admin 권한 | 현재 설정값 로딩 | — | — | E001, E002 |
| btn_save_settings 클릭 | 모든 필드 유효 | 저장 로딩 → 성공 토스트 | "설정이 저장되었습니다" | 유효성 에러 인라인 | E004, E006 |
| btn_reset_defaults 클릭 | — | 확인 모달 → 모든 필드 기본값 복원 | — | — | — |
| prompt_template 편집 | — | 변경 감지 인디케이터 (unsaved changes) | — | — | — |

#### 6.18.3 API Mapping

| API | Method | Request | Response | 권한 | 주요 에러 |
|-----|--------|---------|----------|------|-----------|
| /api/admin/settings | GET | — | { settings: SystemSettings } | Admin | E001, E002 |
| /api/admin/settings | PUT | { ...settings } | { settings: SystemSettings } | Admin | E001, E002, E004 |
| /api/admin/settings/reset | POST | — | { settings: SystemSettings (defaults) } | Admin | E001, E002 |

---

# PART 3: 전체 FUNC 명세

---

## 7. 기능 명세서

---

### FUNC-001: 회원가입

- **기능ID**: F001
- **사용 페이지**: /signup

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| name | string | Y | 사용자 이름 | 2~50자 |
| email | string | Y | 이메일 | 이메일 형식, 시스템 내 미등록 |
| password | string | Y | 비밀번호 | 8자 이상, 영문+숫자+특수문자 1개 이상 |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| user_id | string (UUID) | 생성된 사용자 ID |
| access_token | string (JWT) | 인증 토큰 |
| refresh_token | string | 리프레시 토큰 |

**처리 로직:**
1. 이메일 중복 확인 (SELECT WHERE email)
2. 비밀번호 해싱 (bcrypt, salt rounds: 12)
3. User 엔티티 생성 (status: active)
4. 기본 워크스페이스 자동 생성 ("내 워크스페이스") + WorkspaceMember(role: owner) 생성
5. JWT 토큰 발급 (access: 1h, refresh: 7d)
6. 가입 환영 이메일 발송 (비동기)

**예외 케이스:**
- 이메일 중복 → 409 E005 "이미 사용 중인 이메일입니다"
- 유효성 실패 → 400 E004 "입력 정보를 확인해주세요" (필드별 상세)
- 서버 오류 → 500 E006

**Idempotency:** 동일 이메일로 재요청 시 중복 에러 반환 (계정 중복 생성 방지)

---

### FUNC-002: 로그인

- **기능ID**: F002
- **사용 페이지**: /login

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| email | string | Y | 이메일 | 이메일 형식 |
| password | string | Y | 비밀번호 | 비어있지 않음 |
| remember_me | boolean | N | 로그인 유지 | — |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| access_token | string (JWT) | 인증 토큰 |
| refresh_token | string | 리프레시 토큰 |
| user | User | 사용자 정보 |

**처리 로직:**
1. 이메일로 User 조회
2. 계정 상태 확인 (suspended → 로그인 차단, deleted → 사용자 없음 처리)
3. 비밀번호 비교 (bcrypt.compare)
4. 실패 횟수 확인 (5회 연속 실패 시 30초 잠금)
5. JWT 발급 (remember_me=true → refresh 30d, false → 7d)
6. 로그인 감사로그 기록 (IP, UA, timestamp)

**예외 케이스:**
- 이메일/비밀번호 불일치 → 401 E001 "이메일 또는 비밀번호가 일치하지 않습니다"
- 계정 정지 → 403 E002 "정지된 계정입니다. 관리자에게 문의하세요."
- 5회 연속 실패 → 429 E007 "잠시 후 다시 시도해주세요" (30초 후 해제)
- 서버 오류 → 500 E006

**Rate Limit:** IP 기준 분당 10회, 이메일 기준 5회 연속 실패 시 30초 잠금

---

### FUNC-003: 워크스페이스 생성

- **기능ID**: F003
- **사용 페이지**: /dashboard, /settings/workspace

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| name | string | Y | 워크스페이스 이름 | 2~50자 |
| slug | string | N | URL 식별자 | 영문소문자+숫자+하이픈, 3~30자 (미입력 시 name 기반 자동 생성) |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| workspace | Workspace | 생성된 워크스페이스 |

**처리 로직:**
1. slug 중복 확인
2. Workspace 엔티티 생성 (status: active)
3. 요청자를 WorkspaceMember(role: owner)로 추가
4. 기본 Subscription 생성 (plan: free, status: trial)

**예외 케이스:**
- slug 중복 → 409 E005
- 사용자당 워크스페이스 생성 상한 [ASSUMPTION: 5개] 초과 → 400 E004

---

### FUNC-004: 멤버 초대

- **기능ID**: F004
- **사용 페이지**: /settings/workspace

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| email | string | Y | 초대 대상 이메일 | 이메일 형식 |
| role | enum | Y | 부여 역할 | "member" 또는 "owner" |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| member | WorkspaceMember | 생성/업데이트된 멤버 |
| invitation_sent | boolean | 이메일 발송 여부 |

**처리 로직:**
1. 이미 해당 워크스페이스 멤버인지 확인 → 중복 에러
2. 대상 이메일이 기존 회원인지 확인
   - 기존 회원 → WorkspaceMember 즉시 생성 + 알림 이메일
   - 미가입자 → 초대 토큰 생성 (유효기간 7일) + 초대 이메일 (가입 + 자동 합류)
3. 초대 감사로그 기록

**예외 케이스:**
- 이미 멤버 → 409 E005 "이미 워크스페이스에 소속된 사용자입니다"
- Free 플랜 멤버 수 제한 [ASSUMPTION: 5명] 초과 → 403 "플랜 업그레이드가 필요합니다"
- 권한 없음 (Owner만 가능) → 403 E002

---

### FUNC-005: 멤버 역할 변경

- **기능ID**: F005
- **사용 페이지**: /settings/workspace

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| member_id | string (UUID) | Y | 대상 멤버 | 존재하는 멤버 |
| role | enum | Y | 변경할 역할 | "member" 또는 "owner" |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| member | WorkspaceMember | 업데이트된 멤버 |

**처리 로직:**
1. 요청자가 Owner 권한인지 확인
2. 자기 자신 역할 변경 불가
3. 마지막 Owner를 member로 변경 불가 (최소 1명 Owner 보장)
4. 역할 업데이트

**예외 케이스:**
- 자기 자신 변경 시도 → 400 E004 "자신의 역할은 변경할 수 없습니다"
- 마지막 Owner 변경 시도 → 400 E004 "최소 1명의 소유자가 필요합니다"
- 권한 없음 → 403 E002

---

### FUNC-006: 실시간 녹음 시작

- **기능ID**: F006
- **사용 페이지**: /meetings/new, /meetings/:id/recording

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string (UUID) | Y | 대상 회의 | 존재하는 Meeting (status: created) |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| recording_id | string (UUID) | 생성된 녹음 ID |
| ws_url | string | WebSocket 연결 URL |

**처리 로직:**
1. Meeting 상태 확인 (created 상태만 녹음 시작 가능)
2. Recording 엔티티 생성 (status: uploading)
3. Meeting status → recording
4. WebSocket 연결 URL 생성 (인증 토큰 포함)
5. 클라이언트에서 MediaRecorder 시작, 오디오 청크를 WS로 전송

**예외 케이스:**
- Meeting이 created 상태가 아님 → 400 E004 "이미 녹음이 진행되었거나 완료된 회의입니다"
- 동시 녹음 제한 [ASSUMPTION: 워크스페이스당 3개] 초과 → 429 E007
- 마이크 권한 거부 → 클라이언트 단 처리 (API 호출 전)

---

### FUNC-007: 실시간 녹음 중지/완료

- **기능ID**: F007
- **사용 페이지**: /meetings/:id/recording

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string (UUID) | Y | 대상 회의 | Meeting status: recording |
| duration_seconds | number | Y | 녹음 총 시간 (초) | > 0 |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| recording_id | string (UUID) | 녹음 ID |
| recording_status | string | "uploaded" |

**처리 로직:**
1. WebSocket 연결 종료
2. 클라이언트: 최종 오디오 Blob을 S3 presigned URL로 업로드
3. Recording status → uploaded, duration 기록
4. Meeting status → processing
5. STT + Diarization 파이프라인 비동기 트리거
6. UsageLog 기록 (type: recording, consumed_units: duration_seconds)

**예외 케이스:**
- 업로드 실패 → Recording status → failed, 재시도 안내
- 녹음 시간 0초 (즉시 중지) → 400 E004 "녹음 내용이 없습니다"

---

### FUNC-008: 파일 업로드

- **기능ID**: F008
- **사용 페이지**: /meetings/new

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string (UUID) | Y | 대상 회의 | Meeting status: created |
| file | binary | Y | 오디오 파일 | mp3/wav/m4a/webm, 최대 500MB |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| recording_id | string (UUID) | 녹음 ID |
| upload_url | string | S3 presigned URL |

**처리 로직:**
1. 파일 형식·크기 서버 사이드 재검증
2. S3 presigned URL 생성 (만료: 30분)
3. 클라이언트가 presigned URL로 직접 업로드 (서버 부하 최소화)
4. 업로드 완료 콜백 수신 → Recording status → uploaded
5. 오디오 메타데이터 추출 (duration, sample_rate, channels)
6. Meeting status → processing
7. STT + Diarization 파이프라인 비동기 트리거

**예외 케이스:**
- 파일 형식 미지원 → 400 E004 "지원하지 않는 파일 형식입니다"
- 파일 크기 초과 → 400 E004 "파일 크기가 500MB를 초과합니다"
- 업로드 타임아웃 → Recording status → failed
- Free 플랜 월간 업로드 제한 [ASSUMPTION: 5시간/월] 초과 → 403

**Idempotency:** 동일 meeting_id에 대해 Recording이 이미 존재하면 기존 건 반환 (중복 생성 방지)

---

### FUNC-009: STT 변환 (Whisper)

- **기능ID**: F009
- **사용 페이지**: /meetings/:id/transcript (결과 확인)

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| recording_id | string (UUID) | Y | 대상 녹음 | Recording status: uploaded/completed |
| language | string | Y | STT 언어 | ko, en, ja, zh |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| transcript_id | string (UUID) | 트랜스크립트 ID |
| segments | TranscriptSegment[] | 타임스탬프별 텍스트 세그먼트 |

**처리 로직:**
1. Transcript 엔티티 생성 (status: processing)
2. 오디오 파일을 25MB 이하 청크로 분할 (F010)
3. 각 청크를 Whisper API로 전송 (병렬 처리, 최대 동시 3요청)
4. 응답 결합: 타임스탬프 오프셋 보정
5. word-level timestamp가 있으면 세그먼트 단위로 분할
6. TranscriptSegment 엔티티 벌크 생성
7. Transcript status → completed
8. 화자 분리(F011) 비동기 트리거
9. UsageLog 기록 (type: stt, consumed_units: audio_duration_seconds)

**예외 케이스:**
- Whisper API 응답 실패 → 3회 재시도 (exponential backoff) → 전체 실패 시 Transcript status → failed
- 청크 결합 시 타임스탬프 불일치 → 로그 기록 + best-effort 결합
- API rate limit → 대기 후 재시도

---

### FUNC-010: 오디오 청크 분할

- **기능ID**: F010
- **사용 페이지**: (백그라운드)

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| file_url | string | Y | S3 오디오 파일 URL | 존재하는 파일 |
| max_chunk_size_mb | number | Y | 청크 최대 크기 | 25 (Whisper 제한) |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| chunks | { url, offset_seconds, duration_seconds }[] | 분할된 청크 목록 |

**처리 로직:**
1. 오디오 파일 다운로드 (스트리밍)
2. 무음 구간 감지 기반 자연스러운 분할 (VAD)
3. 25MB 이하 청크 생성 → S3 임시 저장
4. 각 청크의 시작 오프셋 기록

**예외 케이스:**
- 파일 손상 → 에러 로그 + Transcript status → failed
- 무음 구간 없는 연속 오디오 → 고정 시간 단위(10분)로 분할

---

### FUNC-011: 화자 분리 (Diarization)

- **기능ID**: F011
- **사용 페이지**: /meetings/:id/transcript

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| recording_id | string (UUID) | Y | 대상 녹음 | Recording status: completed |
| transcript_id | string (UUID) | Y | 대상 트랜스크립트 | Transcript status: completed |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| speakers | Speaker[] | 식별된 화자 목록 |
| segments_updated | number | 화자 라벨이 부여된 세그먼트 수 |

**처리 로직:**
1. 오디오 파일을 Diarization 모델에 전달
2. 화자별 발화 구간 (speaker_id, start, end) 추출
3. Speaker 엔티티 생성 (label: "화자 1", "화자 2"…)
4. Diarization 결과를 기존 TranscriptSegment와 시간축 매칭
5. 각 TranscriptSegment에 speaker_id 할당
6. Meeting 참석자 이름이 있으면 자동 매핑 제안 (확정은 수동)
7. Meeting status → transcribed
8. UsageLog 기록 (type: diarization)

**예외 케이스:**
- 1명만 감지 (독백) → 전체 세그먼트에 단일 화자 할당
- 화자 수 과다 감지 (>20) → 상위 화자만 라벨링 + 나머지 "기타" 처리
- 모델 실패 → 3회 재시도 → 실패 시 화자 미분류 상태로 진행 (Transcript는 유지)

---

### FUNC-012: 실시간 스트리밍 STT

- **기능ID**: F012
- **사용 페이지**: /meetings/:id/recording

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| audio_stream | binary (WebSocket) | Y | PCM 16kHz 오디오 청크 | 연속 스트림 |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| transcript_chunk | { text, timestamp, is_final, speaker_id? } | 실시간 텍스트 청크 |

**처리 로직:**
1. 클라이언트 → 서버: WebSocket으로 PCM 오디오 청크 전송 (250ms 간격)
2. 서버: 오디오 버퍼 누적 → 일정 크기(5초)마다 STT 엔진 호출
3. 중간 결과 (is_final=false) 즉시 클라이언트 전송
4. 최종 결과 (is_final=true) 확정 시 세그먼트 저장
5. 실시간 화자 분리는 제한적 (배치 Diarization 후 보정)

**예외 케이스:**
- WebSocket 연결 끊김 → 자동 재연결 (3회, 5초 간격)
- 오디오 품질 저하 → confidence 값 하락, UI에서 경고 표시
- 서버 과부하 → 연결 거부 + 429

**[TBD]:** 실시간 STT 구현 방식 (Whisper Realtime API vs 자체 WebSocket + 로컬 모델)

---

### FUNC-013: 트랜스크립트 편집

- **기능ID**: F013
- **사용 페이지**: /meetings/:id/transcript

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| segment_id | string (UUID) | Y | 대상 세그먼트 | 존재하는 세그먼트 |
| text | string | N | 수정된 텍스트 | 비어있지 않음 |
| speaker_id | string (UUID) | N | 변경할 화자 | 존재하는 Speaker |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| segment | TranscriptSegment | 업데이트된 세그먼트 |

**처리 로직:**
1. 세그먼트 존재 및 권한 확인
2. 변경 필드 업데이트
3. is_edited = true 설정
4. Transcript status → edited (최초 편집 시)
5. 편집 이력 감사로그 기록 (who, what, when)

**예외 케이스:**
- 세그먼트 미존재 → 404 E003
- 빈 텍스트 → 400 E004

---

### FUNC-014: LLM 회의록 생성

- **기능ID**: F014
- **사용 페이지**: /meetings/:id/minutes

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string (UUID) | Y | 대상 회의 | Transcript status: completed/edited |
| prompt_template_id | string | N | 커스텀 프롬프트 | 존재하는 템플릿 ID |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| minutes_id | string (UUID) | 회의록 ID |
| status | string | "generating" → "generated" |

**처리 로직:**
1. Transcript 전문 조합 (화자 라벨 포함)
2. 토큰 수 확인 → 컨텍스트 윈도우 초과 시 청크 분할 + 단계적 요약
3. 프롬프트 조립:
   - 시스템 프롬프트: 역할 + 출력 형식 지정
   - 사용자 프롬프트: Transcript + 회의 메타정보 (제목, 참석자)
4. LLM API 호출 (GPT-4o, temperature: 0.3)
5. 응답 파싱: summary, action_items[], decisions[], key_topics[]
6. Minutes 엔티티 생성/업데이트 (status: generated)
7. Meeting status → summarized
8. UsageLog 기록 (type: llm, consumed_units: input_tokens + output_tokens)
9. 완료 알림 발송 (이메일/인앱)

**예외 케이스:**
- Transcript가 비어있음 → 400 E004 "트랜스크립트가 비어있습니다"
- LLM API 실패 → 3회 재시도 → Minutes status → failed
- 응답 파싱 실패 (비정형 응답) → raw_llm_response 저장 + 수동 편집 안내
- 토큰 한도 초과 → 긴 회의 자동 요약 모드 (2단계: 구간 요약 → 전체 통합)

---

### FUNC-015: 회의록 재생성

- **기능ID**: F015
- **사용 페이지**: /meetings/:id/minutes

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string (UUID) | Y | 대상 회의 | Minutes status: generated/edited |
| instruction | string | N | 추가 지시사항 | 최대 300자 |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| minutes_id | string (UUID) | 회의록 ID |
| status | string | "generating" |

**처리 로직:**
1. 기존 Minutes 버전 백업 (이전 버전 보관)
2. instruction을 프롬프트에 추가하여 F014 로직 재실행
3. 재생성 횟수 제한 [ASSUMPTION: 회의당 5회]

**예외 케이스:**
- 재생성 횟수 초과 → 429 "재생성 횟수를 초과했습니다"

---

### FUNC-016: 회의록 편집·확정

- **기능ID**: F016
- **사용 페이지**: /meetings/:id/minutes

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string (UUID) | Y | 대상 회의 | — |
| summary | string | N | 수정된 요약 | — |
| action_items | JSON | N | 수정된 액션아이템 | — |
| decisions | JSON | N | 수정된 결정사항 | — |
| key_topics | string[] | N | 수정된 핵심 주제 | — |
| action | enum | N | "save" / "confirm" | — |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| minutes | Minutes | 업데이트된 회의록 |

**처리 로직:**
1. action = "save": Minutes 필드 업데이트, status → edited
2. action = "confirm": status → confirmed, Meeting status → confirmed
3. 편집 이력 감사로그 기록

**예외 케이스:**
- Minutes 미존재 → 404 E003
- 유효성 실패 → 400 E004

---

### FUNC-017: 회의 검색

- **기능ID**: F017
- **사용 페이지**: /meetings, /dashboard

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| workspace_id | string (UUID) | Y | 워크스페이스 | — |
| q | string | N | 검색 키워드 | — |
| status | enum[] | N | 상태 필터 | — |
| from | datetime | N | 시작일 | — |
| to | datetime | N | 종료일 | from ≤ to |
| participant | string[] | N | 참석자 필터 | — |
| sort | string | N | 정렬 기준 | "created_at:desc" 등 |
| page | number | N | 페이지 | ≥ 1 |
| size | number | N | 페이지 크기 | 1~50, 기본 20 |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| meetings | Meeting[] | 검색 결과 |
| total | number | 전체 건수 |

**처리 로직:**
1. 워크스페이스 멤버 권한 확인
2. 키워드: 제목 + 트랜스크립트 본문 + 회의록 본문 전문검색 (PostgreSQL FTS 또는 Elasticsearch)
3. 필터 조합 적용
4. 정렬 + 페이지네이션
5. 키워드 매칭 시 하이라이트 스니펫 반환

**예외 케이스:**
- 권한 없음 → 403 E002
- 유효하지 않은 필터 조합 → 400 E004

---

### FUNC-018: 회의록 내보내기

- **기능ID**: F018
- **사용 페이지**: /meetings/:id/minutes

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| meeting_id | string (UUID) | Y | 대상 회의 | Minutes status: generated+ |
| format | enum | Y | 출력 형식 | "pdf" / "markdown" |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| file_url | string | 다운로드 URL (presigned, 만료 10분) |

**처리 로직:**
1. Minutes + Meeting 메타정보 조합
2. 형식별 변환:
   - PDF: 회의록 템플릿 기반 PDF 생성 (puppeteer/wkhtmltopdf)
   - Markdown: 구조화된 MD 파일 생성
3. S3 임시 저장 → presigned URL 반환
4. 24시간 후 임시 파일 삭제

**예외 케이스:**
- Minutes 미존재/미완료 → 400 E004
- 변환 실패 → 500 E006

---

### FUNC-019: 플랜·구독 관리

- **기능ID**: F019
- **사용 페이지**: /settings/billing

**Input (Upgrade):**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| workspace_id | string (UUID) | Y | 워크스페이스 | Owner 권한 |
| plan | enum | Y | 대상 플랜 | "pro" |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| checkout_url | string | Stripe Checkout URL |

**처리 로직 (Upgrade):**
1. 현재 플랜 확인 (이미 Pro → 에러)
2. Stripe Checkout Session 생성
3. 클라이언트 리다이렉트
4. Stripe Webhook으로 결제 확인 → Subscription status → active, plan → pro
5. 감사로그 기록

**처리 로직 (Downgrade/Cancel):**
1. Stripe Subscription 수정/취소 API 호출
2. 현재 결제 기간 종료 시점까지 서비스 유지
3. 기간 종료 → Subscription status → canceled, plan → free
4. 감사로그 기록

**예외 케이스:**
- 이미 동일 플랜 → 400 E004
- 결제 실패 → Stripe Webhook에서 past_due 처리
- 권한 없음 (Owner만) → 403 E002

**Idempotency:** Stripe Checkout Session에 idempotency_key 포함 (workspace_id + timestamp)

---

### FUNC-020: 사용량 조회

- **기능ID**: F020
- **사용 페이지**: /dashboard, /settings/billing

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| workspace_id | string (UUID) | Y | 워크스페이스 | 멤버 권한 |
| period | string | N | 조회 기간 | "current_month" / "6months" |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| recording_hours | number | 총 녹음 시간 |
| meeting_count | number | 총 회의 수 |
| storage_mb | number | 스토리지 사용량 |
| monthly_usage | UsageRecord[] | (6months 시) 월별 상세 |

**처리 로직:**
1. UsageLog 집계 (SUM by type, period)
2. Recording 파일 크기 합산 (storage)
3. 캐싱: 현재 월 통계는 5분 캐시

**예외 케이스:**
- 권한 없음 → 403 E002

---

### FUNC-021: 관리자 워크스페이스 관리

- **기능ID**: F021
- **사용 페이지**: /admin/workspaces

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| q | string | N | 검색 키워드 | — |
| status | enum | N | 상태 필터 | — |
| plan | enum | N | 플랜 필터 | — |
| page | number | N | 페이지 | — |
| size | number | N | 페이지 크기 | — |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| workspaces | Workspace[] | 목록 (소유자 정보 포함) |
| total | number | 전체 건수 |

**처리 로직:**
1. Admin 권한 확인
2. 필터 + 검색 + 페이지네이션 적용
3. 각 워크스페이스에 멤버 수, 회의 수 집계 포함

**상태 변경 (Suspend/Activate/Delete):**
- Suspend: status → suspended, 해당 워크스페이스 멤버 전원 로그인 시 안내 표시
- Activate: status → active
- Delete: 소프트 삭제 (status → deleted), 30일 후 물리 삭제 스케줄

**예외 케이스:**
- Admin 아님 → 403 E002

---

### FUNC-022: 관리자 사용자 관리

- **기능ID**: F022
- **사용 페이지**: /admin/users

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| q | string | N | 검색 (이름, 이메일) | — |
| status | enum | N | 상태 필터 | — |
| page | number | N | 페이지 | — |
| size | number | N | 페이지 크기 | — |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| users | User[] | 목록 (소속 워크스페이스 수 포함) |
| total | number | 전체 건수 |

**처리 로직:**
1. Admin 권한 확인
2. 필터 + 검색 + 페이지네이션 적용

**상태 변경 (Suspend/Activate/Delete):**
- Suspend: status → suspended, 기존 세션 무효화
- Activate: status → active
- Delete: PII 익명화 처리 + 소프트 삭제

**예외 케이스:**
- Admin 아님 → 403 E002
- 자기 자신 삭제/정지 불가 → 400 E004

---

### FUNC-023: 관리자 사용량·과금 모니터링

- **기능ID**: F023
- **사용 페이지**: /admin, /admin/usage

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| from | datetime | N | 조회 시작 | — |
| to | datetime | N | 조회 종료 | from ≤ to |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| summary | { recording_hours, meetings, storage_gb, costs } | 전체 집계 |
| daily | DailyUsage[] | 일별 상세 |
| top_workspaces | WorkspaceUsage[] | 상위 사용 워크스페이스 |
| subscription_breakdown | { free_count, pro_count, revenue } | 구독 현황 |

**처리 로직:**
1. Admin 권한 확인
2. UsageLog 전체 집계
3. API 비용 산출: Whisper ($0.006/min), GPT-4o (input/output 토큰 단가) [TBD: 실제 단가]
4. 캐싱: 1시간 캐시 (대시보드용)

---

### FUNC-024: 관리자 시스템 설정

- **기능ID**: F024
- **사용 페이지**: /admin/settings

**Input:**

| 필드명 | 타입 | 필수 | 설명 | 유효성 |
|--------|------|------|------|--------|
| settings | SystemSettings | Y | 설정 객체 전체 | 각 필드별 유효성 (6.18.1 참조) |

**Output:**

| 필드명 | 타입 | 설명 |
|--------|------|------|
| settings | SystemSettings | 저장된 설정 |

**처리 로직:**
1. Admin 권한 확인
2. 각 필드 유효성 검증
3. 설정 저장 (DB or Config Store)
4. 변경 사항 즉시 반영 (런타임 reload)
5. 설정 변경 감사로그 기록 (변경 전/후 값)

**예외 케이스:**
- 유효성 실패 → 400 E004
- Admin 아님 → 403 E002

---

# PART 4: State Machine

---

## 8. 상태 모델

---

### 8.1 Meeting 상태 모델

- **상태 목록**: `created`, `recording`, `processing`, `transcribed`, `summarized`, `confirmed`, `archived`

**전이표:**

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| created | recording | 실시간 녹음 시작 (F006) | Member+ | 마이크 권한 허용 |
| created | processing | 파일 업로드 완료 (F008) | Member+ | 파일 업로드 성공 |
| recording | processing | 녹음 중지/완료 (F007) | Member+ | duration > 0 |
| processing | transcribed | STT + Diarization 완료 (F009, F011) | System | 파이프라인 정상 완료 |
| processing | processing | STT 또는 Diarization 실패 후 재시도 | System | 재시도 횟수 ≤ 3 |
| transcribed | summarized | LLM 회의록 생성 완료 (F014) | System | Minutes 생성 성공 |
| transcribed | transcribed | 트랜스크립트 편집 (F013) | Member+ | — |
| summarized | summarized | 회의록 편집 (F016, save) | Member+ | — |
| summarized | summarized | 회의록 재생성 (F015) | Member+ | 재생성 횟수 미초과 |
| summarized | confirmed | 회의록 확정 (F016, confirm) | Member+ | — |
| confirmed | confirmed | 회의록 편집 (F016, save) | Member+ | 확정 후에도 편집 가능 |
| confirmed | archived | 아카이브 (F-archive) | Member+ | — |
| archived | confirmed | 아카이브 해제 | Owner+ | — |

**불변 조건:**
- `created`에서는 트랜스크립트/회의록 조회 불가 (데이터 미존재)
- `recording`에서는 파일 업로드 불가 (이미 녹음 진행 중)
- `processing`에서는 회의록 생성 요청 불가 (STT 미완료)
- `archived`에서는 삭제만 가능 (재처리 불가)

---

### 8.2 Recording 상태 모델

- **상태 목록**: `uploading`, `uploaded`, `processing`, `completed`, `failed`

**전이표:**

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| uploading | uploaded | 파일 업로드 완료 | System | S3 업로드 성공 |
| uploading | failed | 업로드 타임아웃/오류 | System | — |
| uploaded | processing | STT 파이프라인 시작 | System | — |
| processing | completed | 오디오 처리 완료 | System | — |
| processing | failed | 처리 오류 | System | 3회 재시도 실패 |
| failed | uploading | 재업로드 시도 | Member+ | — |
| failed | processing | 재처리 시도 | Member+ | 파일 존재 확인 |

**불변 조건:**
- `completed` 상태에서는 상태 역행 불가 (파일 교체 = 새 Meeting 생성)
- `failed` 상태에서만 재시도 가능

---

### 8.3 Transcript 상태 모델

- **상태 목록**: `pending`, `processing`, `completed`, `edited`, `failed`

**전이표:**

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| pending | processing | STT 파이프라인 시작 (F009) | System | Recording uploaded/completed |
| processing | completed | STT + Diarization 완료 | System | 세그먼트 1개 이상 생성 |
| processing | failed | STT/Diarization 실패 | System | 3회 재시도 실패 |
| completed | edited | 사용자 편집 (F013) | Member+ | 세그먼트 수정 발생 |
| edited | edited | 추가 편집 | Member+ | — |
| failed | processing | 재처리 시도 | Member+ | — |

**불변 조건:**
- `pending`/`processing`/`failed`에서는 세그먼트 편집 불가
- `completed` → `edited`는 단방향 (원본 복원은 별도 기능 [TBD])

---

### 8.4 Minutes 상태 모델

- **상태 목록**: `pending`, `generating`, `generated`, `edited`, `confirmed`

**전이표:**

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| pending | generating | LLM 회의록 생성 요청 (F014) | Member+ | Transcript completed/edited |
| generating | generated | LLM 응답 수신 + 파싱 성공 | System | — |
| generating | pending | LLM 실패 (재시도 소진) | System | — |
| generated | edited | 사용자 편집 (F016, save) | Member+ | — |
| generated | generating | 재생성 요청 (F015) | Member+ | 재생성 횟수 미초과 |
| generated | confirmed | 확정 (F016, confirm) | Member+ | — |
| edited | edited | 추가 편집 | Member+ | — |
| edited | generating | 재생성 요청 (F015) | Member+ | 기존 내용 백업 후 |
| edited | confirmed | 확정 (F016, confirm) | Member+ | — |
| confirmed | edited | 확정 후 재편집 (F016, save) | Member+ | — |

**불변 조건:**
- `pending`/`generating`에서는 편집/확정 불가
- `confirmed` → `generating` 직접 전이 불가 (confirmed → edited → generating)

---

### 8.5 Subscription 상태 모델

- **상태 목록**: `trial`, `active`, `past_due`, `canceled`

**전이표:**

| From | To | Trigger | Role | 조건 |
|------|----|---------|------|------|
| trial | active | 유료 결제 완료 (Stripe Webhook) | System | 결제 성공 |
| trial | canceled | 트라이얼 종료 (미결제) | System | 기간 만료 |
| active | past_due | 결제 실패 (Stripe Webhook) | System | 갱신 결제 실패 |
| active | canceled | 구독 취소 (F019) | Owner | 현재 기간 종료 시점 |
| past_due | active | 결제 재시도 성공 (Stripe Webhook) | System | — |
| past_due | canceled | 결제 재시도 최종 실패 | System | Stripe 재시도 정책 소진 |
| canceled | active | 재구독 (F019, Upgrade) | Owner | 새 결제 성공 |

**불변 조건:**
- `past_due` 상태에서도 서비스 이용 가능 (grace period [ASSUMPTION: 7일])
- `canceled` 전환 시 현재 기간 종료까지 Pro 기능 유지, 이후 Free 제한 적용