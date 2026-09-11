"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { StaffAccess } from "@/components/staff-access";
import { frontendRequest } from "@/lib/frontend-api";
import { PanelNav } from "@/components/panel-nav";
import { PageHeading } from "@/components/page-heading";

interface CompletedOrder {
  id: string;
  customerName: string;
  createdAt: string;
  readyAt?: string;
  completedAt?: string;
}

interface BranchOption {
  id: string;
  name: string;
}

export default function HistoryPage() {
  return <StaffAccess><History /></StaffAccess>;
}
function History() {
  const [orders, setOrders] = useState<CompletedOrder[]>([]);
  const [date, setDate] = useState("");
  const dateInitRef = useRef(false);
  const [customerName, setCustomerName] = useState("");
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [branchId, setBranchId] = useState("all");
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [error, setError] = useState("");

  const fetchHistory = useCallback(async (signal: AbortSignal) => {
    const params = new URLSearchParams();
    if (date) params.set("date", date);
    if (customerName) params.set("customerName", customerName);
    if (branchId !== "all") params.set("branchId", branchId);

    try {
      setLoading(true);
      setError("");
      setOrders([]);
      const data = await frontendRequest(`/api/history?${params}`, { signal });
      if (!signal.aborted) {
        setOrders(data.orders || []);
      }
    } catch {
      if (!signal.aborted) setError("Geçmiş yüklenemedi. Filtreleri değiştirin veya sayfayı yenileyin.");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [date, customerName, branchId]);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.role) setUserRole(data.user.role);
      })
      .catch(() => {});

    fetch("/api/admin/branches", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.branches) {
          setBranches(data.branches);
          if (!dateInitRef.current) {
            const tz = data.branches[0]?.timezone || "Europe/Istanbul";
            const now = new Date();
            const localDate = new Intl.DateTimeFormat("sv-SE", { timeZone: tz }).format(now);
            setDate(localDate);
            dateInitRef.current = true;
          }
        }
      })
      .catch(() => {});

  }, []);

  useEffect(() => {
    if (!dateInitRef.current || !date) return;
    const controller = new AbortController();
    fetchHistory(controller.signal);
    return () => controller.abort();
  }, [fetchHistory, date]);

  function formatDuration(createdAt: string, completedAt?: string) {
    if (!completedAt) return "-";
    const diff = Math.floor(
      (new Date(completedAt).getTime() - new Date(createdAt).getTime()) / 1000
    );
    const m = Math.floor(diff / 60);
    const s = diff % 60;
    if (m > 0) return `${m}dk ${s}s`;
    return `${s}s`;
  }

  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return (
    <div className="app-surface">
      <PanelNav admin={userRole === "ADMIN"} />
      <main className="admin-content">
        <PageHeading section="Servis / Arşiv" title="Geçmiş Siparişler" description="Tamamlanan siparişleri tarih, ad soyad ve şubeye göre inceleyin." />
        {error && <p role="alert" className="notice notice-danger mb-4">{error}</p>}
        {/* Filters */}
        <div className="flex flex-wrap gap-3 mb-6">
          <div className="flex-1 min-w-[140px]">
            <label htmlFor="history-date" className="field-label">
              Tarih
            </label>
            <input
              id="history-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="field-input"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label htmlFor="history-search" className="field-label">
              Ad soyad ara
            </label>
            <input
              id="history-search"
              type="text"
              maxLength={100}
              placeholder="Müşterinin adı soyadı"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="field-input"
            />
          </div>
          {userRole === "ADMIN" && branches.length > 0 && (
            <div className="w-40">
              <label htmlFor="history-branch" className="field-label">
                Şube
              </label>
              <select
                id="history-branch"
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="field-input"
              >
                <option value="all">Tüm Şubeler</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Summary */}
        {orders.length > 0 && (
          <div className="flex flex-wrap items-center gap-4 mb-4 text-sm text-muted">
            <span>{orders.length} sipariş</span>
            <span>•</span>
            <span>
              Toplam süre:{" "}
              {(() => {
                const total = orders.reduce((acc, o) => {
                  if (!o.completedAt) return acc;
                  return (
                    acc +
                    (new Date(o.completedAt).getTime() -
                      new Date(o.createdAt).getTime())
                  );
                }, 0);
                const m = Math.floor(total / 60000);
                return `${Math.floor(m / 60)}sa ${m % 60}dk`;
              })()}
            </span>
          </div>
        )}

        {/* Table */}
        {loading ? (
          <div className="space-y-2" role="status" aria-label="Siparişler yükleniyor" aria-busy="true">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-14 skeleton" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="py-20 text-center animate-fade-in">
            <h2 className="text-2xl mb-4">Henüz bir kayıt yok.</h2>
            <p className="text-muted text-sm">Bu tarihte sipariş bulunamadı. Farklı bir tarih veya ad soyad deneyin.</p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-4 md:mx-0">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="text-left py-3 px-4 md:px-3 font-semibold">
                    Ad soyad
                  </th>
                  <th className="text-left py-3 px-4 md:px-3 font-semibold">
                    Saat
                  </th>
                  <th className="text-left py-3 px-4 md:px-3 font-semibold hidden sm:table-cell">
                    Hazır
                  </th>
                  <th className="text-left py-3 px-4 md:px-3 font-semibold">
                    Teslim
                  </th>
                  <th className="text-right py-3 px-4 md:px-3 font-semibold">
                    Süre
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="border-b border-line"
                  >
                    <td className="py-3 px-4 md:px-3 font-semibold break-words min-w-40 max-w-80">
                      {order.customerName}
                    </td>
                    <td className="py-3 px-4 md:px-3">
                      {formatTime(order.createdAt)}
                    </td>
                    <td className="py-3 px-4 md:px-3 hidden sm:table-cell">
                      {order.readyAt ? formatTime(order.readyAt) : "-"}
                    </td>
                    <td className="py-3 px-4 md:px-3">
                      {order.completedAt ? formatTime(order.completedAt) : "-"}
                    </td>
                    <td className="py-3 px-4 md:px-3 tabular-nums text-right">
                      {formatDuration(order.createdAt, order.completedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
