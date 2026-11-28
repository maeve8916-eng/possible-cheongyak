"use client";

import { SessionProvider } from "next-auth/react";
import type { Session } from "next-auth";
import { ProfileProvider } from "@/lib/profileStore";

export function Providers({ session, userId, children }: { session: Session | null; userId: string; children: React.ReactNode }) {
  return (
    <SessionProvider session={session}>
      <ProfileProvider userId={userId}>{children}</ProfileProvider>
    </SessionProvider>
  );
}
