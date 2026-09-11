"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { frontendRequest } from "@/lib/frontend-api";
import { Gateway } from "@/components/ritual";
import { LoadingState } from "@/components/async-state";

export default function ChangePasswordPage() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [required, setRequired] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { signal: controller.signal }).then(async (res) => {
      if (res.status === 401) { router.replace("/login"); return; }
      if (!res.ok) throw new Error();
      const data = await res.json();
      setRequired(!!data.user.mustChangePassword);
      setLoaded(true);
    }).catch(() => { if (!controller.signal.aborted) setError("Oturum yüklenemedi. Sayfayı yenileyin."); });
    return () => controller.abort();
  }, [router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError("");
    if (newPassword !== confirm) { setError("Yeni şifreler eşleşmiyor."); return; }
    if (newPassword === currentPassword) { setError("Yeni şifreniz mevcut şifrenizden farklı olmalı."); return; }
    setPending(true);
    try {
      await frontendRequest("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword, newPassword }) });
      setCurrentPassword(""); setNewPassword(""); setConfirm("");
      router.replace("/panel"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Şifre değiştirilemedi."); }
    finally { setPending(false); }
  }

  return (
    <Gateway>
      <div className="w-full">
        <div className="mb-10">
          <p className="eyebrow" style={{ color: "var(--luuq-accent)" }}>HESAP GÜVENLİĞİ</p>
          <h1 className="gateway-title">Şifre değiştir</h1>
          <p style={{ color: "var(--text-tertiary)", fontSize: 14, marginTop: 8 }}>
            {required ? "Devam etmek için geçici şifrenizi değiştirin." : "Hesabınız için yeni bir şifre belirleyin."}
          </p>
          <p style={{ color: "var(--text-tertiary)", fontSize: 12, marginTop: 4 }}>En az 8 karakter, büyük harf, küçük harf ve rakam.</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <fieldset disabled={pending || !loaded} className="space-y-4" style={{ border: "none", padding: 0 }}>
            {!loaded && !error ? <LoadingState label="Oturum yükleniyor" rows={2} /> : null}
            <div>
              <label htmlFor="current-pw" className="field-label">Mevcut şifre</label>
              <input id="current-pw" required type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className="field-input" />
            </div>
            <div>
              <label htmlFor="new-pw" className="field-label">Yeni şifre</label>
              <input id="new-pw" required minLength={8} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}" type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="field-input" />
            </div>
            <div>
              <label htmlFor="confirm-pw" className="field-label">Yeni şifre tekrar</label>
              <input id="confirm-pw" required type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} className="field-input" />
            </div>
            <button type="submit" className="btn btn-primary btn-lg" style={{ width: "100%", marginTop: 8 }}>
              {pending ? "Kaydediliyor..." : "Şifreyi Değiştir"}
            </button>
          </fieldset>
          {error && <p role="alert" className="notice notice-danger">{error}</p>}
        </form>

        {loaded && !required && <Link href="/panel/settings" style={{ color: "var(--text-tertiary)", fontSize: 13, marginTop: 16, display: "block" }}>Ayarlara dön</Link>}
      </div>
    </Gateway>
  );
}
