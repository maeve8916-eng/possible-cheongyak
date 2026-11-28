# 되는청약 (possible-cheongyak)

서울·경기 LH·SH·GH 공공임대 공고를 매일 불러와, 사용자 자격으로 지원 가능한 공고를 빠짐없이 찾아주는 웹 서비스예요.

지금 구현된 범위: 가입 흐름 W1~W5 (소셜 로그인 → 본인인증 → 공공서류 불러오기 → 정보 확인 → 판정 결과)와 공고 목록.

## 실행

```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev                  # http://localhost:3000
```

## 실제로 동작하는 것

| 기능 | 상태 |
|---|---|
| 카카오·네이버·구글 로그인 | 실제 연동 (Auth.js). 각 개발자 콘솔 키 필요 |
| 공고 불러오기 | 실제 연동. 마이홈 모집공고 API + LH 임대공고 API, 하루 단위 캐시 |
| 자격 판정 | 실제 계산. 지금은 유형별 기본 기준(`lib/eligibility.ts`), 공고 원문 기준 수집 후 교체 |
| 주소 검색 | 실제 연동 (카카오 우편번호 서비스, 키 불필요) |
| 본인인증(PASS·문자), 공공서류 불러오기 | 화면만. 버튼을 누르면 가짜 데이터(`lib/testPersona.ts`)가 채워짐 |

## 환경변수

`.env.example` 참고.

- `AUTH_SECRET`: `npx auth secret`으로 생성
- `AUTH_KAKAO_ID/SECRET`, `AUTH_NAVER_ID/SECRET`, `AUTH_GOOGLE_ID/SECRET`: 콜백 URL은 `{사이트주소}/api/auth/callback/{kakao|naver|google}`
- `AUTH_DEMO_LOGIN=true`: 소셜 키 없이 "테스트 계정으로 시작하기" 버튼 표시 (운영에서는 끄기)
- `DATA_GO_KR_API_KEY`: 공공데이터포털 인증키 (Decoding 값 권장, Encoding 값도 자동 처리). LH API에 다른 키를 쓰면 `LH_API_KEY`에 넣어요. 아래 두 API 활용신청 필요
  - 국토교통부 마이홈포털 공공주택 모집공고 조회 (`MYHOME_NOTICE_URL`로 주소 변경 가능)
  - 한국토지주택공사 분양임대공고문 조회 (`LH_NOTICE_URL`로 주소 변경 가능)

> 두 API의 요청 주소와 응답 필드명은 인증키로 실제 응답을 받아 한 번 확인해야 해요.
> `/api/announcements`를 열면 정리된 공고 목록과 출처별 오류를 바로 볼 수 있어요.

## 구조

- `app/` 화면과 API 라우트 (`/api/eligibility`, `/api/announcements`)
- `lib/sources/` 마이홈·LH 수집과 정규화 (LH·SH·GH만, 분양 제외, 분양전환 공공임대 포함)
- `lib/eligibility.ts` 판정 로직
- `lib/profileStore.tsx` 가입 중 입력값 (지금은 브라우저 저장, 서버 DB로 교체 예정)
