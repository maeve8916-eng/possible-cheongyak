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
      credentials: {},
      authorize: async () => ({
        id: "demo-user",
        name: "테스트 사용자",
        email: "test@example.com",
      }),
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
