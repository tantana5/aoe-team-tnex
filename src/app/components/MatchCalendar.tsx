"use client";

import { useEffect, useMemo, useRef } from "react";
import type { SavedMatch } from "@/lib/types";

const round2 = (n: number) => Math.round(n * 100) / 100;
const formatDelta = (n: number) => (n > 0 ? `+${n}` : String(n));

type Result = "W" | "L" | "D";

/** Kết quả của 1 player trong 1 kèo. */
type Entry = {
  matchId: SavedMatch["id"];
  result: Result;
  own: number; // số ván thắng của đội player
  opp: number; // số ván thắng của đội đối thủ
  before: number; // điểm lúc chia team
  delta: number | null; // null = kèo cũ không lưu điểm cộng/trừ
  after: number | null;
};

type Row = {
  key: string;
  id: number | null;
  name: string;
  byDate: Map<string, Entry[]>;
  wins: number;
  losses: number;
  draws: number;
};

const RESULT_LABEL: Record<Result, string> = { W: "Thắng", L: "Thua", D: "Hòa" };
/** Nền của cả ô theo kết quả + màu chữ nhãn kết quả. */
const RESULT_BG: Record<Result, string> = {
  W: "bg-emerald-500",
  L: "bg-red-100",
  D: "bg-gray-100",
};
const RESULT_TEXT: Record<Result, string> = {
  W: "text-white",
  L: "text-red-700",
  D: "text-gray-700",
};
/** Màu chữ điểm trước/sau trên nền của từng kết quả. */
const POINT_TEXT: Record<Result, string> = {
  W: "text-white",
  L: "text-gray-600",
  D: "text-gray-600",
};

/** Ngày yyyy-mm-dd -> dd/mm (kèm năm nếu khác năm hiện tại). */
function formatDay(day: string): { main: string; year: string } {
  const [y, m, d] = day.split("-");
  return { main: `${d}/${m}`, year: y };
}

function buildTable(matches: SavedMatch[]) {
  // cũ -> mới để các kèo trong cùng ngày theo đúng thứ tự diễn ra
  const sorted = matches
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const dates: string[] = [];
  const matchesPerDate = new Map<string, number>();
  const rows = new Map<string, Row>();

  for (const m of sorted) {
    if (m.winsA === null || m.winsB === null) continue;
    // hòa 0-0 (kèo không đánh) thì bỏ qua, không hiển thị
    if (m.winsA === 0 && m.winsB === 0) continue;
    if (!matchesPerDate.has(m.matchDate)) dates.push(m.matchDate);
    matchesPerDate.set(m.matchDate, (matchesPerDate.get(m.matchDate) ?? 0) + 1);

    // pointDelta null: hòa (không đổi điểm) hoặc kèo cũ không lưu điểm cộng/trừ
    const deltaFor = (team: "A" | "B"): number | null =>
      m.pointDelta ? m.pointDelta[team] : m.winner === null ? 0 : null;

    const sides: [("A" | "B"), SavedMatch["teamA"], number, number][] = [
      ["A", m.teamA, m.winsA, m.winsB],
      ["B", m.teamB, m.winsB, m.winsA],
    ];
    for (const [team, players, own, opp] of sides) {
      const delta = deltaFor(team);
      const result: Result = m.winner === null ? "D" : m.winner === team ? "W" : "L";
      for (const p of players) {
        const key = p.id !== null && p.id !== undefined ? `id:${p.id}` : `name:${p.name}`;
        let row = rows.get(key);
        if (!row) {
          row = {
            key,
            id: typeof p.id === "number" ? p.id : null,
            name: p.name,
            byDate: new Map(),
            wins: 0,
            losses: 0,
            draws: 0,
          };
          rows.set(key, row);
        }
        row.name = p.name; // duyệt cũ -> mới nên giữ tên gần nhất
        if (result === "W") row.wins += 1;
        else if (result === "L") row.losses += 1;
        else row.draws += 1;

        const before = round2(p.score);
        const entry: Entry = {
          matchId: m.id,
          result,
          own,
          opp,
          before,
          delta,
          after: delta === null ? null : round2(before + delta),
        };
        const list = row.byDate.get(m.matchDate);
        if (list) list.push(entry);
        else row.byDate.set(m.matchDate, [entry]);
      }
    }
  }

  const players = Array.from(rows.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "vi")
  );
  return { dates, matchesPerDate, players };
}

const deltaColor = (d: number) =>
  d > 0 ? "text-emerald-600" : d < 0 ? "text-red-500" : "text-gray-400";

export default function MatchCalendar({
  matches,
  currentPoints,
}: {
  matches: SavedMatch[];
  /** điểm hiện tại theo id player (bảng players) */
  currentPoints?: Map<number, number>;
}) {
  const { dates, matchesPerDate, players } = useMemo(
    () => buildTable(matches),
    [matches]
  );

  // ngày mới nhất ở bên phải -> cuộn sẵn tới cuối bảng
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [dates.length]);

  const currentYear = String(new Date().getFullYear());

  if (dates.length === 0) {
    return (
      <div className="rounded-xl border border-gray-300 bg-white shadow-sm p-8 text-center text-gray-500">
        Không có kèo đấu nào để hiển thị.
      </div>
    );
  }

  // border-separate (thay vì border-collapse) để border của ô sticky không bị mất khi cuộn
  const cell = "border-b border-r border-gray-200";
  const nameCol = "sticky left-0 border-r-2 border-r-gray-400";

  return (
    <div className="rounded-xl border border-gray-300 bg-white shadow-sm overflow-hidden">
      <div ref={scrollRef} className="overflow-auto max-h-[70vh]">
        <table className="min-w-full text-xs border-separate border-spacing-0">
          <thead>
            <tr>
              <th
                className={`${nameCol} top-0 z-30 bg-gray-100 border-b-2 border-b-gray-400 px-2 py-1 text-left font-semibold text-gray-700 min-w-[110px]`}
              >
                <div className="flex items-center">
                  Player
                  <span className="ml-auto pl-2 font-normal text-[10px] text-gray-500">
                    Điểm
                  </span>
                </div>
              </th>
              {dates.map((d) => {
                const { main, year } = formatDay(d);
                return (
                  <th
                    key={d}
                    className="sticky top-0 z-20 bg-gray-100 border-b-2 border-b-gray-400 border-r border-gray-200 px-1.5 py-1 text-center font-semibold text-gray-700 whitespace-nowrap"
                  >
                    {main}
                    {year !== currentYear && (
                      <span className="text-gray-400 font-normal">/{year}</span>
                    )}
                    <span className="ml-1 text-[10px] font-normal text-gray-400">
                      ({matchesPerDate.get(d)})
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {players.map((p) => (
              <tr key={p.key} className="group">
                <td
                  className={`${nameCol} z-10 bg-white group-hover:bg-blue-50 border-b border-b-gray-200 px-2 py-0.5 whitespace-nowrap`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-gray-900">{p.name}</span>
                    <span className="text-[10px] text-gray-500">
                      <span className="text-emerald-600">{p.wins}T</span>
                      <span className="text-red-600">·{p.losses}B</span>
                      {p.draws > 0 && <span>·{p.draws}H</span>}
                    </span>
                    {(() => {
                      const pts = p.id !== null ? currentPoints?.get(p.id) : undefined;
                      return (
                        <span
                          title="Điểm hiện tại"
                          className="ml-auto pl-1 font-mono font-semibold text-blue-700"
                        >
                          {pts === undefined ? "–" : round2(pts)}
                        </span>
                      );
                    })()}
                  </div>
                </td>
                {dates.map((d) => {
                  const entries = p.byDate.get(d);
                  return (
                    <td
                      key={d}
                      className={`${cell} group-hover:bg-blue-50 p-0 whitespace-nowrap align-top`}
                    >
                      {entries?.map((e, i) => (
                        <div
                          key={String(e.matchId)}
                          className={`leading-4 px-1.5 py-0.5 ${RESULT_BG[e.result]} ${
                            i > 0 ? "border-t border-white" : ""
                          }`}
                        >
                          <span
                            className={`text-[10px] font-semibold ${RESULT_TEXT[e.result]}`}
                          >
                            {RESULT_LABEL[e.result]} {e.own}-{e.opp}
                          </span>{" "}
                          <span className={`font-mono text-[10px] ${POINT_TEXT[e.result]}`}>
                            {e.after === null ? (
                              <span title="Kèo cũ không lưu điểm cộng/trừ">{e.before}</span>
                            ) : (
                              <>
                                {e.before}→{e.after}{" "}
                                <span
                                  className={
                                    e.result === "W" ? "font-bold" : deltaColor(e.delta!)
                                  }
                                >
                                  ({e.delta === 0 ? "0" : formatDelta(e.delta!)})
                                </span>
                              </>
                            )}
                          </span>
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
