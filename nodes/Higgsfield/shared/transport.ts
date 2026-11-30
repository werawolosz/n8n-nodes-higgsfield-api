import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, sleep } from 'n8n-workflow';

import { isObject } from './utils';

export const BASE_URL = 'https://api.higgsfield.ai';
export const CREDENTIALS_NAME = 'higgsfieldPlatformApi';

type Context = IExecuteFunctions | ILoadOptionsFunctions;

export interface FullResponse {
	body: unknown;
	headers: Record<string, string | string[] | undefined>;
	statusCode: number;
}

export interface RequestExtras {
	qs?: IDataObject;
	headers?: Record<string, string>;
	itemIndex?: number;
	/** Retry 429, 500 and 503. Only for calls that are safe to repeat. */
	retry?: boolean;
	/** Messages for specific HTTP statuses, replacing the defaults below. */
	messages?: Partial<Record<number, string>>;
	/** Shown in the error description when known. */
	requestId?: string;
}

const MAX_ATTEMPTS = 3;
const MAX_RETRY_WAIT_MS = 60_000;

const DEFAULT_MESSAGES: Record<number, string> = {
	400: 'Higgsfield rejected the request',
	401: 'Higgsfield did not accept the API key. The credential needs the full key-id:key-secret value from the Console',
	403: 'Your Higgsfield API balance may be empty, or the API key is disabled. Add funds or check the key in the Higgsfield Console',
	404: 'Not found on this Higgsfield account',
	409: 'The request is not finished yet',
	422: "Higgsfield could not validate the input. Check the parameter names and values on the model's API page",
	423: 'The model is temporarily locked. Try again later',
	429: 'Too many requests for your Higgsfield account. Try again later',
	500: 'Higgsfield had an internal error. Try again later',
	503: 'Higgsfield is temporarily unavailable. Try again later',
};

export function getHeader(
	headers: FullResponse['headers'] | undefined,
	name: string,
): string | undefined {
	if (!headers) return undefined;
	const value = headers[name.toLowerCase()] ?? headers[name];
	if (Array.isArray(value)) return value[0];
	return value === undefined ? undefined : String(value);
}

/** Turns Higgsfield's `detail` (string, validation list or object) into readable text. */
export function formatDetail(body: unknown): string {
	if (typeof body === 'string') return body.slice(0, 1000);
	if (!isObject(body)) return '';
	const detail = body.detail ?? body.error ?? body.message;
	if (typeof detail === 'string') return detail;
	if (Array.isArray(detail)) {
		return detail
			.map((entry) => {
				if (!isObject(entry)) return String(entry);
				const parts = Array.isArray(entry.loc)
					? entry.loc.filter((part) => part !== 'body').map(String)
					: [];
				const location = parts.length > 0 ? `${parts.join('.')}: ` : '';
				const message = typeof entry.msg === 'string' ? entry.msg : JSON.stringify(entry);
				return `${location}${message}`;
			})
			.join('\n');
	}
	if (isObject(detail)) {
		const message = typeof detail.message === 'string' ? detail.message : '';
		const code = typeof detail.code === 'string' ? ` (${detail.code})` : '';
		return `${message}${code}`.trim() || JSON.stringify(detail);
	}
	return JSON.stringify(body).slice(0, 1000);
}

function isRetryable(status: number, body: unknown): boolean {
	if (status === 500 || status === 503) return true;
	if (status === 429) {
		const detail = isObject(body) && isObject(body.detail) ? body.detail : undefined;
		return detail?.retryable !== false;
	}
	return false;
}

function retryDelayMs(attempt: number, headers: FullResponse['headers']): number {
	const retryAfter = Number(getHeader(headers, 'retry-after'));
	if (Number.isFinite(retryAfter) && retryAfter > 0) {
		return Math.min(retryAfter * 1000, MAX_RETRY_WAIT_MS);
	}
	return Math.min(2 ** attempt * 1000 + Math.floor(Math.random() * 500), MAX_RETRY_WAIT_MS);
}

function buildApiError(this: Context, response: FullResponse, extras: RequestExtras): NodeApiError {
	const { statusCode: status, body, headers } = response;
	const detail = formatDetail(body);
	const detailCode =
		isObject(body) && isObject(body.detail) && typeof body.detail.code === 'string'
			? body.detail.code
			: undefined;

	let message =
		extras.messages?.[status] ?? DEFAULT_MESSAGES[status] ?? `Higgsfield returned HTTP ${status}`;
	if (status === 429 && detailCode === 'account_queue_full' && !extras.messages?.[429]) {
		message = 'Your Higgsfield queue is full. Nothing was created or charged. Try again later';
	}

	const lines: string[] = [];
	if (detail) lines.push(detail);
	if (extras.requestId) lines.push(`Request ID: ${extras.requestId}`);
	const retryAfter = getHeader(headers, 'retry-after');
	if (status === 429 && retryAfter) lines.push(`Retry after: ${retryAfter} s`);
	const correlationId = getHeader(headers, 'x-correlation-id');
	if (correlationId) lines.push(`Correlation ID (for Higgsfield support): ${correlationId}`);

	const errorBody: JsonObject = isObject(body)
		? (body as JsonObject)
		: { detail: typeof body === 'string' ? body : '' };

	return new NodeApiError(this.getNode(), errorBody, {
		message,
		description: lines.join('\n'),
		httpCode: String(status),
		itemIndex: extras.itemIndex,
	});
}

export async function higgsfieldApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	endpoint: string,
	body?: IDataObject,
	extras: RequestExtras = {},
): Promise<unknown> {
	const options: IHttpRequestOptions = {
		method,
		url: `${BASE_URL}${endpoint}`,
		headers: { Accept: 'application/json', ...extras.headers },
		json: true,
		returnFullResponse: true,
		// Status codes are handled below so users see Higgsfield's own message.
		ignoreHttpStatusErrors: true,
	};
	if (extras.qs && Object.keys(extras.qs).length > 0) options.qs = extras.qs;
	if (body !== undefined) options.body = body;

	for (let attempt = 1; ; attempt++) {
		const response = (await this.helpers.httpRequestWithAuthentication.call(
			this,
			CREDENTIALS_NAME,
			options,
		)) as FullResponse;

		if (response.statusCode >= 200 && response.statusCode < 300) {
			return response.body;
		}
		if (extras.retry && attempt < MAX_ATTEMPTS && isRetryable(response.statusCode, response.body)) {
			await sleep(retryDelayMs(attempt, response.headers));
			continue;
		}
		throw buildApiError.call(this, response, extras);
	}
}
