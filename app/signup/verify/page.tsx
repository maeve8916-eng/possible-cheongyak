"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useProfile } from "@/lib/profileStore";
import type { Identity } from "@/lib/types";

type Modal = null | { method: "pass" | "sms"; step: "form" | "waiting" | "code" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function VerifyPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { profile, ready, update, persona } = useProfile();
  const TEST_IDENTITY = persona.identity;
  const [modal, setModal] = useState<Modal>(null);
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [agree, setAgree] = useState({ terms: false, privacy: false, sensitive: false, notify: true, marketing: false });
  const [code, setCode] = useState("");

  useEffect(() => {
    if (!ready) return;
    setEmail(profile.email ?? session?.user?.email ?? "");
    if (profile.agreements) setAgree(profile.agreements);
  }, [ready, session?.user?.email]); // eslint-disable-line react-hooks/exhaustive-deps

  const id = profile.identity;
  const emailOk = EMAIL_RE.test(email);
  const requiredOk = agree.terms && agree.privacy && agree.sensitive;
  const allOn = Object.values(agree).every(Boolean);
  const canNext = Boolean(id) && emailOk && requiredOk;

  function complete(method: "pass" | "sms") {
    const identity: Identity = { ...TEST_IDENTITY, method, verifiedAt: new Date().toISOString() };
    update((p) => ({ ...p, identity }));
    setModal(null);
    setCode("");
  }

  function next() {
    update((p) => ({ ...p, email, agreements: agree }));
    router.push("/signup/documents");
  }

  // 실제 인증 연동 전: 인증·약관을 한 번에 채우고 다음 단계로
  function skip() {
    const identity: Identity = id ?? { ...TEST_IDENTITY, method: "pass", verifiedAt: new Date().toISOString() };
    const agreements = { ...agree, terms: true, privacy: true, sensitive: true };
    const mail = emailOk ? email : session?.user?.email ?? profile.email ?? email;
    update((p) => ({ ...p, identity, email: mail, agreements }));
    router.push("/signup/documents");
  }

  return (
    <main className="page w-720">
      <h1 className="title">본인 확인을 해주세요</h1>
      <p className="lead">자격 판정에 필요한 이름·생년월일을 정확히 받기 위해서예요. 주민등록번호는 받지 않아요.</p>

      <section className="card">
        <h2>본인인증</h2>
        {!id && <p className="hint" style={{ fontSize: 15 }}>인증 방법을 고르면 이름·생년월일·휴대폰 번호가 자동으로 채워져요.</p>}
        <div className="grid2">
          <button type="button" className={id ? "choice" : "btn btn-primary"} style={{ height: 56, fontSize: 16 }} aria-pressed={id?.method === "pass"} onClick={() => setModal({ method: "pass", step: "form" })}>
            {id ? "PASS 인증" : "PASS로 인증하기"}
          </button>
          <button type="button" className="choice" aria-pressed={id?.method === "sms"} onClick={() => setModal({ method: "sms", step: "form" })}>
            {id ? "휴대폰 문자 인증" : "휴대폰 문자로 인증하기"}
          </button>
        </div>
        <div className="divider" />
        <dl className="grid2" style={{ gap: "12px 24px", margin: 0 }}>
          {[
            ["이름", id?.name],
            ["생년월일 · 성별", id && `${id.birth.replaceAll("-", ".")} · ${id.gender}`],
            ["휴대폰", id?.phone],
            ["내·외국인", id && (id.foreigner ? "외국인" : "내국인")],
          ].map(([k, v]) => (
            <div key={k} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <dt className="small">{k}</dt>
              <dd style={{ margin: 0, fontSize: 16, fontWeight: v ? 500 : 400, color: v ? "var(--ink)" : "var(--muted)" }}>{v || "인증 후 채워져요"}</dd>
            </div>
          ))}
        </dl>
        {id && <div className="ok" style={{ fontSize: 14 }} role="status">본인인증으로 확인했어요</div>}
      </section>

      <section className="card">
        <label htmlFor="email" style={{ fontSize: 19, fontWeight: 700 }}>
          이메일 <span style={{ fontSize: 14, color: "var(--danger)", fontWeight: 500 }}>필수</span>
        </label>
        <input id="email" type="email" className="input" value={email} autoComplete="email"
          onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)}
          aria-invalid={touched && !emailOk} aria-describedby="email-help" />
        {touched && !emailOk ? (
          <span id="email-help" className="err">이메일 주소를 확인해 주세요. 예: name@example.com</span>
        ) : (
          <span id="email-help" className="hint">
            {session?.user?.email ? "로그인한 계정에서 가져왔어요. " : ""}접수·발표 알림을 이 주소로 보내요.
          </span>
        )}
      </section>

      <section className="card">
        <label className="check" style={{ fontSize: 17, fontWeight: 700 }}>
          <input type="checkbox" checked={allOn} onChange={(e) => { const v = e.target.checked; setAgree({ terms: v, privacy: v, sensitive: v, notify: v, marketing: v }); }} />
          전체 동의
        </label>
        <div className="divider" />
        {([
          ["terms", "[필수] 서비스 이용약관"],
          ["privacy", "[필수] 개인정보 수집·이용"],
          ["sensitive", "[필수] 민감정보(소득·재산·수급 여부) 처리"],
          ["notify", "[선택] 접수·발표 알림 받기: 이메일 · 앱 푸시 · 카카오 알림톡"],
          ["marketing", "[선택] 이벤트·정보성 소식 받기"],
        ] as const).map(([k, label]) => (
          <label key={k} className="check">
            <input type="checkbox" checked={agree[k]} onChange={(e) => setAgree((a) => ({ ...a, [k]: e.target.checked }))} />
            {label}
          </label>
        ))}
      </section>

      <button type="button" className="btn btn-primary" disabled={!canNext} onClick={next}>
        {id ? "다음" : "본인인증 후 다음으로"}
      </button>
      {!canNext && (
        <button type="button" className="btn btn-text" onClick={skip}>
          인증 건너뛰고 다음으로
        </button>
      )}

      {modal && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="auth-title" onKeyDown={(e) => e.key === "Escape" && setModal(null)}>
          <div className="modal">
            <h2 id="auth-title">{modal.method === "pass" ? "PASS 인증" : "휴대폰 문자 인증"}</h2>
            {modal.step === "form" && (
              <>
                <div className="field"><label htmlFor="m-carrier">통신사</label>
                  <select id="m-carrier" className="input" defaultValue="SKT"><option>SKT</option><option>KT</option><option>LG U+</option><option>알뜰폰</option></select>
                </div>
                <div className="field"><label htmlFor="m-name">이름</label><input id="m-name" className="input" defaultValue={TEST_IDENTITY.name} /></div>
                <div className="field"><label htmlFor="m-phone">휴대폰 번호</label><input id="m-phone" className="input" inputMode="tel" defaultValue={TEST_IDENTITY.phone} /></div>
                <button type="button" className="btn btn-primary" onClick={() => setModal({ ...modal, step: modal.method === "pass" ? "waiting" : "code" })}>
                  {modal.method === "pass" ? "PASS 앱으로 인증 요청" : "인증번호 받기"}
                </button>
              </>
            )}
            {modal.step === "waiting" && (
              <>
                <div className="spinner" aria-hidden="true" />
                <p className="lead" style={{ textAlign: "center" }}>휴대폰의 PASS 앱에서 인증을 마친 뒤<br />아래 버튼을 눌러 주세요.</p>
                <button type="button" className="btn btn-primary" onClick={() => complete("pass")}>인증 완료</button>
              </>
            )}
            {modal.step === "code" && (
              <>
                <p className="hint" style={{ fontSize: 15 }}>{TEST_IDENTITY.phone}로 보낸 6자리 숫자를 넣어 주세요.</p>
                <div className="field"><label htmlFor="m-code">인증번호</label>
                  <input id="m-code" className="input" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus />
                </div>
                <button type="button" className="btn btn-primary" disabled={code.length !== 6} onClick={() => complete("sms")}>확인</button>
              </>
            )}
            <button type="button" className="btn btn-text" onClick={() => setModal(null)}>취소</button>
          </div>
        </div>
      )}
    </main>
  );
}
