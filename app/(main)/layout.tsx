import { auth, signOut } from "@/auth";
import { Providers } from "@/components/Providers";
import { AppNav } from "@/components/AppNav";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  async function logout() {
    "use server";
    await signOut({ redirectTo: "/" });
  }
  return (
    <Providers session={session} userId={session?.user?.id || session?.user?.email || "guest"}>
      <AppNav userName={session?.user?.name ?? session?.user?.email ?? undefined} logout={logout} />
      <div className="app-body">{children}</div>
    </Providers>
  );
}
