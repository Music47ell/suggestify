interface SongData {
	track_title: string;
	artist_name: string;
	link?: string;
}

interface NtfyConfig {
	url?: string;
	topic?: string;
	token?: string;
}

export default async function sendNtfyNotification(
	songData: SongData,
	config: NtfyConfig
) {
	const ntfyUrl = config.url;
	const ntfyTopic = config.topic;
	const ntfyToken = config.token;

	if (!ntfyUrl || !ntfyTopic || !ntfyToken) {
		console.error("NTFY configuration missing");
		return;
	}

	const message = `
🤘 ${songData.track_title}
👨‍🎤 ${songData.artist_name}
🔗 ${songData.link || "No URL provided"}`;

	try {
		const response = await fetch(`${ntfyUrl}/${ntfyTopic}`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${ntfyToken}`,
				Title: "New Song Submission",
				Priority: "default",
				Tags: "musical_note",
			},
			body: message,
		});

		if (!response.ok) {
			console.error("Failed to send ntfy notification", {
				status: response.status,
				statusText: response.statusText,
			});
		}
	} catch (error) {
		console.error("Error sending ntfy notification:", error);
	}
}
