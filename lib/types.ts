export type Org = "LH" | "SH" | "GH";
export type Region = "서울" | "경기";

/** 공고 1건 (공급유닛으로 쪼개기 전 단계). 원문 값은 raw에 그대로 둡니다. */
export type Announcement = {
  id: string;
  source: "myhome" | "lh" | "sh" | "gh";
  org: Org;
  title: string;
  region: Region;
  district?: string;
  /** 원문의 주택/공급 유형 이름 */
  typeRaw: string;
  /** 판정용으로 정리한 유형 */
  category: Category;
  /** 공고 제목에서 읽은 공급대상 (없으면 일반) */
  targets: Target[];
  status?: string;
  noticeDate?: string; // YYYY-MM-DD
  receiptStart?: string;
  receiptEnd?: string;
  winnerDate?: string;
  url?: string;
  /** LH 공고번호. 마이홈과 LH API에 같은 공고가 있을 때 묶는 데 써요. */
  lhPanId?: string;
  /** 정정공고로 몇 번 바뀌었는지, 맨 처음 공고의 id (정정공고를 원공고와 묶은 경우) */
  corrections?: number;
  originalId?: string;
  /** 묶인 이전 공고 (최근 순). 원공고는 맨 끝 */
  history?: { id: string; title: string; noticeDate?: string; url?: string }[];
};

export type Category =
  | "행복주택"
  | "국민임대"
  | "영구임대"
  | "통합공공임대"
  | "매입임대"
  | "전세임대"
  | "장기전세"
  | "공공임대(분양전환)"
  | "공공지원민간임대"
  | "청년안심주택"
  | "기타";

export type Target = "청년" | "신혼부부" | "대학생" | "고령자" | "다자녀" | "특정 대상" | "일반";

export type Marital = "single" | "married" | "engaged";
export type AssetBand = "under50m" | "50m-100m" | "100m-200m" | "over200m";
export type Situation = "직장인" | "대학생" | "취업준비생" | "자영업";

/** 본인인증으로 받은 값 */
export type Identity = {
  method: "pass" | "sms";
  name: string;
  birth: string; // YYYY-MM-DD
  gender: "여" | "남";
  phone: string;
  foreigner: boolean;
  verifiedAt: string;
};

/** 공공서류에서 읽은 값 (문서 id → 값) */
export type DocValues = {
  resident?: { address: string; region: Region | "기타"; movedInAt: string; firstMovedInRegionAt: string; isHead: boolean; members: number };
  marriage?: { marital: Marital; marriedAt?: string };
  family?: { children: number };
  income?: { annual: number; monthly: number; pctOfUrbanAvg: number };
  healthQual?: { employer: string; months: number };
  healthPay?: { monthlyPremium: number };
  localTax?: { homeless: boolean };
  car?: { owns: boolean; value: number };
  subscription?: { years: number; count: number };
  welfare?: { classes: string[] };
};

export type Transport = "subway" | "bus" | "car" | "bike" | "walk";
export const TRANSPORT_LABEL: Record<Transport, string> = { subway: "지하철", bus: "버스", car: "자가용", bike: "자전거", walk: "도보" };

export type Manual = {
  situation?: Situation;
  assetBand?: AssetBand;
  /** 직장·학교 위치 (출퇴근 거리 계산에 써요) */
  workplace?: string;
  /** 생활·이동 정보 (사용자가 직접 입력) */
  hasSubscription?: boolean;
  hasCar?: boolean;
  transport?: Transport[];
  maxCommuteMin?: number;
  pregnant?: boolean;
  weddingPlannedAt?: string;
  /** 배우자(예비 배우자)도 소득이 있어요 (맞벌이 소득 기준 적용) */
  dualIncome?: boolean;
};

export type Profile = {
  identity?: Identity;
  email?: string;
  agreements?: { terms: boolean; privacy: boolean; sensitive: boolean; notify: boolean; marketing: boolean };
  docJob?: DocJob;
  docs: DocValues;
  manual: Manual;
  manualEntry?: boolean;
  completedAt?: string;
  /** 내 정보에서 서류를 다시 불러온 시각 */
  docsRefreshedAt?: string;
  /** 배우자 연결 (배우자가 각자 가입한 뒤 서류 공유를 승인하면 linked) */
  spouse?: SpouseLink;
  /** 테스트 계정 B·C의 배우자 연결을 미리 채웠는지 */
  demoSpouseSeeded?: boolean;
  /** 내 신청 관리: 공고 id → 상태 */
  applications?: Record<string, Application>;
};

export type SpouseShare = {
  name: string;
  income?: { monthly: number; pctOfUrbanAvg: number };
  homeless?: boolean;
  car?: { owns: boolean; value: number };
  items: string[];
  approvedAt: string;
};

export type SpouseLink = {
  code: string;
  email?: string;
  invitedAt: string;
  status: "invited" | "linked";
  share?: SpouseShare;
};

export type ApplicationStatus = "관심" | "신청완료" | "서류제출" | "당첨" | "미당첨";

export type Application = {
  status: ApplicationStatus;
  updatedAt: string;
  /** 목록이 바뀌어도 일정을 보여줄 수 있게 담을 때의 공고 정보를 같이 둬요 */
  title: string;
  org: Org;
  category: Category;
  url?: string;
  receiptStart?: string;
  receiptEnd?: string;
  winnerDate?: string;
  /** 공고에 일정이 없을 때 사용자가 공고문을 보고 직접 넣은 날짜 */
  custom?: { receiptStart?: string; receiptEnd?: string; docsDue?: string; winnerDate?: string };
  memo?: string;
  /** 공고문에서 고른 호실 (같은 공고 안에서는 한 곳만 신청할 수 있어요) */
  unit?: { complex: string; houseType: string; target: string; exclusiveArea: number | null; deposit: number | null; monthlyRent: number | null };
};

export type DocId =
  | "resident"
  | "marriage"
  | "family"
  | "income"
  | "healthQual"
  | "healthPay"
  | "localTax"
  | "car"
  | "subscription"
  | "welfare";

export type DocJob = {
  startedAt: number;
  authMethod: string;
  selected: DocId[];
  /** 추가 인증을 마친 시각 등 사용자의 조치 */
  extraAuthAt?: number;
  retryAt?: Partial<Record<DocId, number>>;
};
