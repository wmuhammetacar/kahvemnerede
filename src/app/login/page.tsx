"use client";

import { useState, useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { vibrate } from "@/lib/vibrate";
import { apiError } from "@/lib/frontend-api";
import { Gateway } from "@/components/ritual";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
        credentials: "include",
      });

      const data = await res.json();

      if (!res.ok) {
        vibrate(20);
        setError(apiError(data, "Geçersiz e-posta veya şifre"));
        setLoading(false);
        passwordRef.current?.select();
        return;
      }

      vibrate([10, 30, 10]);
      const me = await fetch("/api/auth/me", { credentials: "include" });
      if (!me.ok) throw new Error("Oturum doğrulanamadı");
      const session = await me.json();
      router.replace(session.user?.mustChangePassword ? "/change-password" : "/panel");
    } catch {
      setError("Bağlantı hatası. Lütfen tekrar deneyin.");
      setLoading(false);
    }
  }

  return (
    <Gateway>
      <div className="w-full">
        <div className="mb-10">
          <p className="eyebrow" style={{ color: "var(--luuq-accent)" }}>LUUQ OPERASYON</p>
          <h1 className="gateway-title">Servise hoş geldiniz.</h1>
          <p style={{ color: "var(--text-tertiary)", fontSize: 14, marginTop: 8 }}>Personel hesabınızla devam edin.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-email" className="field-label">
              E-posta
            </label>
            <input
              id="login-email"
              type="email"
              maxLength={254}
              placeholder="ornek@luuqcoffee.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError("");
              }}
              className="field-input"
              required
              autoFocus
              autoComplete="email"
              disabled={loading}
            />
          </div>

          <div className="relative">
            <label htmlFor="login-password" className="field-label">
              Şifre
            </label>
            <input
              id="login-password"
              ref={passwordRef}
              type={showPassword ? "text" : "password"}
              maxLength={128}
              placeholder="Şifre"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
              className="field-input"
              style={{ paddingRight: 48 }}
              required
              autoComplete="current-password"
              disabled={loading}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="password-toggle"
              style={{ color: "var(--text-tertiary)" }}
              aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
            >
              {showPassword ? (
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                </svg>
              ) : (
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              )}
            </button>
          </div>

          {error && (
            <div>
              <p className="notice notice-danger" role="alert">
                {error}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !email || !password}
            aria-busy={loading}
            className="btn btn-primary btn-lg"
            style={{ width: "100%", marginTop: 8 }}
          >
            {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>
      </div>
    </Gateway>
  );
}
