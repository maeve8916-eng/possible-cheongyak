import { auth, enabledProviders, signIn, signOut } from "@/auth";
import { Providers } from "@/components/Providers";
import { AppNav } from "@/components/AppNav";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  async function logout() {
    "use server";
    await signOut({ redirectTo: "/" });
  }
  async function switchPersona(f: FormData) {
    "use server";
    const persona = String(f.get("persona"));
    const to = String(f.get("to") ?? "/home");
    if (!enabledProviders.demo || !/^[abc]$/.test(persona)) return;
    await signIn("demo", { persona, redirectTo: to.startsWith("/") && !to.startsWith("//") ? to : "/home" });
  }
  // 예전 테스트 로그인(demo-user 등)도 전환 메뉴를 보여주고 A로 취급해요.
  const uid = session?.user?.id ?? "";
  const demo = enabledProviders.demo && uid.startsWith("demo-") ? ((uid.match(/^demo-([abc])$/)?.[1] ?? "a") as "a" | "b" | "c") : undefined;
  return (
    <Providers session={session} userId={session?.user?.id || session?.user?.email || "guest"}>
      <AppNav userName={session?.user?.name ?? session?.user?.email ?? undefined} logout={logout} persona={demo} switchPersona={switchPersona} />
      <div className="app-body">{children}</div>
    </Providers>
  );
}
