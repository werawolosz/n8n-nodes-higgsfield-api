import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const UUID_REGEX_SOURCE =
	'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';

export function isObject(value: unknown): value is IDataObject {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function assertUuid(
	this: IExecuteFunctions,
	value: unknown,
	fieldName: string,
	itemIndex: number,
): string {
	const id = String(value ?? '').trim();
	if (!UUID_REGEX.test(id)) {
		throw new NodeOperationError(this.getNode(), `'${fieldName}' must be a UUID`, {
			itemIndex,
			description: `Got "${id}". Example: 3c90c3cc-0d44-4b50-8888-8dd25736052a`,
		});
	}
	return id;
}

/**
 * Accepts "bytedance/seedance-2.5/image-to-video", "/bytedance/…" or a full
 * https://api.higgsfield.ai/… URL and returns the bare model ID.
 */
export function normalizeModelId(this: IExecuteFunctions, raw: unknown, itemIndex: number): string {
	const id = String(raw ?? '')
		.trim()
		.replace(/^https?:\/\/(api|platform)\.higgsfield\.ai\//i, '')
		.replace(/^\/+/, '')
		.replace(/\/+$/, '');
	if (!id) {
		throw new NodeOperationError(this.getNode(), "'Model' is empty", {
			itemIndex,
			description:
				'Pick a model from the list or paste a model ID, e.g. higgsfield-ai/soul/v2/standard',
		});
	}
	if (/[\s?#]/.test(id)) {
		throw new NodeOperationError(this.getNode(), `'Model' is not a valid model ID: "${id}"`, {
			itemIndex,
			description:
				'A model ID looks like higgsfield-ai/soul/v2/standard (no spaces, no query string)',
		});
	}
	return id;
}

export function parseJsonObject(
	this: IExecuteFunctions,
	value: unknown,
	fieldName: string,
	itemIndex: number,
): IDataObject {
	if (value === undefined || value === null || value === '') return {};
	let parsed: unknown = value;
	if (typeof value === 'string') {
		try {
			parsed = JSON.parse(value);
		} catch (error) {
			throw new NodeOperationError(this.getNode(), `'${fieldName}' is not valid JSON`, {
				itemIndex,
				description: (error as Error).message,
			});
		}
	}
	if (!isObject(parsed)) {
		throw new NodeOperationError(this.getNode(), `'${fieldName}' must be a JSON object`, {
			itemIndex,
			description: 'Example: {"duration": 5, "aspect_ratio": "9:16"}',
		});
	}
	return { ...parsed };
}

/** Splits a list given as an array, or as text with one entry per line or comma-separated. */
export function splitList(value: unknown): string[] {
	if (Array.isArray(value)) {
		return value.map((entry) => String(entry).trim()).filter((entry) => entry !== '');
	}
	return String(value ?? '')
		.split(/[\n,]/)
		.map((entry) => entry.trim())
		.filter((entry) => entry !== '');
}

/** Idempotency-Key: 1–255 visible ASCII characters. */
export function resolveIdempotencyKey(
	this: IExecuteFunctions,
	value: unknown,
	itemIndex: number,
): string {
	const given = String(value ?? '').trim();
	if (given) {
		if (!/^[\x21-\x7E]{1,255}$/.test(given)) {
			throw new NodeOperationError(
				this.getNode(),
				"'Idempotency Key' must be 1–255 visible ASCII characters (no spaces)",
				{ itemIndex },
			);
		}
		return given;
	}
	const random = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
	return `n8n-${this.getExecutionId() ?? 'manual'}-${itemIndex}-${random}`;
}

export function toNumber(value: unknown): number | undefined {
	if (value === undefined || value === null || value === '') return undefined;
	const parsed = typeof value === 'number' ? value : Number(String(value).trim());
	return Number.isFinite(parsed) ? parsed : undefined;
}
