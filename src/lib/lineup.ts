/** So sánh đội hình kèo đấu (thuần, dùng được cả client lẫn server). */
import type { Selected } from "./balance";

/** Khóa nhận diện player: theo id, dữ liệu cũ không có id thì theo tên. */
const playerKey = (p: Selected) =>
  typeof p.id === "number" ? `id:${p.id}` : `name:${p.name.trim().toLowerCase()}`;

/** Khóa của 1 đội, không phụ thuộc thứ tự player. */
export const teamKey = (team: Selected[]) => team.map(playerKey).sort().join(",");

/**
 * So sánh đội hình 2 kèo.
 * - "same": giống hệt, cùng phía (Đội 1 = Đội 1).
 * - "swapped": giống hệt nhưng đổi phía (Đội 1 của kèo này là Đội 2 của kèo kia).
 * - null: khác nhau.
 */
export function compareLineup(
  a: { teamA: Selected[]; teamB: Selected[] },
  b: { teamA: Selected[]; teamB: Selected[] }
): "same" | "swapped" | null {
  const a1 = teamKey(a.teamA);
  const a2 = teamKey(a.teamB);
  const b1 = teamKey(b.teamA);
  const b2 = teamKey(b.teamB);
  if (a1 === b1 && a2 === b2) return "same";
  if (a1 === b2 && a2 === b1) return "swapped";
  return null;
}
