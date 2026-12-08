"use client";

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { PERSONAS, personaProfile, type PersonaId } from "@/lib/testPersona";
import { profileKey, readJson, writeJson } from "@/lib/profileStore";
import type { Profile } from "@/lib/types";

const SHORT: Record<PersonaId, string> = { a: "청년", b: "신혼", c: "배우자" };

/** 테스트 계정끼리 바로 전환해요. 아직 가입 전인 퍼소나는 가입을 마친 상태로 채워 둬요. */
export function PersonaSwitch({ current, action }: { current: PersonaId; action: (f: FormData) => Promise<void> }) {
  const path = usePathname();
  const form = useRef<HTMLFormElement>(null);

  function change(id: PersonaId) {
    if (id === current) return;
    const key = profileKey(`demo-${id}`);
    const saved = readJson<Profile>(key);
    if (!saved?.completedAt) writeJson(key, { ...personaProfile(PERSONAS[id]), applications: saved?.applications, spouse: saved?.spouse });
    form.current?.requestSubmit();
  }

  return (
    <form ref={form} action={action} className="persona-switch">
      <input type="hidden" name="to" value={path} />
      <label htmlFor="persona" className="small">퍼소나</label>
      <select id="persona" name="persona" className="input" defaultValue={current} onChange={(e) => change(e.target.value as PersonaId)}>
        {Object.values(PERSONAS).map((p) => (
          <option key={p.id} value={p.id} title={p.summary}>{p.id.toUpperCase()} · {SHORT[p.id]} {p.identity.name}</option>
        ))}
      </select>
    </form>
  );
}
