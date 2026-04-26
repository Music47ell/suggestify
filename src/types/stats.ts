export interface RankedStat {
	label: string;
	value: number;
	flag?: string;
}

export interface DailyStat {
	day: string;
	label: string;
	value: number;
}

export interface StatsResponse {
	totalSuggestions: number;
	uniqueArtists: number;
	uniqueAlbums: number;
	suggestionsLast7Days: number;
	topArtists: RankedStat[];
	topAlbums: RankedStat[];
	topCountries: RankedStat[];
	activityLast14Days: DailyStat[];
}
