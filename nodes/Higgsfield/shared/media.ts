import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import type { HiggsfieldModel, MediaRole } from './models';
import { DEFAULT_MEDIA_FIELDS, MEDIA_ROLE_LABELS, MEDIA_ROLE_NOUNS } from './models';
import { uploadBinary } from './upload';
import { parseJsonObject, splitList, toNumber } from './utils';

export interface MediaEntry {
	role: MediaRole | 'custom';
	parameterName: string;
	asList: boolean;
	url: string;
}

interface MediaInputParameter {
	attachAs?: string;
	parameterName?: string;
	source?: 'url' | 'binary';
	url?: string;
	binaryPropertyName?: string;
	asList?: boolean;
}

/** Reads Media Inputs. Binary files are uploaded once and replaced by their public URL. */
export async function resolveMediaInputs(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<MediaEntry[]> {
	const media = this.getNodeParameter('mediaInputs', itemIndex, {}) as {
		input?: MediaInputParameter[];
	};
	const entries: MediaEntry[] = [];
	for (const input of media.input ?? []) {
		const role = (input.attachAs ?? 'custom') as MediaRole | 'custom';
		const parameterName = String(input.parameterName ?? '').trim();
		if (role === 'custom' && !parameterName) {
			throw new NodeOperationError(
				this.getNode(),
				"A media input set to 'Custom Parameter' has an empty 'Parameter Name'",
				{ itemIndex },
			);
		}

		let url: string;
		if (input.source === 'binary') {
			const field = String(input.binaryPropertyName ?? 'data').trim() || 'data';
			url = (await uploadBinary.call(this, itemIndex, field)).publicUrl;
		} else {
			url = String(input.url ?? '').trim();
			if (!/^https?:\/\//i.test(url)) {
				throw new NodeOperationError(
					this.getNode(),
					'A media input needs a URL starting with http:// or https://',
					{ itemIndex, description: `Got "${url}"` },
				);
			}
		}
		entries.push({ role, parameterName, asList: input.asList === true, url });
	}
	return entries;
}

export function describeMedia(model: HiggsfieldModel): string {
	const roles = Object.keys(model.media) as MediaRole[];
	if (roles.length === 0) return 'no media inputs';
	return roles.map((role) => `${MEDIA_ROLE_LABELS[role]} (${model.media[role]})`).join(', ');
}

/** The roles in `entries` that `model` cannot take. */
export function unsupportedRoles(entries: MediaEntry[], model: HiggsfieldModel): MediaRole[] {
	const missing = new Set<MediaRole>();
	for (const entry of entries) {
		if (entry.role !== 'custom' && !model.media[entry.role]) missing.add(entry.role);
	}
	return [...missing];
}

/**
 * Puts media URLs into the request body under the model's own field names.
 * Fields ending in `_urls` take a list; other fields take exactly one URL.
 * Models pasted By ID (not in the catalog) use the common names in DEFAULT_MEDIA_FIELDS.
 */
export function applyMedia(
	this: IExecuteFunctions,
	itemIndex: number,
	body: IDataObject,
	entries: MediaEntry[],
	model: HiggsfieldModel | undefined,
): void {
	const singleFields = new Set<string>();
	const listFields = new Set<string>();
	for (const entry of entries) {
		let field: string;
		let asList: boolean;
		if (entry.role === 'custom') {
			field = entry.parameterName;
			asList = entry.asList;
		} else {
			const mapped = model ? model.media[entry.role] : DEFAULT_MEDIA_FIELDS[entry.role];
			if (!mapped) {
				throw new NodeOperationError(
					this.getNode(),
					`${model?.name ?? 'This model'} does not take ${MEDIA_ROLE_NOUNS[entry.role]}`,
					{
						itemIndex,
						description: `It takes: ${model ? describeMedia(model) : 'see its API page'}. For other inputs choose 'Custom Parameter'.`,
					},
				);
			}
			field = mapped;
			asList = mapped.endsWith('_urls');
		}

		if (asList) {
			if (!listFields.has(field)) {
				body[field] = [];
				listFields.add(field);
			}
			(body[field] as string[]).push(entry.url);
		} else {
			if (singleFields.has(field)) {
				throw new NodeOperationError(
					this.getNode(),
					`'${field}' takes one file, but more than one media input goes there`,
					{ itemIndex },
				);
			}
			body[field] = entry.url;
			singleFields.add(field);
		}
	}
}

/** Common Settings → the usual field names; Generate Audio follows the model's own switch. */
export function applyCommonSettings(
	this: IExecuteFunctions,
	itemIndex: number,
	body: IDataObject,
	model: HiggsfieldModel | undefined,
): void {
	const settings = this.getNodeParameter('commonSettings', itemIndex, {}) as IDataObject;

	const aspectRatio = String(settings.aspectRatio ?? '').trim();
	if (aspectRatio) body.aspect_ratio = aspectRatio;
	const resolution = String(settings.resolution ?? '').trim();
	if (resolution) body.resolution = resolution;
	const duration = toNumber(settings.duration);
	if (duration !== undefined) body.duration = duration;
	const seed = toNumber(settings.seed);
	if (seed !== undefined) body.seed = seed;
	const negativePrompt = String(settings.negativePrompt ?? '').trim();
	if (negativePrompt) body.negative_prompt = negativePrompt;

	if (settings.generateAudio !== undefined) {
		const on = settings.generateAudio === true;
		const toggle = model ? model.audio : 'generate_audio';
		if (!toggle) {
			if (on) {
				throw new NodeOperationError(
					this.getNode(),
					`${model?.name ?? 'This model'} cannot generate audio`,
					{ itemIndex, description: "Remove 'Generate Audio' or pick a model with audio." },
				);
			}
		} else if (toggle === 'sound') {
			body.sound = on ? 'on' : 'off';
		} else {
			body.generate_audio = on;
		}
	}
}

/**
 * Request body for a model: Parameters (JSON), then Common Settings, then Prompt,
 * then Media Inputs. Later sources replace the same keys.
 */
export function buildModelBody(
	this: IExecuteFunctions,
	itemIndex: number,
	entries: MediaEntry[],
	model: HiggsfieldModel | undefined,
): IDataObject {
	const body = parseJsonObject.call(
		this,
		this.getNodeParameter('parameters', itemIndex, '{}'),
		'Parameters (JSON)',
		itemIndex,
	);
	applyCommonSettings.call(this, itemIndex, body, model);
	const prompt = String(this.getNodeParameter('prompt', itemIndex, '') ?? '').trim();
	if (prompt) body.prompt = prompt;
	applyMedia.call(this, itemIndex, body, entries, model);
	return body;
}

/** URLs from a URL list field plus files from comma-separated binary fields (uploaded). */
export async function collectUrls(
	this: IExecuteFunctions,
	itemIndex: number,
	urlsParameter: string,
	binaryFieldsParameter: string,
	label: string,
	max: number,
): Promise<string[]> {
	const urls = splitList(this.getNodeParameter(urlsParameter, itemIndex, ''));
	for (const url of urls) {
		if (!/^https?:\/\//i.test(url)) {
			throw new NodeOperationError(this.getNode(), `Not a usable URL in '${label}': "${url}"`, {
				itemIndex,
			});
		}
	}
	const fields = splitList(this.getNodeParameter(binaryFieldsParameter, itemIndex, ''));
	if (urls.length + fields.length > max) {
		throw new NodeOperationError(
			this.getNode(),
			`'${label}' allows at most ${max} files, got ${urls.length + fields.length}`,
			{ itemIndex },
		);
	}
	for (const field of fields) {
		urls.push((await uploadBinary.call(this, itemIndex, field)).publicUrl);
	}
	return urls;
}
