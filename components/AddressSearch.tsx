"use client";

import { useCallback, useState } from "react";

declare global {
  interface Window {
    daum?: { Postcode: new (o: { oncomplete: (d: { roadAddress: string; jibunAddress: string; sido: string; sigungu: string; bname: string }) => void }) => { open: () => void } };
  }
}

const SRC = "https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

function loadScript(): Promise<void> {
  if (window.daum?.Postcode) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("주소 검색을 불러오지 못했어요"));
    document.head.appendChild(s);
  });
}

/** 카카오(다음) 우편번호 서비스로 실제 주소를 검색해요. 키가 필요 없어요. */
export function AddressSearch({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [error, setError] = useState("");
  const open = useCallback(async () => {
    setError("");
    try {
      await loadScript();
      new window.daum!.Postcode({
        oncomplete: (d) => onChange(d.roadAddress || d.jibunAddress),
      }).open();
    } catch (e) {
      setError(e instanceof Error ? e.message : "주소 검색을 열지 못했어요");
    }
  }, [onChange]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <input id={id} className="input" style={{ flex: 1, minWidth: 0 }} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="btn btn-secondary btn-sm" style={{ height: 52 }} onClick={open}>주소 검색</button>
      </div>
      {error && <span className="err">{error}. 직접 입력해 주세요.</span>}
    </div>
  );
}
