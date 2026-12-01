import Image from "next/image";
import type { Metadata } from "next";
import { safeNext } from "@/lib/auth/access";
import { isAuthConfigured, readAuthConfig } from "@/lib/auth/config";
import { LoginForm } from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Entrar · Depth30" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const configured = isAuthConfigured(readAuthConfig());

  return (
    <main className="flex flex-1 flex-col items-center px-4 py-16 sm:px-6">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <h1 className="flex items-center gap-3 text-3xl font-bold">
          {/* /icon/ is public, so the logo loads before signing in. */}
          <Image src="/icon/192.png" alt="" width={48} height={48} className="rounded-xl" priority />
          Depth30
        </h1>
        {configured ? (
          <LoginForm next={safeNext(typeof next === "string" ? next : null)} />
        ) : (
          <p role="alert" className="rounded-xl border border-muted bg-surface p-4 text-status-red">
            La autenticación no está configurada. Define APP_PASSWORD_HASH y
            SESSION_SECRET en el entorno.
          </p>
        )}
      </div>
    </main>
  );
}
