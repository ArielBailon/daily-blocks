"use client";

import { useRouter } from "next/navigation";

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      // Even if the request failed, the login page is the right place to land.
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <button type="button" onClick={logout} className={className}>
      Salir
    </button>
  );
}
