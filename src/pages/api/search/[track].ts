import type { APIRoute } from "astro";

async function fetchTracksFromDeezer(query: string) {
	const apiResponse = await fetch(
		`https://api.deezer.com/search/track?q=${encodeURIComponent(query)}`
	);
	const data = await apiResponse.json();
	return Array.isArray(data?.data) ? data.data : [];
}

export const GET: APIRoute = async ({ params }) => {
	try {
		const query = params.track?.trim();

		if (!query) {
			return new Response(
				JSON.stringify({ error: "Query parameter is required" }),
				{
					status: 400,
					headers: {
						"Content-Type": "application/json",
					},
				}
			);
		}

		const queryAttempts = [query];
		const words = query.split(/\s+/).filter(Boolean);

		for (let i = words.length - 1; i >= 2; i--) {
			queryAttempts.push(words.slice(0, i).join(" "));
		}

		let deezerTracks: Array<{
			id: number;
			title: string;
			artist: { name: string; picture_xl: string };
			album: { title: string; cover_xl: string };
			link: string;
			preview: string;
		}> = [];

		for (const attempt of queryAttempts) {
			deezerTracks = await fetchTracksFromDeezer(attempt);
			if (deezerTracks.length > 0) {
				break;
			}
		}

		const tracks = deezerTracks
			.slice(0, 10)
			.map(
					(track: {
						id: number;
						title: string;
						artist: { name: string; picture_xl: string };
						album: { title: string; cover_xl: string };
						link: string;
						preview: string;
					}) => ({
						id: track.id,
						name: track.title,
						artist: track.artist?.name || "Unknown Artist",
						album: track.album?.title || "Unknown Album",
						link: track.link,
						preview: track.preview,
						cover: track.album?.cover_xl || track.artist?.picture_xl,
					})
				);

		return new Response(JSON.stringify(tracks), {
			headers: {
				"Content-Type": "application/json",
			},
		});
	} catch (error) {
		console.error("Error processing request:", error);
		return new Response(JSON.stringify({ error: "Internal server error" }), {
			status: 500,
			headers: {
				"Content-Type": "application/json",
			},
		});
	}
};
