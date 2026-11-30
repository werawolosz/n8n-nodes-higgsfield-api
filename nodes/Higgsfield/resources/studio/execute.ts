import type { IDataObject, IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { submitGeneration } from '../../shared/generate';
import { collectUrls } from '../../shared/media';
import {
	ADS_STUDIO_MODEL_ID,
	CINEMA_STUDIO_MODEL_ID,
	MARKETING_IMAGE_MODEL_IDS,
	RESTYLE_MODEL_ID,
} from '../../shared/models';
import { uploadBinary } from '../../shared/upload';
import { assertUuid, toNumber } from '../../shared/utils';

function requiredText(
	this: IExecuteFunctions,
	itemIndex: number,
	parameter: string,
	label: string,
	maxLength: number,
): string {
	const text = String(this.getNodeParameter(parameter, itemIndex, '') ?? '').trim();
	if (!text) throw new NodeOperationError(this.getNode(), `'${label}' is empty`, { itemIndex });
	if (text.length > maxLength) {
		throw new NodeOperationError(
			this.getNode(),
			`'${label}' has ${text.length} characters; the limit is ${maxLength}`,
			{ itemIndex },
		);
	}
	return text;
}

function optionalText(
	this: IExecuteFunctions,
	itemIndex: number,
	value: unknown,
	label: string,
	maxLength: number,
): string | undefined {
	const text = String(value ?? '').trim();
	if (!text) return undefined;
	if (text.length > maxLength) {
		throw new NodeOperationError(
			this.getNode(),
			`'${label}' has ${text.length} characters; the limit is ${maxLength}`,
			{ itemIndex },
		);
	}
	return text;
}

async function adsBody(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const body: IDataObject = {
		prompt: requiredText.call(this, itemIndex, 'prompt', 'Brief', 8000),
		aspect_ratio: this.getNodeParameter('aspectRatio', itemIndex) as string,
	};
	const batchSize = toNumber(this.getNodeParameter('batchSize', itemIndex, 1)) ?? 1;
	if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 8) {
		throw new NodeOperationError(
			this.getNode(),
			"'Number of Ads' must be a whole number from 1 to 8",
			{
				itemIndex,
			},
		);
	}
	body.batch_size = batchSize;
	const images = await collectUrls.call(
		this,
		itemIndex,
		'imageUrls',
		'imageBinaryFields',
		'Product Image',
		10,
	);
	if (images.length > 0) body.image_urls = images;

	const extra = this.getNodeParameter('additionalFields', itemIndex, {}) as IDataObject;
	const niche = optionalText.call(this, itemIndex, extra.niche, 'Niche', 1000);
	if (niche) body.niche = niche;
	const language = optionalText.call(this, itemIndex, extra.language, 'Language', 80);
	if (language) body.language = language;
	const audience = optionalText.call(
		this,
		itemIndex,
		extra.targetAudience,
		'Target Audience',
		2000,
	);
	if (audience) body.target_audience = audience;
	return body;
}

const CINEMA_CONTROLS: Record<string, string> = {
	cameraAperture: 'camera_aperture',
	cameraLens: 'camera_lens',
	cameraModel: 'camera_model',
	cameraMovement: 'camera_movement',
	colorPalette: 'color_palette',
	era: 'era',
	genre: 'genre',
	light: 'light',
	pacing: 'pacing',
};

async function cinemaBody(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	const prompt = requiredText.call(this, itemIndex, 'prompt', 'Prompt', 100000);
	const duration = toNumber(this.getNodeParameter('duration', itemIndex, 5)) ?? 5;
	if (!Number.isInteger(duration) || duration < 4 || duration > 30) {
		throw new NodeOperationError(
			this.getNode(),
			"'Duration (Seconds)' must be a whole number from 4 to 30",
			{
				itemIndex,
			},
		);
	}
	const body: IDataObject = {
		prompt,
		duration,
		resolution: this.getNodeParameter('resolution', itemIndex) as string,
		aspect_ratio: this.getNodeParameter('aspectRatio', itemIndex) as string,
		generate_audio: this.getNodeParameter('generateAudio', itemIndex, true) as boolean,
	};

	const images = await collectUrls.call(
		this,
		itemIndex,
		'imageUrls',
		'imageBinaryFields',
		'Reference Image',
		30,
	);
	const videos = await collectUrls.call(
		this,
		itemIndex,
		'videoUrls',
		'videoBinaryFields',
		'Reference Video',
		10,
	);
	const audios = await collectUrls.call(
		this,
		itemIndex,
		'audioUrls',
		'audioBinaryFields',
		'Reference Audio',
		10,
	);
	if (images.length + videos.length + audios.length > 50) {
		throw new NodeOperationError(
			this.getNode(),
			'Cinema Studio takes at most 50 references in total',
			{
				itemIndex,
			},
		);
	}
	// Prompt tokens like <<<image_2>>> must point at an attached file of that type.
	const counts: Record<string, number> = {
		image: images.length,
		video: videos.length,
		audio: audios.length,
	};
	for (const match of prompt.matchAll(/<<<(image|video|audio)_(\d+)>>>/g)) {
		const [token, kind, number] = match;
		if (Number(number) < 1 || Number(number) > counts[kind]) {
			throw new NodeOperationError(
				this.getNode(),
				`The prompt refers to ${token}, but there is no such ${kind}`,
				{
					itemIndex,
					description: `Attached: ${counts.image} images, ${counts.video} videos, ${counts.audio} audio files. Tokens are numbered from 1.`,
				},
			);
		}
	}
	if (images.length > 0) body.image_urls = images;
	if (videos.length > 0) body.video_urls = videos;
	if (audios.length > 0) body.audio_urls = audios;

	const controls = this.getNodeParameter('directorControls', itemIndex, {}) as IDataObject;
	for (const [parameter, field] of Object.entries(CINEMA_CONTROLS)) {
		if (controls[parameter] !== undefined && controls[parameter] !== '') {
			body[field] = controls[parameter];
		}
	}
	return body;
}

async function marketingBody(
	this: IExecuteFunctions,
	itemIndex: number,
): Promise<{ modelId: string; body: IDataObject }> {
	const version = this.getNodeParameter('version', itemIndex) as string;
	const modelId = MARKETING_IMAGE_MODEL_IDS[version] ?? MARKETING_IMAGE_MODEL_IDS.flare;
	const body: IDataObject = {
		prompt: requiredText.call(this, itemIndex, 'prompt', 'Prompt', 5000),
	};
	const presetValue = String(
		this.getNodeParameter('preset', itemIndex, '', { extractValue: true }) ?? '',
	).trim();
	if (presetValue) body.preset_id = assertUuid.call(this, presetValue, 'Preset', itemIndex);

	const images = await collectUrls.call(
		this,
		itemIndex,
		'imageUrls',
		'imageBinaryFields',
		'Product Image',
		16,
	);
	if (images.length > 0) body.image_urls = images;

	const extra = this.getNodeParameter('additionalFields', itemIndex, {}) as IDataObject;
	if (extra.quality !== undefined) {
		if (version === 'alpha' && ['xhigh', 'max'].includes(String(extra.quality))) {
			throw new NodeOperationError(
				this.getNode(),
				`Quality '${String(extra.quality)}' needs version 2.5`,
				{
					itemIndex,
					description: '2.0 Alpha supports low, medium and high.',
				},
			);
		}
		body.quality = extra.quality;
	}
	if (extra.resolution !== undefined) body.resolution = extra.resolution;
	if (extra.aspectRatio !== undefined) body.aspect_ratio = extra.aspectRatio;
	if (extra.moderation !== undefined) body.moderation = extra.moderation;
	if (extra.enhancePrompt === true) {
		if (!body.preset_id || images.length < 1 || images.length > 2) {
			throw new NodeOperationError(
				this.getNode(),
				'Enhance Prompt needs a preset and 1–2 product images',
				{
					itemIndex,
					description: `Preset: ${body.preset_id ? 'set' : 'missing'}; product images: ${images.length}.`,
				},
			);
		}
		body.enhance_prompt = true;
	}
	return { modelId, body };
}

async function restyleBody(this: IExecuteFunctions, itemIndex: number): Promise<IDataObject> {
	let videoUrl: string;
	if (this.getNodeParameter('videoSource', itemIndex) === 'binary') {
		const field =
			String(this.getNodeParameter('videoBinaryField', itemIndex, 'data') ?? '').trim() || 'data';
		videoUrl = (await uploadBinary.call(this, itemIndex, field)).publicUrl;
	} else {
		videoUrl = String(this.getNodeParameter('videoUrl', itemIndex, '') ?? '').trim();
		if (!/^https?:\/\//i.test(videoUrl)) {
			throw new NodeOperationError(
				this.getNode(),
				"'Video URL' must start with http:// or https://",
				{
					itemIndex,
				},
			);
		}
	}
	const presetId = assertUuid.call(
		this,
		this.getNodeParameter('stylePreset', itemIndex, '', { extractValue: true }),
		'Style Preset',
		itemIndex,
	);
	const body: IDataObject = {
		video_url: videoUrl,
		preset_id: presetId,
		resolution: this.getNodeParameter('resolution', itemIndex) as string,
	};
	const images = await collectUrls.call(
		this,
		itemIndex,
		'imageUrls',
		'imageBinaryFields',
		'Reference Image',
		5,
	);
	if (images.length > 0) body.image_urls = images;
	const prompt = optionalText.call(
		this,
		itemIndex,
		this.getNodeParameter('prompt', itemIndex, ''),
		'Prompt',
		10000,
	);
	if (prompt) body.prompt = prompt;
	return body;
}

export async function executeStudio(
	this: IExecuteFunctions,
	operation: string,
	itemIndex: number,
): Promise<INodeExecutionData[]> {
	switch (operation) {
		case 'generateAds':
			return await submitGeneration.call(
				this,
				itemIndex,
				ADS_STUDIO_MODEL_ID,
				await adsBody.call(this, itemIndex),
			);
		case 'generateCinemaVideo':
			return await submitGeneration.call(
				this,
				itemIndex,
				CINEMA_STUDIO_MODEL_ID,
				await cinemaBody.call(this, itemIndex),
			);
		case 'generateMarketingImage': {
			const { modelId, body } = await marketingBody.call(this, itemIndex);
			return await submitGeneration.call(this, itemIndex, modelId, body);
		}
		case 'restyleVideo':
			return await submitGeneration.call(
				this,
				itemIndex,
				RESTYLE_MODEL_ID,
				await restyleBody.call(this, itemIndex),
			);
	}
	throw new NodeOperationError(this.getNode(), `Unsupported operation '${operation}'`, {
		itemIndex,
	});
}
