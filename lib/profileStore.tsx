"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Profile } from "./types";

/**
 * 가입 중 입력값은 지금은 이 브라우저(localStorage)에만 저장해요.
 * 서버 DB를 붙이면 이 저장소만 바꾸면 됩니다.
 */
const empty: Profile = { docs: {}, manual: {} };

type Ctx = { profile: Profile; ready: boolean; update: (fn: (p: Profile) => Profile) => void; reset: () => void };
const ProfileContext = createContext<Ctx | null>(null);

export function ProfileProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const key = `doeneun:profile:${userId}`;
  const [profile, setProfile] = useState<Profile>(empty);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setProfile({ ...empty, ...JSON.parse(raw) });
    } catch {
      /* 저장소를 못 쓰는 환경이면 메모리로만 진행 */
    }
    setReady(true);
  }, [key]);

  const update = useCallback(
    (fn: (p: Profile) => Profile) => {
      setProfile((prev) => {
        const next = fn(prev);
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {}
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

  return <ProfileContext.Provider value={{ profile, ready, update, reset }}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}
