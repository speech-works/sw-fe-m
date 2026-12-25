/** "Opens tomorrow" or "Opens Thu, 31 Dec". The date is a local day, so it is never read as UTC. */
export function opensLine(opensOn: string, now = new Date()): string {
  const [y, m, d] = opensOn.split("-").map(Number);
  const day = new Date(y, m - 1, d);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (day.getTime() === tomorrow.getTime()) return "Opens tomorrow";
  return `Opens ${day.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}`;
}
