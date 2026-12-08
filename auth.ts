import NextAuth from "next-auth";
import type { Provider } from "next-auth/providers";
import Kakao from "next-auth/providers/kakao";
import Naver from "next-auth/providers/naver";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";

// 우리 서비스는 아이디/비밀번호를 만들지 않아요. 소셜 로그인만 씁니다.
// 키가 설정된 제공자만 켜져요.
const providers: Provider[] = [];
if (process.env.AUTH_KAKAO_ID) providers.push(Kakao);
if (process.env.AUTH_NAVER_ID) providers.push(Naver);
if (process.env.AUTH_GOOGLE_ID) providers.push(Google);

export const demoLoginEnabled = process.env.AUTH_DEMO_LOGIN === "true";
if (demoLoginEnabled) {
  providers.push(
    Credentials({
      id: "demo",
      name: "테스트 계정",
      credentials: { persona: {} },
      // 테스트 계정 A(미혼 청년)·B(맞벌이 신혼)·C(B의 배우자). 가짜 서류 데이터가 계정마다 달라요.
      authorize: async (c) => {
        // "new": 회원가입을 처음부터 체험하는 새 계정(매번 새 id라 가입 전 상태로 시작해요). 가짜 서류는 A와 같아요.
        if (c?.persona === "new") {
          const rand = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
          return { id: `demo-new-${rand}`, name: "김하늘", email: `test-new-${rand}@example.com` };
        }
        const id = (["a", "b", "c"] as const).find((x) => x === c?.persona) ?? "a";
        const names = { a: "김하늘", b: "박서준", c: "이지은" } as const;
        return { id: `demo-${id}`, name: names[id], email: `test-${id}@example.com` };
      },
    }),
  );
}

export const enabledProviders = {
  kakao: Boolean(process.env.AUTH_KAKAO_ID),
  naver: Boolean(process.env.AUTH_NAVER_ID),
  google: Boolean(process.env.AUTH_GOOGLE_ID),
  demo: demoLoginEnabled,
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt" },
  trustHost: true,
  pages: { signIn: "/" },
  callbacks: {
    jwt({ token, account }) {
      if (account) token.provider = account.provider;
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        (session.user as { provider?: string }).provider = token.provider as string | undefined;
      }
      return session;
    },
  },
});
