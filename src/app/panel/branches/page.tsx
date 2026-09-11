"use client";

import { useState, useEffect, useCallback } from "react";
import { vibrate } from "@/lib/vibrate";
import { StaffAccess } from "@/components/staff-access";
import { frontendRequest } from "@/lib/frontend-api";
import { PanelNav } from "@/components/panel-nav";
import { PageHeading } from "@/components/page-heading";
import { LoadingState } from "@/components/async-state";

interface Branch {
  id: string;
  name: string;
  slug: string;
  active: boolean;
}

export default function BranchesPage() {
  return <StaffAccess admin><Branches /></StaffAccess>;
}
function Branches() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [creating, setCreating] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const fetchBranches = useCallback(async () => {
    try {
      const data = await frontendRequest("/api/admin/branches");
      setBranches(data.branches);
      setError("");
    } catch {
      setError("Şubeler yüklenemedi");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setError("");
    setMessage("");

    try {
      const data = await frontendRequest("/api/admin/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), slug: newSlug.trim() }),
      });

      vibrate(10);
      setNewName("");
      setNewSlug("");
      setShowCreate(false);
      setBranches(prev => [...prev, data.branch]);
      setMessage(`${data.branch.name} şubesi oluşturuldu.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bağlantı hatası");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdate = async (id: string) => {
    if (updating) return;
    setUpdating(true); setError(""); setMessage("");
    try {
      const data = await frontendRequest(`/api/admin/branches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim() }),
      });

      vibrate(10);
      setEditingId(null);
      setBranches(prev => prev.map(b => b.id === id ? data.branch : b));
      setMessage(`${data.branch.name} şubesi güncellendi.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bağlantı hatası");
    } finally { setUpdating(false); }
  };

  const handleToggleActive = async (id: string, currentActive: boolean) => {
    if (updating) return;
    setUpdating(true); setError(""); setMessage("");
    try {
      const data = await frontendRequest(`/api/admin/branches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !currentActive }),
      });

      vibrate(10);
      setBranches(prev => prev.map(b => b.id === id ? data.branch : b));
      setMessage(`${data.branch.name} ${data.branch.active ? "aktifleştirildi" : "devre dışı bırakıldı"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bağlantı hatası");
    } finally { setUpdating(false); }
  };

  if (loading) {
    return (
      <><PanelNav admin /><main className="admin-content" aria-busy="true"><PageHeading section="İşletme / Lokasyonlar" title="Şubeler" description="Şube adlarını, bağlantılarını ve servis durumunu yönetin." /><LoadingState label="Şubeler yükleniyor" rows={3} /></main></>
    );
  }

  return (
    <><PanelNav admin /><main className="admin-content">
      <PageHeading section="İşletme / Lokasyonlar" title="Şubeler" description="Şube adlarını, bağlantılarını ve servis durumunu yönetin." actions={
        <button
          disabled={creating || updating}
          onClick={() => setShowCreate(true)}
           className="btn btn-primary"
        >
          + Yeni Şube
        </button>
      } />

      {error && (
        <div role="alert" className="notice notice-danger mb-4 flex items-center justify-between">
          {error}
          <button
            onClick={() => setError("")}
            className="btn btn-ghost btn-sm ml-2"
            aria-label="Hata mesajını kapat"
          >
            ×
          </button>
        </div>
      )}
      {message && <p role="status" className="notice notice-success mb-4">{message}</p>}

      <fieldset disabled={creating || updating} className="disabled:opacity-70">
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="form-panel mb-6 space-y-4"
        >
          <div>
            <label htmlFor="branch-create-name" className="field-label">
              Şube Adı
            </label>
            <input
              id="branch-create-name"
              required
              maxLength={100}
              type="text"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setNewSlug(
                  e.target.value
                    .toLowerCase()
                    .replace(/ğ/g, "g")
                    .replace(/ü/g, "u")
                    .replace(/ş/g, "s")
                    .replace(/ı/g, "i")
                    .replace(/ö/g, "o")
                    .replace(/ç/g, "c")
                    .replace(/[^a-z0-9\s-]/g, "")
                    .replace(/\s+/g, "-")
                    .replace(/-+/g, "-")
                );
              }}
              className="field-input"
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="branch-create-slug" className="field-label">Bağlantı adı (slug)</label>
            <input
              id="branch-create-slug"
              required
              maxLength={100}
              type="text"
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              className="field-input"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating || !newName.trim() || !newSlug.trim()}
              className="btn btn-primary"
            >
              {creating ? "Oluşturuluyor..." : "Oluştur"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setNewName("");
                setNewSlug("");
              }}
              className="btn btn-ghost"
            >
              İptal
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {branches.map((branch) => (
          <div
            key={branch.id}
            className="py-6 border-b border-line"
          >
            {editingId === branch.id ? (
              <div className="space-y-3">
                <input
                  aria-label="Şube adı"
                  maxLength={100}
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="field-input"
                />
                <p className="text-sm text-muted">Bağlantı adı: /{branch.slug} · değiştirilemez</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleUpdate(branch.id)}
                    className="btn btn-primary btn-sm"
                  >
                    Kaydet
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="btn btn-ghost btn-sm"
                  >
                    İptal
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-4 items-center justify-between">
                <div className="min-w-0 break-words">
                  <div className="font-semibold">{branch.name}</div>
                  <div className="text-sm text-muted mt-1">
                    /{branch.slug} · {branch.active ? "Aktif" : "Devre dışı"}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      setEditingId(branch.id);
                      setEditName(branch.name);
                    }}
                    className="btn btn-ghost btn-sm"
                  >
                    Düzenle
                  </button>
                  <button
                    onClick={() => handleToggleActive(branch.id, branch.active)}
                    className={`btn btn-sm ${branch.active ? "btn-danger" : "btn-ready"}`}
                  >
                    {branch.active ? "Devre Dışı Bırak" : "Aktifleştir"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {branches.length === 0 && (
          <div className="text-muted py-12">
            Henüz şube eklenmemiş. Servise başlamak için yeni bir şube oluşturun.
          </div>
        )}
      </div>
      </fieldset>
    </main></>
  );
}
