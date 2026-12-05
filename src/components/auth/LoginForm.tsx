"use client";

import { useRef, useState, type FormEvent } from "react";

const FIELD_CLASS =
  "min-h-11 w-full rounded-lg border border-muted bg-background px-3 py-2 outline-none focus:border-accent";
const LABEL_CLASS = "text-xs uppercase tracking-wide text-muted-foreground";

type ErrorBody = { error?: string };

export function LoginForm({ next }: { next: string }) {
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (res.ok) {
        // Full navigation so the proxy sees the new cookie on every request.
        window.location.assign(next);
        return;
      }
      const body = (await res.json().catch(() => ({}))) as ErrorBody;
      setError(body.error ?? "No se pudo iniciar sesión");
    } catch {
      setError("No se pudo iniciar sesión");
    }
    setPending(false);
    inputRef.current?.focus();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-muted bg-surface p-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="password" className={LABEL_CLASS}>
          Contraseña
        </label>
        <input
          ref={inputRef}
          id="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError(null);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "login-error" : undefined}
          className={FIELD_CLASS}
        />
      </div>
      {error && (
        <p id="login-error" role="alert" className="text-sm text-status-red">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || password.length === 0}
        className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-accent-foreground transition-colors enabled:hover:bg-accent/85 disabled:opacity-50"
      >
        {pending ? "Entrando" : "Entrar"}
      </button>
    </form>
  );
}
