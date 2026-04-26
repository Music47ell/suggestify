import { useEffect, useMemo, useState } from "react";
import type { RankedStat, StatsResponse } from "../types/stats";

const emptyStats: StatsResponse = {
	totalSuggestions: 0,
	uniqueArtists: 0,
	uniqueAlbums: 0,
	suggestionsLast7Days: 0,
	topArtists: [],
	topAlbums: [],
	topCountries: [],
	activityLast14Days: [],
};

function Spinner() {
	return (
		<div className="animate-spin border-t-2 border-red-500 border-solid rounded-full w-12 h-12 mx-auto" />
	);
}

function StatCard({
	label,
	value,
}: {
	label: string;
	value: number;
}) {
	return (
		<div className="bg-zinc-800 border border-red-500/40 rounded-lg p-4">
			<div className="text-sm text-red-300/80">{label}</div>
			<div className="text-3xl font-bold text-red-400 mt-1">{value}</div>
		</div>
	);
}

function RankedList({
	title,
	items,
	withFlags = false,
}: {
	title: string;
	items: RankedStat[];
	withFlags?: boolean;
}) {
	const maxValue = Math.max(...items.map((item) => item.value), 1);
	return (
		<div className="bg-zinc-800 border border-red-500/40 rounded-lg p-4">
			<h3 className="text-lg font-semibold text-red-400 mb-3">{title}</h3>
			{items.length === 0 ? (
				<p className="text-sm text-red-300/70">No data yet.</p>
			) : (
				<div className="space-y-3">
					{items.map((item) => (
						<div key={`${title}-${item.label}`} className="space-y-1">
							<div className="flex items-center justify-between gap-2 text-sm">
								<div className="truncate text-red-200">
									{withFlags && item.flag ? `${item.flag} ` : ""}
									{item.label}
								</div>
								<div className="text-red-300/80">{item.value}</div>
							</div>
							<div className="h-2 bg-zinc-700 rounded-full overflow-hidden">
								<div
									className="h-full bg-red-500"
									style={{ width: `${(item.value / maxValue) * 100}%` }}
								/>
							</div>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

export default function StatsDashboard() {
	const [stats, setStats] = useState<StatsResponse>(emptyStats);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");

	useEffect(() => {
		const fetchStats = async () => {
			try {
				const response = await fetch("/api/stats");
				if (!response.ok) {
					throw new Error("Failed to fetch stats.");
				}

				const contentType = response.headers.get("content-type");
				if (!contentType || !contentType.includes("application/json")) {
					throw new Error("Stats API did not return JSON.");
				}

				const data = (await response.json()) as StatsResponse;
				setStats(data);
			} catch (fetchError) {
				console.error("Failed to fetch stats:", fetchError);
				setError("Could not load stats right now.");
			} finally {
				setIsLoading(false);
			}
		};

		fetchStats();
	}, []);

	const maxActivity = useMemo(
		() => Math.max(...stats.activityLast14Days.map((d) => d.value), 1),
		[stats.activityLast14Days]
	);

	return (
		<div className="min-h-screen bg-zinc-900 text-white">
			<div className="max-w-5xl mx-auto p-6">
				<header className="mb-8 text-center">
					<a href="/" className="text-red-500 hover:text-red-400">
						<h1 className="text-4xl font-bold mb-2 text-red-500 flex items-center justify-center gap-2">
							<span className="text-3xl">🤘</span> Suggestify Stats{" "}
							<span className="text-3xl">📊</span>
						</h1>
					</a>
					<p className="text-red-400 italic">
						A pulse check on what everyone has been suggesting
					</p>
					<div className="mt-3 flex items-center justify-center gap-4 text-sm">
						<a href="/" className="text-red-300 hover:text-red-200 hover:underline">
							Search
						</a>
						<a
							href="/all"
							className="text-red-300 hover:text-red-200 hover:underline"
						>
							All Suggestions
						</a>
					</div>
				</header>

				{isLoading ? (
					<div className="py-12">
						<Spinner />
					</div>
				) : error ? (
					<div className="bg-zinc-800 border border-red-500/40 rounded-lg p-4 text-center text-red-300">
						{error}
					</div>
				) : (
					<div className="space-y-6">
						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
							<StatCard label="Total suggestions" value={stats.totalSuggestions} />
							<StatCard label="Unique artists" value={stats.uniqueArtists} />
							<StatCard label="Unique albums" value={stats.uniqueAlbums} />
							<StatCard label="Last 7 days" value={stats.suggestionsLast7Days} />
						</div>

						<div className="bg-zinc-800 border border-red-500/40 rounded-lg p-4">
							<h3 className="text-lg font-semibold text-red-400 mb-4">
								Last 14 days activity
							</h3>
							{stats.activityLast14Days.length === 0 ? (
								<p className="text-sm text-red-300/70">No activity yet.</p>
							) : (
								<div className="space-y-2">
									<div className="h-40 flex items-end gap-2">
										{stats.activityLast14Days.map((point) => (
											<div key={point.day} className="flex-1 min-w-0 h-full flex items-end">
												<div
													className="w-full bg-red-500/80 hover:bg-red-400 transition-colors rounded-t"
													style={{
														height: `${Math.max(
															point.value > 0 ? 8 : 2,
															(point.value / maxActivity) * 100
														)}%`,
													}}
													title={`${point.label}: ${point.value}`}
												/>
											</div>
										))}
									</div>
									<div className="flex items-center gap-2">
										{stats.activityLast14Days.map((point) => (
											<div
												key={`${point.day}-label`}
												className="flex-1 min-w-0 text-[10px] text-red-300/70 text-center truncate"
											>
												{point.label}
											</div>
										))}
									</div>
								</div>
							)}
						</div>

						<div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
							<RankedList title="Top artists" items={stats.topArtists} />
							<RankedList title="Top albums" items={stats.topAlbums} />
							<RankedList
								title="Top suggestion countries"
								items={stats.topCountries}
								withFlags
							/>
						</div>
					</div>
				)}
			</div>
		</div>
	);
}
