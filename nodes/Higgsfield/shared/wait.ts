import type { IDataObject } from 'n8n-workflow';
import { sleep } from 'n8n-workflow';

export interface WaitOptions {
	pollIntervalSeconds: number;
	maxWaitMinutes: number;
	/** Longest wait between checks. Higgsfield recommends at most 10 s for generations. */
	maxIntervalSeconds?: number;
}

export interface WaitResult<T> {
	result: T;
	timedOut: boolean;
}

const MIN_INTERVAL_MS = 2_000;
const DEFAULT_MAX_INTERVAL_MS = 10_000;

/**
 * Calls `fetch` until `isDone` is true or Max Wait runs out. The interval starts at
 * Poll Interval and grows ×1.5 with jitter up to Max Interval (Higgsfield's polling guide:
 * start at 2 s, at most 10 s).
 * Uses `sleep` from n8n-workflow, not timer globals.
 */
export async function pollUntil<T extends IDataObject>(
	fetch: () => Promise<T>,
	isDone: (result: T) => boolean,
	options: WaitOptions,
): Promise<WaitResult<T>> {
	const deadline = Date.now() + Math.max(0, options.maxWaitMinutes) * 60_000;
	const maxInterval = Math.max(
		MIN_INTERVAL_MS,
		(options.maxIntervalSeconds ?? DEFAULT_MAX_INTERVAL_MS / 1000) * 1000,
	);
	let interval = Math.min(
		Math.max(MIN_INTERVAL_MS, options.pollIntervalSeconds * 1000),
		maxInterval,
	);

	let result = await fetch();
	while (!isDone(result)) {
		if (Date.now() + interval > deadline) {
			return { result, timedOut: true };
		}
		await sleep(interval + Math.floor(Math.random() * 500));
		result = await fetch();
		interval = Math.min(Math.round(interval * 1.5), maxInterval);
	}
	return { result, timedOut: false };
}

export function readWaitOptions(options: IDataObject, defaults: WaitOptions): WaitOptions {
	const interval = Number(options.pollIntervalSeconds);
	const maxWait = Number(options.maxWaitMinutes);
	return {
		pollIntervalSeconds:
			Number.isFinite(interval) && interval > 0 ? interval : defaults.pollIntervalSeconds,
		maxWaitMinutes: Number.isFinite(maxWait) && maxWait > 0 ? maxWait : defaults.maxWaitMinutes,
	};
}
