export interface Suggestion {
	track_id?: number;
	track_title: string;
	artist_name: string;
	album_name: string;
	link: string;
	cover_url?: string;
	geolocation?: {
		flag: string;
		city: string;
		country: string;
	};
}
