import type { IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { higgsfieldApiRequest } from '../../shared/transport';
import { uploadBinary } from '../../shared/upload';
import { assertUuid, isObject, splitList } from '../../shared/utils';
import { pollUntil, readWaitOptions } from '../../shared/wait';

const MAX_NAME_LENGTH = 100;
const MIN_IMAGES = 1;
const MAX_IMAGES = 100;
const MAX_URL_LENGTH = 2083;
const PAGE_SIZE = 20;
const TRAINING_DONE = ['completed', 'failed'];

export async function getSoulId(
	this: IExecuteFunctions,
	itemIndex: number,
	referenceId: string,
): Promise<IDataObject> {
	return (await higgsfieldApiRequest.call(
		this,
		'GET',
		`/v1/custom-references/${referenceId}`,
		undefined,
		{
			itemIndex,
			retry: true,
			messages: { 404: `No Soul ID '${referenceId}' on this account` },
		},
	)) as IDataObject;
}

/** Waits for training when asked to; throws on a failed training. */
async function maybeWaitForTraining(
	this: IExecuteFunctions,
	itemIndex: number,
	reference: IDataObject,
	options: IDataObject,
	throwOnFailed: boolean,
): Promise<INodeExecutionData[]> {
	if (options.waitForTraining !== true || typeof reference.id !== 'string') {
		return [{ json: reference }];
	}
	const referenceId = reference.id;
	const { result, timedOut } = await pollUntil(
		async () => await getSoulId.call(this, itemIndex, referenceId),
		(current) => TRAINING_DONE.includes(String(current.status)),
		{
			...readWaitOptions(options, { pollIntervalSeconds: 15, maxWaitMinutes: 30 }),
			maxIntervalSeconds: 30, // training takes minutes; no polling guidance for Soul IDs
		},
	);
	if (timedOut) return [{ json: { ...result, waitTimedOut: true } }];
	if (throwOnFailed && result.status === 'failed') {
		throw new NodeOperationError(this.getNode(), 'Soul ID training failed', {
			itemIndex,
			description: `${String(result.fail_reason ?? 'No reason given.')}\nSoul ID: ${referenceId}`,
		});
	}
	return [{ json: result }];
}

async function collectImageUrls(this: IExecuteFunctions, itemIndex: number): Promise<string[]> {
	const source = this.getNodeParameter('imagesSource', itemIndex) as string;

	const checkCount = (count: number) => {
		if (count < MIN_IMAGES || count > MAX_IMAGES) {
			throw new NodeOperationError(
				this.getNode(),
				`A Soul ID needs ${MIN_IMAGES} to ${MAX_IMAGES} images, got ${count}`,
				{ itemIndex },
			);
		}
	};

	if (source === 'urls') {
		const urls = splitList(this.getNodeParameter('imageUrls', itemIndex));
		checkCount(urls.length);
		for (const url of urls) {
			if (!/^https?:\/\//i.test(url) || url.length > MAX_URL_LENGTH) {
				throw new NodeOperationError(this.getNode(), `Not a usable image URL: "${url}"`, {
					itemIndex,
					description: `Each URL must be public, start with http:// or https:// and have at most ${MAX_URL_LENGTH} characters.`,
				});
			}
		}
		return urls;
	}

	const fields =
		source === 'allBinary'
			? Object.keys(this.getInputData()[itemIndex].binary ?? {})
			: splitList(this.getNodeParameter('binaryFields', itemIndex));
	checkCount(fields.length); // before uploading anything
	const urls: string[] = [];
	for (const field of fields) {
		urls.push((await uploadBinary.call(this, itemIndex, field)).publicUrl);
	}
	return urls;
}

export async function executeSoulId(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	switch (operation) {
		case 'create': {
			const name = String(this.getNodeParameter('name', itemIndex) ?? '').trim();
			if (!name) {
				throw new NodeOperationError(this.getNode(), "'Name' is empty", { itemIndex });
			}
			if (name.length > MAX_NAME_LENGTH) {
				throw new NodeOperationError(
					this.getNode(),
					`'Name' has ${name.length} characters; the limit is ${MAX_NAME_LENGTH}`,
					{ itemIndex },
				);
			}
			const modelVersion = this.getNodeParameter('modelVersion', itemIndex) as string;
			const options = this.getNodeParameter('options', itemIndex, {}) as IDataObject;
			const imageUrls = await collectImageUrls.call(this, itemIndex);

			// No retry: idempotency is not documented, and a repeat could train (and charge) twice.
			const created = (await higgsfieldApiRequest.call(
				this,
				'POST',
				'/v1/custom-references',
				{
					name,
					model_version: modelVersion,
					input_images: imageUrls.map((url) => ({ type: 'image_url', image_url: url })),
				},
				{
					itemIndex,
					retry: false,
					messages: {
						429: 'Too many Soul IDs are training on this account. Nothing was charged. Wait and try again',
					},
				},
			)) as IDataObject;
			return await maybeWaitForTraining.call(this, itemIndex, created, options, true);
		}

		case 'get': {
			const referenceId = assertUuid.call(
				this,
				this.getNodeParameter('referenceId', itemIndex),
				'Soul ID',
				itemIndex,
			);
			const options = this.getNodeParameter('options', itemIndex, {}) as IDataObject;
			const reference = await getSoulId.call(this, itemIndex, referenceId);
			return await maybeWaitForTraining.call(this, itemIndex, reference, options, false);
		}

		case 'getMany': {
			const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
			const limit = returnAll ? Infinity : (this.getNodeParameter('limit', itemIndex) as number);
			const filters = this.getNodeParameter('filters', itemIndex, {}) as IDataObject;
			const statuses = (filters.statuses as string[] | undefined) ?? [];
			const versions = (filters.modelVersions as string[] | undefined) ?? [];

			const results: INodeExecutionData[] = [];
			for (let page = 1; results.length < limit; page++) {
				const response = (await higgsfieldApiRequest.call(
					this,
					'GET',
					'/v1/custom-references/list',
					undefined,
					{ itemIndex, retry: true, qs: { page, page_size: PAGE_SIZE } },
				)) as IDataObject;
				const items = Array.isArray(response.items) ? response.items : [];
				for (const reference of items) {
					if (!isObject(reference)) continue;
					if (statuses.length && !statuses.includes(String(reference.status))) continue;
					if (versions.length && !versions.includes(String(reference.model_version))) continue;
					results.push({ json: reference });
					if (results.length >= limit) break;
				}
				const totalPages = Number(response.total_pages);
				if (items.length === 0 || !Number.isFinite(totalPages) || page >= totalPages) break;
			}
			return results;
		}

		case 'delete': {
			const referenceId = assertUuid.call(
				this,
				this.getNodeParameter('referenceId', itemIndex),
				'Soul ID',
				itemIndex,
			);
			await higgsfieldApiRequest.call(
				this,
				'DELETE',
				`/v1/custom-references/${referenceId}`,
				undefined,
				{
					itemIndex,
					retry: true,
					messages: { 404: `No Soul ID '${referenceId}' on this account` },
				},
			);
			return [{ json: { referenceId, deleted: true } }];
		}
	}

	throw new NodeOperationError(this.getNode(), `Unsupported operation '${operation}'`, {
		itemIndex,
	});
}
