"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Profile, SpouseShare } from "./types";
import { demoSpouse, personaFor, personaProfile, type Persona } from "./testPersona";

/**
 * 가입 중 입력값과 신청 관리는 지금은 이 브라우저(localStorage)에만 저장해요.
 * 서버 DB를 붙이면 이 저장소만 바꾸면 됩니다.
 */
const empty: Profile = { docs: {}, manual: {} };

type Ctx = {
  userId: string;
  persona: Persona;
  profile: Profile;
  ready: boolean;
  update: (fn: (p: Profile) => Profile) => void;
  reset: () => void;
};
const ProfileContext = createContext<Ctx | null>(null);

export const profileKey = (userId: string) => `doeneun:profile:${userId}`;
export const inviteKey = (code: string) => `doeneun:invite:${code}`;
export const shareKey = (code: string) => `doeneun:spouse-share:${code}`;

export type Invite = { code: string; fromUserId: string; fromName: string; email?: string; createdAt: string };

export function readJson<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}
export function writeJson(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}

/** 배우자가 공유를 승인했으면 초대한 사람 프로필에 붙여요. */
function withSpouseShare(p: Profile): Profile {
  if (!p.spouse || p.spouse.status === "linked") return p;
  const share = readJson<SpouseShare>(shareKey(p.spouse.code));
  if (!share) return p;
  return {
    ...p,
    spouse: { ...p.spouse, status: "linked", share },
    manual: { ...p.manual, dualIncome: Boolean(share.income && share.income.monthly > 0) || p.manual.dualIncome },
  };
}

export function ProfileProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const key = profileKey(userId);
  const [profile, setProfile] = useState<Profile>(empty);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => {
      let saved = readJson<Profile>(key);
      // 테스트 계정은 서류를 불러오지 않아도 가입을 마친 상태(가짜 서류)로 시작해요.
      // 단, 회원가입 체험용 새 계정(demo-new-…)은 가입 전 상태로 시작해요.
      if (userId.startsWith("demo-") && !userId.startsWith("demo-new-") && !saved?.completedAt) {
        saved = { ...personaProfile(personaFor(userId)), applications: saved?.applications, spouse: saved?.spouse };
        writeJson(key, saved);
      }
      // B·C는 서로 배우자 연결을 마친 상태로 시작해요(한 번만 채우고, 연결 해제하면 그대로 둬요).
      if (saved && !saved.demoSpouseSeeded && /^demo-[bc]$/.test(userId)) {
        saved = { ...saved, demoSpouseSeeded: true, spouse: saved.spouse ?? demoSpouse(personaFor(userId).id) };
        writeJson(key, saved);
      }
      const next = withSpouseShare({ ...empty, ...(saved ?? {}) });
      if (saved && next !== saved) writeJson(key, next);
      setProfile(next);
    };
    load();
    setReady(true);
    // 다른 탭에서 배우자가 승인하면 바로 반영
    const onStorage = (e: StorageEvent) => {
      if (e.key === key || e.key?.startsWith("doeneun:spouse-share:")) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key, userId]);

  // 테스트 계정은 생활·이동 정보 예시를 채워 둬요(사용자가 바꾼 값은 그대로).
  const persona = personaFor(userId);
  const demo = userId.startsWith("demo-");
  const needsLife = demo && ready && Boolean(profile.completedAt) && profile.manual.transport === undefined;
  useEffect(() => {
    if (!needsLife) return;
    setProfile((prev) => {
      const life = Object.fromEntries(Object.entries(persona.life).filter(([k]) => prev.manual[k as keyof typeof prev.manual] === undefined));
      const next = { ...prev, manual: { ...life, ...prev.manual } };
      writeJson(key, next);
      return next;
    });
  }, [needsLife, persona, key]);

  const update = useCallback(
    (fn: (p: Profile) => Profile) => {
      setProfile((prev) => {
        const next = fn(prev);
        writeJson(key, next);
        return next;
      });
    },
    [key],
  );

  const reset = useCallback(() => {
    try {
      localStorage.removeItem(key);
    } catch {}
    setProfile(empty);
  }, [key]);


  return (
    <ProfileContext.Provider value={{ userId, persona, profile, ready, update, reset }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}
