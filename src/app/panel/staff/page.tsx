"use client";

import { useEffect, useState, type FormEvent } from "react";
import { StaffAccess } from "@/components/staff-access";
import { frontendRequest } from "@/lib/frontend-api";
import { PanelNav } from "@/components/panel-nav";
import { PageHeading } from "@/components/page-heading";
import { LoadingState } from "@/components/async-state";

interface Branch { id: string; name: string; active: boolean }
interface Staff { id: string; email: string; role: string; active: boolean; mustChangePassword: boolean; branch: { id: string; name: string } }
const inputClass = "field-input mt-2";

export default function StaffPage() {
  return <StaffAccess admin><StaffManagement /></StaffAccess>;
}
function StaffManagement() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selfId, setSelfId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("CASHIER");
  const [branchId, setBranchId] = useState("");
  const [editing, setEditing] = useState<Staff | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([frontendRequest("/api/admin/staff", { signal: controller.signal }), frontendRequest("/api/admin/branches", { signal: controller.signal }), frontendRequest("/api/auth/me", { signal: controller.signal })]).then(([people, locations, me]) => {
      if (controller.signal.aborted) return;
      setStaff(people.staff); setBranches(locations.branches); setSelfId(me.user.id);
      setBranchId(locations.branches.find((b: Branch) => b.active)?.id || "");
    }).catch(err => { if (!controller.signal.aborted) setError(err.message || "Personel yüklenemedi."); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function create(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError(""); setMessage("");
    try {
      const { user } = await frontendRequest("/api/admin/staff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: email.trim(), password, role, branchId }) });
      setStaff(prev => [...prev, user]); setEmail(""); setPassword("");
      setMessage("Personel oluşturuldu. Geçici şifreyi güvenli şekilde paylaşın; ilk girişte değiştirilmesi gerekir.");
    } catch (err) { setError(err instanceof Error ? err.message : "Personel oluşturulamadı."); }
    finally { setPending(false); }
  }
  async function update(person: Staff, changes: { role?: string; branchId?: string; active?: boolean }) {
    if (pending) return;
    setPending(true); setError(""); setMessage("");
    try {
      const { user } = await frontendRequest(`/api/admin/staff/${person.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(changes) });
      setStaff(prev => prev.map(p => p.id === user.id ? user : p)); setEditing(null); setMessage("Personel güncellendi.");
    } catch (err) { setError(err instanceof Error ? err.message : "Personel güncellenemedi."); }
    finally { setPending(false); }
  }
  return <><PanelNav admin /><main className="admin-content admin-split">
    <PageHeading section="İşletme / Ekip" title="Personel" description="Ekibinize hesap açın, şube ve yetki atamalarını yönetin." />
    {error && <p role="alert" className="notice notice-danger">{error}</p>}{message && <p role="status" className="notice notice-success">{message}</p>}
    {loading ? <LoadingState label="Personel yükleniyor" /> : <>
      <form onSubmit={create}><fieldset disabled={pending} className="space-y-4 border-b border-line pb-6"><h2 className="font-semibold text-lg">Yeni personel</h2>
        <label className="block text-sm">E-posta<input required type="email" autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} /></label>
        <label className="block text-sm">Geçici şifre<input required minLength={8} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className={inputClass} /><span className="block mt-2 text-muted">En az 8 karakter, büyük harf, küçük harf ve rakam. Güvenli bir kanaldan paylaşın.</span></label>
        <label className="block text-sm">Yetki<select value={role} onChange={e => setRole(e.target.value)} className={inputClass}><option value="CASHIER">Kasiyer</option><option value="ADMIN">Yönetici</option></select></label>
        <label className="block text-sm">Şube<select required value={branchId} onChange={e => setBranchId(e.target.value)} className={inputClass}><option value="">Şube seçin</option>{branches.filter(b => b.active).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
        <button disabled={pending || !branchId} className="btn btn-primary">{pending ? "İşleniyor..." : "Personel oluştur"}</button>
      </fieldset></form>
      <section aria-label="Personel listesi" className="divide-y divide-line">{staff.length === 0 && <p className="text-muted py-6">Henüz personel yok. İlk hesabı yeni personel formundan oluşturun.</p>}{staff.map(person => <article key={person.id} className="py-5 space-y-3">
        <h2 className="font-semibold break-all">{person.email}{person.id === selfId && " (siz)"}</h2>
        <p className="text-sm text-muted">{person.branch.name} / {person.role === "ADMIN" ? "Yönetici" : "Kasiyer"} / {person.active ? "Aktif" : "Devre dışı"}</p>
        {person.mustChangePassword && <p className="text-sm text-warning">İlk girişte şifre değişikliği gerekli</p>}
        {editing?.id === person.id ? <form onSubmit={e => { e.preventDefault(); void update(person, { role: editing.role, branchId: editing.branch.id }); }}><fieldset disabled={pending} className="space-y-3">
          <label className="block text-sm">Yetki<select value={editing.role} onChange={e => setEditing({ ...editing, role: e.target.value })} className={inputClass}><option value="CASHIER">Kasiyer</option><option value="ADMIN">Yönetici</option></select></label>
          <label className="block text-sm">Şube<select value={editing.branch.id} onChange={e => setEditing({ ...editing, branch: { ...editing.branch, id: e.target.value } })} className={inputClass}>{branches.map(b => <option key={b.id} value={b.id} disabled={!b.active && b.id !== person.branch.id}>{b.name}{!b.active ? " (devre dışı)" : ""}</option>)}</select></label>
          <div className="flex flex-wrap gap-2"><button className="btn btn-primary btn-sm">Kaydet</button><button type="button" onClick={() => setEditing(null)} className="btn btn-ghost btn-sm">İptal</button></div>
        </fieldset></form> : person.id !== selfId && <div className="flex flex-wrap gap-2"><button disabled={pending} onClick={() => setEditing(person)} className="btn btn-ghost btn-sm">Düzenle</button><button disabled={pending} onClick={() => { if (person.active && !window.confirm(`${person.email} hesabı devre dışı bırakılsın mı?`)) return; void update(person, { active: !person.active }); }} className={`btn btn-sm ${person.active ? "btn-danger" : "btn-ready"}`}>{person.active ? "Devre dışı bırak" : "Aktifleştir"}</button></div>}
      </article>)}</section>
    </>}
  </main></>;
}
