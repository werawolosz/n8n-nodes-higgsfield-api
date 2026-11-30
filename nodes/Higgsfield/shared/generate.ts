import type { IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { collectOutputUrls, downloadOutputs } from './output';
import { higgsfieldApiRequest } from './transport';
import { resolveIdempotencyKey, toNumber } from './utils';
import { pollUntil, readWaitOptions } from './wait';

export const TERMINAL_STATUSES = ['completed', 'failed', 'nsfw', 'canceled'];

function operationError(
	this: IExecuteFunctions,
	itemIndex: number,
	message: string,
	description: string,
	requestId?: string,
): NodeOperationError {
	const error = new NodeOperationError(this.getNode(), message, {
		itemIndex,
		description: requestId ? `${description}\nRequest ID: ${requestId}` : description,
	});
	if (requestId) error.context.requestId = requestId;
	return error;
}

export interface Estimate {
	/** Exact price, when Higgsfield returns one. */
	usd: number | undefined;
	credits: number | undefined;
	/** Price worked out from a rate description (e.g. "720p: $0.0315" per video second × duration). */
	approxUsd: number | undefined;
	/** Some models answer with a rate description instead of a price. */
	pricingDescription: string | undefined;
	raw: IDataObject;
}

/** The exact price, or the worked-out one when Higgsfield gave only a rate. */
export function priceOf(estimate: Estimate): number | undefined {
	return estimate.usd ?? estimate.approxUsd;
}

/**
 * Works out a price from a per-second rate description and the request body.
 * Only when the rate for the chosen resolution and the duration are both known.
 */
export function approximateUsd(description: string, body: IDataObject): number | undefined {
	if (!/per (?:video )?second/i.test(description)) return undefined;
	const rates = new Map<string, number>();
	const pattern = /(\d{3,4}p)\s*:\s*\$\s*(\d+(?:\.\d+)?)/gi;
	let match = pattern.exec(description);
	while (match) {
		rates.set(match[1].toLowerCase(), Number(match[2]));
		match = pattern.exec(description);
	}
	if (rates.size === 0) return undefined;
	const resolution = typeof body.resolution === 'string' ? body.resolution.toLowerCase() : '';
	const rate = resolution
		? rates.get(resolution)
		: rates.size === 1
			? [...rates.values()][0]
			: undefined;
	const duration = toNumber(body.duration);
	if (rate === undefined || duration === undefined || duration <= 0) return undefined;
	return Math.round(rate * duration * 10000) / 10000;
}

export async function estimateCost(
	this: IExecuteFunctions,
	itemIndex: number,
	modelId: string,
	body: IDataObject,
): Promise<Estimate> {
	const raw = (await higgsfieldApiRequest.call(this, 'POST', `/estimate/${modelId}`, body, {
		itemIndex,
		retry: true,
		messages: {
			404: `No price for model '${modelId}': the model was not found or is not available to this account`,
		},
	})) as IDataObject;
	const usd = toNumber(raw.usd);
	const pricingDescription =
		typeof raw.pricing_description === 'string' && raw.pricing_description.trim()
			? raw.pricing_description.trim()
			: undefined;
	if (usd === undefined && pricingDescription === undefined) {
		throw new NodeOperationError(this.getNode(), 'Higgsfield did not return a price', {
			itemIndex,
			description: JSON.stringify(raw),
		});
	}
	return {
		usd,
		credits: toNumber(raw.credits),
		approxUsd:
			usd === undefined && pricingDescription
				? approximateUsd(pricingDescription, body)
				: undefined,
		pricingDescription,
		raw,
	};
}

export async function getStatus(
	this: IExecuteFunctions,
	itemIndex: number,
	requestId: string,
): Promise<IDataObject> {
	return (await higgsfieldApiRequest.call(this, 'GET', `/requests/${requestId}/status`, undefined, {
		itemIndex,
		retry: true,
		requestId,
		messages: { 404: `No generation with request ID '${requestId}' on this account` },
	})) as IDataObject;
}

export async function waitForGeneration(
	this: IExecuteFunctions,
	itemIndex: number,
	requestId: string,
	options: IDataObject,
) {
	return await pollUntil(
		async () => await getStatus.call(this, itemIndex, requestId),
		(status) => TERMINAL_STATUSES.includes(String(status.status)),
		readWaitOptions(options, { pollIntervalSeconds: 2, maxWaitMinutes: 15 }),
	);
}

export function assertSucceeded(
	this: IExecuteFunctions,
	itemIndex: number,
	result: IDataObject,
	requestId: string,
): void {
	const apiError = typeof result.error === 'string' ? result.error : '';
	switch (result.status) {
		case 'completed':
			return;
		case 'failed':
			throw operationError.call(
				this,
				itemIndex,
				'Higgsfield could not finish the generation',
				`${apiError || 'No reason given.'} Failed generations are not charged.`,
				requestId,
			);
		case 'nsfw':
			throw operationError.call(
				this,
				itemIndex,
				'Higgsfield blocked the result as NSFW',
				'Not charged. Change the prompt or the inputs.',
				requestId,
			);
		case 'canceled':
			throw operationError.call(
				this,
				itemIndex,
				'The generation was canceled',
				'A canceled queued generation is refunded.',
				requestId,
			);
		default:
			throw operationError.call(
				this,
				itemIndex,
				`Unexpected generation status '${String(result.status)}'`,
				JSON.stringify(result),
				requestId,
			);
	}
}

export async function buildOutputItem(
	this: IExecuteFunctions,
	itemIndex: number,
	result: IDataObject,
	extra: IDataObject,
	options: IDataObject,
): Promise<INodeExecutionData> {
	const outputUrls = result.status === 'completed' ? collectOutputUrls(result) : [];
	const item: INodeExecutionData = { json: { ...result, ...extra, outputUrls } };
	if (options.downloadOutput === true && outputUrls.length > 0) {
		const field = String(options.binaryPropertyName ?? 'data').trim() || 'data';
		item.binary = await downloadOutputs.call(
			this,
			itemIndex,
			outputUrls,
			String(result.request_id ?? ''),
			field,
		);
	}
	return item;
}

/**
 * Submits a generation with the shared Options (idempotency, retention, webhook,
 * Max Cost) and, when Wait for Result is on, waits and returns the output.
 */
export async function submitGeneration(
	this: IExecuteFunctions,
	itemIndex: number,
	modelId: string,
	body: IDataObject,
): Promise<INodeExecutionData[]> {
	const options = this.getNodeParameter('options', itemIndex, {}) as IDataObject;
	const waitForResult = this.getNodeParameter('waitForResult', itemIndex, true) as boolean;

	const headers: Record<string, string> = {
		'Idempotency-Key': resolveIdempotencyKey.call(this, options.idempotencyKey, itemIndex),
	};
	if (options.keepDataForHours !== undefined) {
		const hours = toNumber(options.keepDataForHours);
		if (hours === undefined || hours < 1) {
			throw new NodeOperationError(this.getNode(), "'Keep Data For (Hours)' must be at least 1", {
				itemIndex,
			});
		}
		headers['Hf-Expires-After'] = String(Math.round(hours * 3600));
	}

	const qs: IDataObject = {};
	const webhookUrl = String(options.webhookUrl ?? '').trim();
	if (webhookUrl) {
		if (!/^https:\/\//i.test(webhookUrl)) {
			throw new NodeOperationError(this.getNode(), "'Webhook URL' must start with https://", {
				itemIndex,
				description: `Got "${webhookUrl}". Higgsfield only calls HTTPS addresses.`,
			});
		}
		qs.hf_webhook = webhookUrl;
	}

	const extra: IDataObject = { model: modelId };
	// Shows in the output which character was used, so a wrong-looking result can be traced.
	if (typeof body.custom_reference_id === 'string') {
		extra.soulId = body.custom_reference_id;
		extra.soulIdStrength = body.custom_reference_strength ?? null;
	}
	if (options.maxCostUsd !== undefined) {
		const maxCost = toNumber(options.maxCostUsd);
		if (maxCost === undefined || maxCost < 0) {
			throw new NodeOperationError(this.getNode(), "'Max Cost (USD)' must be 0 or more", {
				itemIndex,
			});
		}
		const estimate = await estimateCost.call(this, itemIndex, modelId, body);
		const price = priceOf(estimate);
		if (price === undefined) {
			throw new NodeOperationError(
				this.getNode(),
				'Higgsfield gave only a rate for this job, so Max Cost cannot be checked',
				{
					itemIndex,
					description: `${estimate.pricingDescription ?? ''}\nNothing was submitted or charged. The node can work out a price from a per-second rate when Duration (and, if several rates are listed, Resolution) is set. Otherwise remove Max Cost (USD) to run without the check, or check the rate yourself first with Estimate Cost.`,
				},
			);
		}
		extra.estimatedUsd = price;
		if (estimate.usd === undefined) extra.estimateIsExact = false;
		if (price > maxCost) {
			throw new NodeOperationError(
				this.getNode(),
				`Estimated cost $${price} is above Max Cost $${maxCost}`,
				{
					itemIndex,
					description:
						'Nothing was submitted or charged. Raise Max Cost (USD) or change the inputs (duration, resolution, batch size), or use Model → Compare Costs to find a cheaper model.',
				},
			);
		}
	}

	const submitted = (await higgsfieldApiRequest.call(this, 'POST', `/${modelId}`, body, {
		qs,
		headers,
		itemIndex,
		retry: true, // safe: the Idempotency-Key makes a repeat return the first request
		messages: {
			404: `Model '${modelId}' was not found or is not available to this account`,
		},
	})) as IDataObject;

	const requestId = typeof submitted.request_id === 'string' ? submitted.request_id : '';
	if (!waitForResult || !requestId) {
		return [{ json: { ...submitted, ...extra } }];
	}

	const { result, timedOut } = await waitForGeneration.call(this, itemIndex, requestId, options);
	if (timedOut) {
		return [{ json: { ...result, ...extra, waitTimedOut: true } }];
	}
	assertSucceeded.call(this, itemIndex, result, requestId);
	return [await buildOutputItem.call(this, itemIndex, result, extra, options)];
}
