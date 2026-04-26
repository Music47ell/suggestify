import type { APIContext } from "astro";
import { env } from "cloudflare:workers";
import getFlagEmoji from "../../utils/emoji-flag";
import { getTursoClient } from "../../lib/turso";
import sendNtfyNotification from "../../utils/notification";

export const config = {
	runtime: "edge",
};

async function verifyTurnstileToken(
	token: string,
	ip?: string
): Promise<boolean> {
	if (!env.TURNSTILE_SECRET_KEY) {
		console.error("TURNSTILE_SECRET_KEY is missing");
		return false;
	}

	const formData = new URLSearchParams();
	formData.set("secret", env.TURNSTILE_SECRET_KEY);
	formData.set("response", token);
	if (ip) {
		formData.set("remoteip", ip);
	}

	const response = await fetch(
		"https://challenges.cloudflare.com/turnstile/v0/siteverify",
		{
			method: "POST",
			headers: {
				"Content-Type": "application/x-www-form-urlencoded",
			},
			body: formData.toString(),
		}
	);

	const verificationResult = (await response.json()) as {
		success?: boolean;
		"error-codes"?: string[];
	};

	if (!verificationResult.success) {
		console.error("Turnstile verification failed", verificationResult["error-codes"]);
		return false;
	}

	return true;
}

export async function GET() {
	try {
		const turso = getTursoClient(env as Record<string, string | undefined>);
		const { rows } = await turso.execute(`
			SELECT
				s.track_id,
				s.track_title,
				s.artist_name,
				s.album_name,
				s.link,
				s.cover_url,
				g.flag AS geolocation_flag,
				g.city AS geolocation_city,
				g.country AS geolocation_country
			FROM Suggestions s
			LEFT JOIN Geolocation g ON s.id = g.suggestion_id
			ORDER BY s.created_at ASC
		`);

		const suggestions = rows.map((row) => ({
			track_id: Number(row.track_id),
			track_title: String(row.track_title),
			artist_name: String(row.artist_name),
			album_name: String(row.album_name),
			link: String(row.link),
			cover_url: row.cover_url ? String(row.cover_url) : undefined,
			geolocation:
				row.geolocation_city && row.geolocation_country
					? {
							flag: row.geolocation_flag ? String(row.geolocation_flag) : "",
							city: String(row.geolocation_city),
							country: String(row.geolocation_country),
						}
					: undefined,
		}));

		return new Response(JSON.stringify(suggestions), {
			status: 200,
			headers: { "Content-Type": "application/json" },
		});
	} catch (err) {
		console.error("GET /api/suggest error:", err);
		return new Response("Error fetching suggestions", { status: 500 });
	}
}

export async function POST({ request }: APIContext) {
	try {
		const data = await request.json();
		const turso = getTursoClient(env as Record<string, string | undefined>);

		if (!data.turnstileToken) {
			return new Response(JSON.stringify({ error: "Missing Turnstile token" }), {
				status: 400,
			});
		}

		if (!env.TURNSTILE_SECRET_KEY) {
			return new Response(
				JSON.stringify({
					error: "Turnstile is not configured on the server",
				}),
				{ status: 500 }
			);
		}

		const requesterIp =
			request.headers.get("cf-connecting-ip") ||
			request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

		const isTurnstileValid = await verifyTurnstileToken(
			String(data.turnstileToken),
			requesterIp
		);
		if (!isTurnstileValid) {
			return new Response(JSON.stringify({ error: "Turnstile verification failed" }), {
				status: 403,
			});
		}

		const suggestionId = Date.now();

		await turso.execute({
			sql: `
				INSERT INTO Suggestions (
					id,
					track_id,
					track_title,
					artist_name,
					album_name,
					cover_url,
					link,
					created_at
				) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
			`,
			args: [
				suggestionId,
				data.track_id,
				data.track_title,
				data.artist_name,
				data.album_name,
				data.cover_url,
				data.link,
				new Date().toISOString(),
			],
		});

		const { country, city, latitude, longitude } = (request as any).cf || {};

		if (country && city) {
			await turso.execute({
				sql: `
					INSERT INTO Geolocation (
						id,
						suggestion_id,
						city,
						country,
						flag,
						latitude,
						longitude,
						recorded_at
					) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
				`,
				args: [
					Date.now() + 1,
					suggestionId,
					city,
					country,
					getFlagEmoji(country),
					latitude ? parseFloat(latitude) : null,
					longitude ? parseFloat(longitude) : null,
					new Date().toISOString(),
				],
			});
		}

		await sendNtfyNotification(
			{
				track_title: data.track_title,
				artist_name: data.artist_name,
				link: data.link,
			},
			{
				url: env.NTFY_URL,
				topic: env.NTFY_TOPIC,
				token: env.NTFY_TOKEN,
			}
		);

		return new Response(JSON.stringify({ success: true }), { status: 200 });
	} catch (error) {
		console.error("API Error:", error);
		return new Response(JSON.stringify({ error: "Server error" }), {
			status: 500,
		});
	}
}
