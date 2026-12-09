"use client";

import { useEffect, useState } from "react";
import { compareLineup } from "@/lib/lineup";
import type { SavedMatch } from "@/lib/types";

const round2 = (n: number) => Math.round(n * 100) / 100;
const formatDelta = (n: number) => (n > 0 ? `+${n}` : String(n));
/** Giờ:phút theo giờ VN. */
const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function MatchScoreCard({
  match,
  editable = true,
  onUpdated,
}: {
  match: SavedMatch;
  editable?: boolean;
  onUpdated?: (m: SavedMatch) => void;
}) {
  const [current, setCurrent] = useState<SavedMatch>(match);
  const [scoreInput, setScoreInput] = useState({ a: "", b: "" });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setCurrent(match);
    setScoreInput({
      a: match.winsA === null || match.winsA === undefined ? "" : String(match.winsA),
      b: match.winsB === null || match.winsB === undefined ? "" : String(match.winsB),
    });
    setMsg(null);
  }, [match]);

  const noScore = current.winsA === null || current.winsA === undefined;

  /**
   * Các kèo đã có tỷ số trong cùng ngày có đội hình giống hệt kèo này
   * (kể cả đổi phía Đội 1/Đội 2). Lỗi mạng -> coi như không trùng.
   */
  const findDuplicates = async (): Promise<SavedMatch[]> => {
    try {
      const res = await fetch("/api/matches");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return [];
      return ((data.matches ?? []) as SavedMatch[]).filter(
        (m) =>
          String(m.id) !== String(current.id) &&
          m.winsA !== null &&
          m.winsB !== null &&
          m.matchDate === current.matchDate &&
          compareLineup(m, current) !== null
      );
    } catch {
      return [];
    }
  };

  /** Hỏi xác nhận khi đã có kèo trùng. Trả về false nếu người dùng chọn Hủy. */
  const confirmDuplicates = (dups: SavedMatch[]) => {
    if (dups.length === 0) return true;
    const lines = dups.map((d) => {
      // tỷ số theo Đội 1/Đội 2 của kèo đang lưu
      const swapped = compareLineup(current, d) === "swapped";
      const s1 = swapped ? d.winsB : d.winsA;
      const s2 = swapped ? d.winsA : d.winsB;
      return `• Lúc ${formatTime(d.createdAt)}: Đội 1 ${s1} - ${s2} Đội 2`;
    });
    return window.confirm(
      `⚠️ Ngày ${current.matchDate} đã có ${dups.length} kèo giống hệt đội hình này:\n` +
        `${lines.join("\n")}\n\nCó thể kèo này đã được lưu rồi. Vẫn lưu tỷ số?`
    );
  };

  const handleUpdate = async () => {
    const a = scoreInput.a.trim();
    const b = scoreInput.b.trim();
    if (a === "" || b === "" || isNaN(Number(a)) || isNaN(Number(b))) {
      setMsg({ ok: false, text: "Nhập tỷ số hợp lệ cho cả 2 đội." });
      return;
    }
    setSaving(true);
    // chỉ kiểm tra kèo trùng khi lưu kèo nháp (lần đầu đưa kèo vào lịch sử)
    if (current.isDraft && !confirmDuplicates(await findDuplicates())) {
      setSaving(false);
      return;
    }
    try {
      const res = await fetch("/api/matches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: current.id,
          winsA: Number(a),
          winsB: Number(b),
          // kèo nháp: gửi kèm đội hình để server dựng lại nếu kho JSON không còn kèo nháp
          ...(current.isDraft
            ? {
                lineup: {
                  teamA: current.teamA.map((p) => p.id),
                  teamB: current.teamB.map((p) => p.id),
                },
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cập nhật thất bại");
      setCurrent(data.match as SavedMatch);
      setMsg({ ok: true, text: "Đã cập nhật tỷ số và điểm player." });
      onUpdated?.(data.match as SavedMatch);
    } catch (e) {
      setMsg({
        ok: false,
        text: e instanceof Error ? e.message : "Cập nhật thất bại",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="rounded-xl border border-gray-300 bg-white shadow-sm p-3">
        <div className="text-left font-medium text-gray-500 mb-1">
          {current.matchDate} ·{" "}
          {current.teamSize}v{current.teamSize}
          {current.isDraft && (
            <span className="ml-2 px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 text-xs">
              Nháp · nhập tỷ số để lưu vào lịch sử
            </span>
          )}
        </div>

        <div className="flex items-center justify-center gap-3 mb-3">
          <span
            className={`text-lg font-bold ${
              current.winner === "A" ? "text-blue-600 scale-110" : "text-gray-700"
            }`}
          >
            🔵 Đội 1
          </span>

          {editable ? (
            <input
              type="number"
              min={0}
              value={scoreInput.a}
              onChange={(e) => setScoreInput((s) => ({ ...s, a: e.target.value }))}
              placeholder="-"
              className="w-14 text-center text-xl font-mono font-bold border border-gray-300 rounded-lg py-1 focus:outline-none focus:border-blue-400"
            />
          ) : (
            <span className="w-14 text-center text-xl font-mono font-bold">
              {current.winsA ?? "-"}
            </span>
          )}

          <span className="text-xl font-bold text-gray-400">-</span>

          {editable ? (
            <input
              type="number"
              min={0}
              value={scoreInput.b}
              onChange={(e) => setScoreInput((s) => ({ ...s, b: e.target.value }))}
              placeholder="-"
              className="w-14 text-center text-xl font-mono font-bold border border-gray-300 rounded-lg py-1 focus:outline-none focus:border-red-400"
            />
          ) : (
            <span className="w-14 text-center text-xl font-mono font-bold">
              {current.winsB ?? "-"}
            </span>
          )}

          <span
            className={`text-lg font-bold ${
              current.winner === "B" ? "text-red-600 scale-110" : "text-gray-700"
            }`}
          >
            Đội 2 🔴
          </span>

          {editable && (
            <button
              onClick={handleUpdate}
              disabled={saving}
              title="Lưu tỷ số"
              className="ml-1 w-7 h-7 flex items-center justify-center rounded-md bg-white border border-emerald-500 text-emerald-600 hover:bg-emerald-50 disabled:opacity-50 text-sm transition"
            >
              {saving ? "…" : "✓"}
            </button>
          )}
        </div>

        {msg && (
          <div
            className={`text-center text-xs mb-3 ${
              msg.ok ? "text-emerald-600" : "text-red-600"
            }`}
          >
            {msg.text}
          </div>
        )}

        {current.pointDelta && (
          <div className="text-center text-xs text-gray-500 mb-3">
            Điểm mỗi người:{" "}
            <span className={current.pointDelta.A > 0 ? "text-emerald-600" : "text-red-500"}>
              Đội 1 {formatDelta(current.pointDelta.A)}
            </span>
            {" · "}
            <span className={current.pointDelta.B > 0 ? "text-emerald-600" : "text-red-500"}>
              Đội 2 {formatDelta(current.pointDelta.B)}
            </span>
          </div>
        )}

        {noScore && !msg ? (
          <div className="text-center text-xs text-amber-600 mb-3">
            Chưa cập nhật tỷ số
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div
            className={`rounded-lg p-3 transition ${
              current.winner === "A"
                ? "bg-blue-50 border-2 border-blue-400 shadow-sm"
                : "border-2 border-transparent"
            }`}
          >
            <div className="text-blue-700 font-medium mb-1 flex items-center gap-1">
              🔵 Đội 1 ({round2(current.scoreA)})
              {current.winner === "A" && <span title="Thắng">🏆</span>}
            </div>
            <ul className="text-gray-700 space-y-0.5">
              {current.teamA.map((p) => (
                <li key={p.name}>
                  {p.name} <span className="text-gray-400">({p.score})</span>
                </li>
              ))}
            </ul>
          </div>
          <div
            className={`rounded-lg p-3 transition ${
              current.winner === "B"
                ? "bg-red-50 border-2 border-red-400 shadow-sm"
                : "border-2 border-transparent"
            }`}
          >
            <div className="text-red-700 font-medium mb-1 flex items-center gap-1">
              🔴 Đội 2 ({round2(current.scoreB)})
              {current.winner === "B" && <span title="Thắng">🏆</span>}
            </div>
            <ul className="text-gray-700 space-y-0.5">
              {current.teamB.map((p) => (
                <li key={p.name}>
                  {p.name} <span className="text-gray-400">({p.score})</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
