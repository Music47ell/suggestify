import { env } from "cloudflare:workers";
import { getTursoClient } from "../../lib/turso";
import type { DailyStat, RankedStat, StatsResponse } from "../../types/stats";

export const config = {
	runtime: "edge",
};

function asNumber(value: unknown): number {
	return Number(value ?? 0);
}

function asString(value: unknown): string {
	return String(value ?? "");
}

function toDayKey(date: Date): string {
	return date.toISOString().slice(0, 10);
}

function toDayLabel(date: Date): string {
	return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function build14DayActivity(
	rows: Array<{ day: unknown; value: unknown }>
): DailyStat[] {
	const rowMap = new Map<string, number>();
	for (const row of rows) {
		rowMap.set(asString(row.day), asNumber(row.value));
	}

	const days: DailyStat[] = [];
	const now = new Date();
	now.setUTCHours(0, 0, 0, 0);

	for (let offset = 13; offset >= 0; offset--) {
		const current = new Date(now);
		current.setUTCDate(now.getUTCDate() - offset);
		const key = toDayKey(current);
		days.push({
			day: key,
			label: toDayLabel(current),
			value: rowMap.get(key) ?? 0,
		});
	}

	return days;
}

export async function GET() {
	try {
		const turso = getTursoClient(env as Record<string, string | undefined>);

		const [totals, topArtists, topAlbums, topCountries, recentActivity] =
			await Promise.all([
				turso.execute(`
					SELECT
						COUNT(*) AS total_suggestions,
						COUNT(DISTINCT artist_name) AS unique_artists,
						COUNT(DISTINCT album_name) AS unique_albums,
						SUM(
							CASE
								WHEN julianday(substr(created_at, 1, 10)) >= julianday('now', '-7 days')
								THEN 1
								ELSE 0
							END
						) AS last_7_days
					FROM Suggestions
				`),
				turso.execute(`
					SELECT artist_name AS label, COUNT(*) AS value
					FROM Suggestions
					GROUP BY artist_name
					ORDER BY value DESC, artist_name ASC
					LIMIT 5
				`),
				turso.execute(`
					SELECT album_name AS label, COUNT(*) AS value
					FROM Suggestions
					GROUP BY album_name
					ORDER BY value DESC, album_name ASC
					LIMIT 5
				`),
				turso.execute(`
					SELECT
						COALESCE(g.country, 'Unknown') AS label,
						MAX(COALESCE(g.flag, '')) AS flag,
						COUNT(*) AS value
					FROM Geolocation g
					GROUP BY g.country
					ORDER BY value DESC, label ASC
					LIMIT 8
				`),
				turso.execute(`
					SELECT
						substr(created_at, 1, 10) AS day,
						COUNT(*) AS value
					FROM Suggestions
					WHERE julianday(substr(created_at, 1, 10)) >= julianday('now', '-13 days')
					GROUP BY day
					ORDER BY day ASC
				`),
			]);

		const totalsRow = totals.rows[0];
		const responseBody: StatsResponse = {
			totalSuggestions: asNumber(totalsRow?.total_suggestions),
			uniqueArtists: asNumber(totalsRow?.unique_artists),
			uniqueAlbums: asNumber(totalsRow?.unique_albums),
			suggestionsLast7Days: asNumber(totalsRow?.last_7_days),
			topArtists: topArtists.rows.map(
				(row) =>
					({
						label: asString(row.label),
						value: asNumber(row.value),
					}) satisfies RankedStat
			),
			topAlbums: topAlbums.rows.map(
				(row) =>
					({
						label: asString(row.label),
						value: asNumber(row.value),
					}) satisfies RankedStat
			),
			topCountries: topCountries.rows.map(
				(row) =>
					({
						label: asString(row.label),
						flag: asString(row.flag),
						value: asNumber(row.value),
					}) satisfies RankedStat
			),
			activityLast14Days: build14DayActivity(
				recentActivity.rows as Array<{ day: unknown; value: unknown }>
			),
		};

		return new Response(JSON.stringify(responseBody), {
			status: 200,
			headers: { "Content-Type": "application/json" },
		});
	} catch (error) {
		console.error("GET /api/stats error:", error);
		return new Response(JSON.stringify({ error: "Error fetching stats" }), {
			status: 500,
			headers: { "Content-Type": "application/json" },
		});
	}
}
