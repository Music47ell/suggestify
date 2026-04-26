import type React from "react";
import { useEffect, useRef, useState } from "react";
import type { Song } from "../types/song";

interface SuggestionModalProps {
	song: Song;
	onClose: () => void;
	onSubmitted: () => void;
}

type Turnstile = {
	render: (
		container: HTMLElement,
		options: {
			sitekey: string;
			theme?: "light" | "dark" | "auto";
			callback?: (token: string) => void;
			"expired-callback"?: () => void;
			"error-callback"?: () => void;
		}
	) => string;
	reset: (widgetId?: string) => void;
};

declare global {
	interface Window {
		turnstile?: Turnstile;
	}
}

export default function SuggestionModal({
	song,
	onClose,
	onSubmitted,
}: SuggestionModalProps) {
	const [error, setError] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isSubmitted, setIsSubmitted] = useState(false);
	const [turnstileToken, setTurnstileToken] = useState("");
	const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
	const turnstileWidgetIdRef = useRef<string | null>(null);
	const turnstileSiteKey = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY;

	useEffect(() => {
		if (isSubmitted || !turnstileSiteKey || !turnstileContainerRef.current) {
			return;
		}

		let isDisposed = false;
		let renderInterval: ReturnType<typeof setInterval> | null = null;

		const renderTurnstile = () => {
			if (
				isDisposed ||
				turnstileWidgetIdRef.current ||
				!window.turnstile ||
				!turnstileContainerRef.current
			) {
				return;
			}

			turnstileWidgetIdRef.current = window.turnstile.render(
				turnstileContainerRef.current,
				{
					sitekey: turnstileSiteKey,
					theme: "dark",
					callback: (token) => {
						setTurnstileToken(token);
						setError("");
					},
					"expired-callback": () => {
						setTurnstileToken("");
					},
					"error-callback": () => {
						setTurnstileToken("");
						setError("Turnstile verification failed. Please try again.");
					},
				}
			);
		};

		renderTurnstile();
		if (!turnstileWidgetIdRef.current) {
			renderInterval = setInterval(renderTurnstile, 300);
		}

		return () => {
			isDisposed = true;
			if (renderInterval) {
				clearInterval(renderInterval);
			}
		};
	}, [isSubmitted, turnstileSiteKey]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError("");

		if (!turnstileSiteKey) {
			setError(
				"Turnstile site key is missing. Configure PUBLIC_TURNSTILE_SITE_KEY."
			);
			return;
		}

		if (!turnstileToken) {
			setError("Please complete the Turnstile check.");
			return;
		}

		setIsSubmitting(true);

		try {
			const response = await fetch("/api/suggest", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					track_id: song.id,
					track_title: song.name,
					artist_name: song.artist,
					album_name: song.album,
					cover_url: song.cover,
					link: song.link,
					turnstileToken,
				}),
			});

			if (!response.ok) {
				const body = await response.json().catch(() => null);
				throw new Error(
					body?.error || `Suggestion failed with status: ${response.status}`
				);
			}

			setIsSubmitted(true);
		} catch (err) {
			console.error("Error submitting suggestion:", err);
			setError(
				err instanceof Error ? err.message : "Something went wrong. Please try again."
			);
			if (turnstileWidgetIdRef.current && window.turnstile) {
				window.turnstile.reset(turnstileWidgetIdRef.current);
			}
			setTurnstileToken("");
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleDone = () => {
		onSubmitted();
	};

	return (
		<div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
			<div className="bg-zinc-800 rounded-lg w-full max-w-md border-2 border-red-500 shadow-lg shadow-red-500/20 overflow-hidden">
				<div className="p-4 border-b border-red-500/30">
					<h2 className="text-xl text-red-400 font-bold">Suggest This Track</h2>
				</div>

				<div className="p-4">
					{isSubmitted ? (
						<div className="text-center space-y-4 py-3">
							<img
								src={
									song.cover ? `https://wsrv.nl/?url=${song.cover}` : "/placeholder.svg"
								}
								alt={song.name}
								className="w-52 h-52 object-cover rounded-lg mx-auto border border-red-500/40"
							/>
							<div>
								<div className="text-2xl font-bold text-red-400">
									Suggestion submitted 🤘
								</div>
								<div className="text-red-300/90 mt-1">{song.name}</div>
								<div className="text-sm text-red-300/70">{song.artist}</div>
							</div>
							<button
								type="button"
								onClick={handleDone}
								className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition-colors cursor-pointer"
							>
								Done
							</button>
						</div>
					) : (
						<>
							<div className="flex items-center gap-3 mb-4">
								<img
									src={
										song.cover ? `https://wsrv.nl/?url=${song.cover}` : "/placeholder.svg"
									}
									alt={song.name}
									className="w-32 h-32 object-cover rounded-md"
								/>
								<div>
									<div className="font-semibold text-red-400">{song.name}</div>
									<div className="text-sm text-red-300/80">{song.artist}</div>
								</div>
							</div>

							<form onSubmit={handleSubmit} className="space-y-4">
								<div className="bg-zinc-700/50 p-3 rounded-md">
									<div className="space-y-2">
										<label className="block text-sm font-medium text-red-300">
											Complete Turnstile to prove you're human:
										</label>
										<div ref={turnstileContainerRef} className="min-h-16" />
										{error && (
											<div className="text-red-400 text-sm mt-1">{error}</div>
										)}
									</div>
								</div>

								<div className="flex justify-end gap-2">
									<button
										type="button"
										onClick={onClose}
										className="px-4 py-2 text-red-400 hover:text-red-300 transition-colors cursor-pointer"
									>
										Done
									</button>
									<button
										type="submit"
										disabled={isSubmitting || !turnstileToken}
										className={`px-4 py-2 bg-red-500 text-white rounded-md transition-colors ${
											isSubmitting || !turnstileToken
												? "opacity-50 cursor-not-allowed"
												: "hover:bg-red-600 cursor-pointer"
										}`}
									>
										{isSubmitting ? "Submitting..." : "Submit Suggestion"}
									</button>
								</div>
							</form>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
