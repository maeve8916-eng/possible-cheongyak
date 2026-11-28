import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Providers } from "@/components/Providers";
import { Steps } from "@/components/Steps";

export default async function SignupLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/");
  return (
    <Providers session={session} userId={session.user.id || session.user.email || "me"}>
      <Steps />
      {children}
    </Providers>
  );
}
