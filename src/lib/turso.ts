import { createClient } from "@libsql/client";

let client: ReturnType<typeof createClient> | null = null;

type EnvSource = Record<string, string | undefined> | undefined;

function readFirstValue(env: EnvSource, keys: string[]) {
	for (const key of keys) {
		const value = env?.[key];
		if (value) {
			return value;
		}
	}

	return undefined;
}

export function getTursoClient(runtimeEnv?: EnvSource) {
	if (client) {
		return client;
	}

	const processEnv =
		typeof process !== "undefined" ? (process.env as EnvSource) : undefined;
	const importMetaEnv = import.meta.env as EnvSource;

	const url = [
		readFirstValue(runtimeEnv, ["TURSO_DATABASE_URL"]),
		readFirstValue(processEnv, ["TURSO_DATABASE_URL"]),
		readFirstValue(importMetaEnv, ["TURSO_DATABASE_URL"]),
	].find(Boolean);

	const authToken = [
		readFirstValue(runtimeEnv, ["TURSO_AUTH_TOKEN"]),
		readFirstValue(processEnv, ["TURSO_AUTH_TOKEN"]),
		readFirstValue(importMetaEnv, ["TURSO_AUTH_TOKEN"]),
	].find(Boolean);

	if (!url) {
		throw new Error("Missing Turso URL. Set TURSO_DATABASE_URL.");
	}

	const isRemoteUrl =
		url.startsWith("libsql://") ||
		url.startsWith("https://") ||
		url.startsWith("http://") ||
		url.startsWith("wss://") ||
		url.startsWith("ws://");

	if (isRemoteUrl && !authToken) {
		throw new Error("Missing Turso auth token. Set TURSO_AUTH_TOKEN.");
	}

	client = createClient({ url, authToken });
	return client;
}
