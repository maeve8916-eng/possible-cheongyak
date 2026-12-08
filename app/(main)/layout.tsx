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
  const demo = session?.user?.id?.match(/^demo-([abc])$/)?.[1] as "a" | "b" | "c" | undefined;
  return (
    <Providers session={session} userId={session?.user?.id || session?.user?.email || "guest"}>
      <AppNav userName={session?.user?.name ?? session?.user?.email ?? undefined} logout={logout} persona={demo} switchPersona={switchPersona} />
      <div className="app-body">{children}</div>
    </Providers>
  );
}
