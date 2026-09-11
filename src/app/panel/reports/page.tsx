"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { formatDuration } from "@/lib/reports";
import { StaffAccess } from "@/components/staff-access";
import { frontendRequest } from "@/lib/frontend-api";
import { PanelNav } from "@/components/panel-nav";
import { PageHeading } from "@/components/page-heading";

interface Summary {
  total: number;
  completed: number;
  active: number;
  ready: number;
  avgPreparationMs: number | null;
  avgPickupMs: number | null;
  avgTotalMs: number | null;
  longWaitCount: number;
}

interface HourlyPoint {
  hour: number;
  count: number;
}

interface DailyPoint {
  date: string;
  count: number;
}

interface BranchRow {
  branchId: string;
  branchName: string;
  branchSlug: string;
  total: number;
  completed: number;
  active: number;
  ready: number;
  avgPreparationMs: number | null;
}

interface BranchOption {
  id: string;
  name: string;
}

interface ReportData {
  summary: Summary;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  branches: BranchRow[] | null;
  timezone: string;
  range: string;
  start: string;
  end: string;
}

const RANGE_OPTIONS = [
  { value: "today", label: "Bugün" },
  { value: "7d", label: "Son 7 gün" },
  { value: "30d", label: "Son 30 gün" },
];

export default function ReportsPage() {
  return <StaffAccess admin><Reports /></StaffAccess>;
}
function Reports() {
  const router = useRouter();
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [range, setRange] = useState("today");
  const [branchId, setBranchId] = useState("all");
  const [branches, setBranches] = useState<BranchOption[]>([]);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => {
        if (res.status === 401) {
          router.push("/login");
          return null;
        }
        return res.json();
      })
      .then((meData) => {
        if (meData?.user?.role !== "ADMIN") {
          router.push("/panel");
          return;
        }
      })
      .catch(() => {});
  }, [router]);

  const fetchBranches = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/branches", { credentials: "include" });
      if (res.ok) {
        const d = await res.json();
        setBranches(d.branches || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const fetchReport = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError("");
    setData(null);
    try {
      const params = new URLSearchParams({ range, branchId });
      const d = await frontendRequest(`/api/reports/summary?${params}`, { signal });
      if (!signal.aborted) setData(d);
    } catch {
      if (!signal.aborted) setError("Rapor yüklenemedi");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [range, branchId]);

  useEffect(() => {
    const controller = new AbortController();
    fetchReport(controller.signal);
    return () => controller.abort();
  }, [fetchReport]);

  const handleExportCsv = useCallback(() => {
    const params = new URLSearchParams({ range, branchId });
    window.open(`/api/reports/export?${params}`, "_blank");
  }, [range, branchId]);

  const maxHourly = data ? Math.max(...data.hourly.map((h) => h.count), 1) : 1;
  const maxDaily = data
    ? Math.max(...data.daily.map((d) => d.count), 1)
    : 1;

  return (
    <div className="app-surface">
      <PanelNav admin />
      <main className="admin-content space-y-8">
        <PageHeading section="Servis / Performans" title="Raporlar" description="Sipariş hacmini, hazırlama ve teslim sürelerini inceleyin." actions={
            <button
              onClick={handleExportCsv}
              disabled={loading || !data}
              className="btn btn-ghost"
            >
              CSV İndir
            </button>
        } />
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="segmented-control" role="group" aria-label="Rapor dönemi">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setRange(opt.value)}
                aria-pressed={range === opt.value}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Rapor şubesi"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="field-input report-branch"
          >
            <option value="all">Tüm Şubeler</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div role="alert" className="notice notice-danger">
            {error}
          </div>
        )}

        {loading && !data && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3" role="status" aria-label="Rapor yükleniyor" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-24 skeleton"
              />
            ))}
          </div>
        )}

        {data && (
          <>
            {/* Summary Cards */}
            <div className="report-kpis">
              <SummaryCard
                label={range === "today" ? "Bugünkü Sipariş" : "Dönem Siparişi"}
                value={String(data.summary.total)}
              />
              <SummaryCard
                label="Ortalama Hazırlama"
                value={
                  data.summary.avgPreparationMs != null
                    ? formatDuration(data.summary.avgPreparationMs)
                    : "-"
                }
              />
              <SummaryCard
                label="Ortalama Teslim"
                value={
                  data.summary.avgPickupMs != null
                    ? formatDuration(data.summary.avgPickupMs)
                    : "-"
                }
              />
              <SummaryCard
                label="Aktif"
                value={String(data.summary.active)}
                accent={data.summary.active > 0}
              />
              <SummaryCard
                label="Hazır"
                value={String(data.summary.ready)}
                accent={data.summary.ready > 0}
              />
              <SummaryCard
                label="Tamamlanan"
                value={String(data.summary.completed)}
              />
            </div>

            {/* Extra metrics row */}
            <div className="report-secondary">
              <div>
                <p className="text-sm text-muted mb-1">
                  Ortalama Toplam Süre
                </p>
                <p className="text-xl tabular-nums font-semibold">
                  {data.summary.avgTotalMs != null
                    ? formatDuration(data.summary.avgTotalMs)
                    : "-"}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted mb-1">
                  10 dk+ Hazırlanan
                </p>
                <p className="text-xl tabular-nums font-semibold">
                  {data.summary.longWaitCount}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted mb-1">
                  Hazır Bekleyen
                </p>
                <p className="text-xl tabular-nums font-semibold">
                  {data.summary.ready}
                </p>
              </div>
            </div>

            {/* Hourly Chart */}
            <section className="report-section">
              <h2>
                Saatlik Yoğunluk
              </h2>
              <div className="flex items-end gap-1 h-40">
                {data.hourly.map((h) => (
                  <div
                    key={h.hour}
                    className="chart-column"
                  >
                    <div
                      className="chart-bar"
                      role="img"
                      aria-label={`${String(h.hour).padStart(2, "0")}:00: ${h.count} sipariş`}
                      style={{
                        height: `${(h.count / maxHourly) * 100}%`,
                      }}
                      title={`${String(h.hour).padStart(2, "0")}:00 - ${h.count} sipariş`}
                    />
                    <span className="text-xs text-muted mt-1">
                      {h.hour % 3 === 0 ? String(h.hour).padStart(2, "0") : ""}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Daily Trend */}
            {data.daily.length > 0 && (
              <section className="report-section">
                <h2>
                  Günlük Trend
                </h2>
                <div className="flex items-end gap-1 h-32">
                  {data.daily.map((d) => {
                    const label = d.date.slice(5);
                    return (
                      <div
                        key={d.date}
                        className="chart-column chart-column-day"
                      >
                        <div
                          className="chart-bar chart-bar-ready"
                          role="img"
                          aria-label={`${d.date}: ${d.count} sipariş`}
                          style={{
                            height: `${(d.count / maxDaily) * 100}%`,
                          }}
                          title={`${d.date} - ${d.count} sipariş`}
                        />
                        <span className="text-xs text-muted mt-1 truncate max-w-full">
                          {label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Branch Comparison */}
            {data.branches && data.branches.length > 0 && (
              <section className="report-section">
                <h2>
                  Şube Karşılaştırma
                </h2>
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th className="text-left py-2 px-3">
                          Şube
                        </th>
                        <th className="text-right py-2 px-3">
                          Toplam
                        </th>
                        <th className="text-right py-2 px-3">
                          Tamamlanan
                        </th>
                        <th className="text-right py-2 px-3">
                          Aktif
                        </th>
                        <th className="text-right py-2 px-3">
                          Hazır
                        </th>
                        <th className="text-right py-2 px-3">
                          Ort. Hazırlama
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.branches.map((b) => (
                        <tr
                          key={b.branchId}
                          className="last:border-0"
                        >
                          <td className="py-3 px-3 font-medium">
                            {b.branchName}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {b.total}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {b.completed}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {b.active}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {b.ready}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {b.avgPreparationMs != null
                              ? formatDuration(b.avgPreparationMs)
                              : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {data.summary.total === 0 && (
              <div className="text-center py-12 text-muted">
                <p className="text-lg mb-1">Bu dönem için veri bulunamadı.</p>
                <p className="text-sm">Farklı bir tarih aralığı veya şube deneyin.</p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={accent ? "text-success" : "text-ink"}
    >
      <p className="text-sm text-muted mb-2">
        {label}
      </p>
      <p className="text-2xl tabular-nums font-semibold">{value}</p>
    </div>
  );
}
