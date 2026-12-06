# 원장님 약속 수첩

영업관리시스템(Bear Family)으로 연결하면 내거래처를 자동으로 불러오고,
거래처별 약속·계획을 탭 몇 번으로 기록해 폰 달력(구글/아이폰)에 넣는 웹앱.

## 구조
- `public/index.html` 화면 전체 (홈 화면에 추가하면 앱처럼 열림)
- `api/dcm.js` 영업관리시스템 로그인 → 내거래처(대웅제약 1200) 조회 → 로그아웃. ID·비밀번호는 저장하지 않음
- `api/data.js` 내 기록 불러오기/저장 (로그인 ID 해시 기준으로 사람마다 따로)
- `lib/token.js` 앱 로그인 토큰(30일), `lib/store.js` Upstash Redis 저장

## Vercel 배포 (처음 한 번)
1. 이 폴더를 GitHub 새 저장소에 올리고 Vercel에서 **Add New → Project → Import**
   (또는 이 폴더에서 `npx vercel` 실행)
2. Vercel 프로젝트 **Storage → Upstash for Redis** 연결 (무료 플랜 가능)
   → `KV_REST_API_URL`, `KV_REST_API_TOKEN` 이 자동으로 들어감
3. **Settings → Environment Variables** 에 `APP_SECRET` 추가
   (아무 긴 무작위 문자열, 예: 터미널에서 `openssl rand -hex 32`)
4. Redeploy → 나온 주소를 폰에서 열고 공유 버튼 → **홈 화면에 추가**

## 참고
- 함수 지역은 서울(icn1)로 고정
- 연결 시 다른 곳의 영업관리시스템 화면은 로그아웃될 수 있음(중복 로그인 처리)
