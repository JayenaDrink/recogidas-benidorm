import { db, json } from "@/lib/server";
import { coverage, indexRows, NAME } from "@/lib/calendar";

export const dynamic = "force-dynamic";

// Public and read-only, for the iPhone widget: the next Monday/Tuesday nights,
// who goes and how many cars. Only first names and car counts. Nothing can be changed here.
const madridToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());

function nextNights(today, n) {
  const out = [];
  const d = new Date(today + "T12:00:00Z");
  while (out.length < n) {
    const dow = d.getUTCDay();
    if (dow === 1 || dow === 2) out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export async function GET() {
  const today = madridToday();
  const dates = nextNights(today, 10);
  const [s, n] = await Promise.all([
    db().from("signups").select("date,parent,cars,created_at").in("date", dates),
    db().from("nights").select("date,off").in("date", dates),
  ]);
  if (s.error || n.error) return json({ error: "read" }, 500);
  const { signups, nights } = indexRows({ signups: s.data, nights: n.data });
  return json({
    today,
    nights: dates.map((date) => {
      const c = coverage(date, signups, nights);
      const g = signups[date] || {};
      return {
        date,
        status: c.k,
        label: c.t,
        drivers: Object.entries(g)
          .sort((a, b) => a[1].at - b[1].at)
          .map(([id, v]) => ({ name: NAME[id] || id, cars: v.cars })),
      };
    }),
  });
}
