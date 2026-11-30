import type { IDisplayOptions, INodeProperties } from 'n8n-workflow';

import { TASK_LABELS } from './models';
import type { Task } from './models';

/** Task options sorted by name, optionally with "All Models" first in value terms. */
export function taskField(displayOptions: IDisplayOptions, withAll: boolean): INodeProperties {
	const options = (Object.keys(TASK_LABELS) as Task[])
		.map((task) => ({ name: TASK_LABELS[task], value: task as string }))
		.concat(withAll ? [{ name: 'All Models', value: 'all' }] : [])
		.sort((a, b) => a.name.localeCompare(b.name));
	const field: INodeProperties = {
		displayName: 'Task',
		name: 'task',
		type: 'options',
		options,
		default: 'all',
		description: withAll
			? 'What you want to make. Narrows the model list below.'
			: 'Which models to compare: every catalog model for this task',
		displayOptions,
	};
	if (!withAll) field.default = 'imageToVideo';
	return field;
}

export function promptField(
	displayOptions: IDisplayOptions,
	required: boolean,
	placeholder: string,
): INodeProperties {
	return {
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		typeOptions: { rows: 4 },
		required,
		default: '',
		placeholder,
		description: required
			? undefined
			: "Sent as 'prompt'. Leave empty for models that do not need one.",
		displayOptions,
	};
}

export function mediaInputsField(displayOptions: IDisplayOptions): INodeProperties {
	return {
		displayName: 'Media Inputs',
		name: 'mediaInputs',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Media Input',
		default: {},
		description:
			"Images, video or audio for the model. Pick what each file is for; the node uses the model's own field name. Binary files are uploaded to Higgsfield first.",
		displayOptions,
		options: [
			{
				displayName: 'Media Input',
				name: 'input',
				values: [
					{
						displayName: 'Attach As',
						name: 'attachAs',
						type: 'options',
						options: [
							{ name: 'Audio', value: 'audio' },
							{
								name: 'Custom Parameter',
								value: 'custom',
								description: "Any input name from the model's API page",
							},
							{ name: 'End Image (Last Frame)', value: 'endImage' },
							{ name: 'Reference Image', value: 'referenceImages' },
							{ name: 'Reference Video', value: 'referenceVideos' },
							{ name: 'Source Video', value: 'sourceVideo' },
							{ name: 'Start Image (First Frame)', value: 'startImage' },
						],
						default: 'startImage',
					},
					{
						displayName: 'Input Binary Field',
						name: 'binaryPropertyName',
						type: 'string',
						default: 'data',
						description:
							'Name of the binary field with the file. JPEG, PNG, WebP, GIF, WAV or MP4.',
						displayOptions: { show: { source: ['binary'] } },
					},
					{
						displayName: 'Parameter Name',
						name: 'parameterName',
						type: 'string',
						default: '',
						placeholder: 'e.g. image_url',
						description: "Input name from the model's API page",
						displayOptions: { show: { attachAs: ['custom'] } },
					},
					{
						displayName: 'Send as List',
						name: 'asList',
						type: 'boolean',
						default: false,
						description:
							'Whether to send this input inside a list. Inputs with the same name and this option on go into one list.',
						displayOptions: { show: { attachAs: ['custom'] } },
					},
					{
						displayName: 'Source',
						name: 'source',
						type: 'options',
						options: [
							{ name: 'Binary File', value: 'binary' },
							{ name: 'URL', value: 'url' },
						],
						default: 'url',
					},
					{
						displayName: 'URL',
						name: 'url',
						type: 'string',
						default: '',
						placeholder: 'e.g. https://example.com/photo.jpg',
						displayOptions: { show: { source: ['url'] } },
					},
				],
			},
		],
	};
}

export function commonSettingsField(displayOptions: IDisplayOptions): INodeProperties {
	return {
		displayName: 'Common Settings',
		name: 'commonSettings',
		type: 'collection',
		placeholder: 'Add Setting',
		default: {},
		description:
			"Settings most models share. Allowed values differ per model — see Model → Get Many or the model's API page.",
		displayOptions,
		options: [
			{
				displayName: 'Aspect Ratio',
				name: 'aspectRatio',
				type: 'string',
				default: '',
				placeholder: 'e.g. 9:16',
			},
			{
				displayName: 'Duration (Seconds)',
				name: 'duration',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 5,
			},
			{
				displayName: 'Generate Audio',
				name: 'generateAudio',
				type: 'boolean',
				default: true,
				description:
					"Whether the video gets sound. Sent as 'generate_audio' or 'sound', depending on the model.",
			},
			{
				displayName: 'Negative Prompt',
				name: 'negativePrompt',
				type: 'string',
				default: '',
				placeholder: 'e.g. blurry, watermark, text',
			},
			{
				displayName: 'Resolution',
				name: 'resolution',
				type: 'string',
				default: '',
				placeholder: 'e.g. 720p',
			},
			{
				displayName: 'Seed',
				name: 'seed',
				type: 'number',
				default: 1,
				description: 'Same seed and inputs give a similar result',
			},
		],
	};
}

export function parametersField(displayOptions: IDisplayOptions): INodeProperties {
	return {
		displayName: 'Parameters (JSON)',
		name: 'parameters',
		type: 'json',
		default: '{}',
		description:
			'Any other model input as a JSON object, e.g. {"multi_shots": true}. Names and values are on the model\'s API page. Common Settings, Prompt and Media Inputs replace the same keys here.',
		displayOptions,
	};
}

export function waitForResultField(displayOptions: IDisplayOptions): INodeProperties {
	return {
		displayName: 'Wait for Result',
		name: 'waitForResult',
		type: 'boolean',
		default: true,
		description:
			'Whether to wait until the generation finishes. Turn off when Higgsfield should call a webhook instead.',
		displayOptions,
	};
}

export function generateOptionsField(displayOptions: IDisplayOptions): INodeProperties {
	return {
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions,
		options: [
			{
				displayName: 'Download Output',
				name: 'downloadOutput',
				type: 'boolean',
				default: false,
				description:
					'Whether to download the finished files as binary data. Output URLs expire when the retention ends (7 days by default).',
				displayOptions: { show: { '/waitForResult': [true] } },
			},
			{
				displayName: 'Idempotency Key',
				name: 'idempotencyKey',
				type: 'string',
				default: '',
				placeholder: 'e.g. post-2026-11-19-01',
				description:
					'Stops duplicate generations: a repeated request with the same key returns the first one. If empty, the node makes a key for each item.',
			},
			{
				displayName: 'Keep Data For (Hours)',
				name: 'keepDataForHours',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 24,
				description:
					"How long Higgsfield keeps the request and its files. At least 1 hour, and only shorter than the account's retention.",
			},
			{
				displayName: 'Max Cost (USD)',
				name: 'maxCostUsd',
				type: 'number',
				typeOptions: { minValue: 0, numberPrecision: 4 },
				default: 1,
				description:
					'Estimate the price first and stop without generating if it is higher than this. Nothing is charged for the estimate.',
			},
			{
				displayName: 'Max Wait (Minutes)',
				name: 'maxWaitMinutes',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 15,
				description:
					'How long to wait for the result. When the time runs out, the node returns the current status and the generation keeps running.',
				displayOptions: { show: { '/waitForResult': [true] } },
			},
			{
				displayName: 'Poll Interval (Seconds)',
				name: 'pollIntervalSeconds',
				type: 'number',
				typeOptions: { minValue: 2 },
				default: 2,
				description: 'First wait between status checks. It grows up to 10 seconds.',
				displayOptions: { show: { '/waitForResult': [true] } },
			},
			{
				displayName: 'Put Output in Field',
				name: 'binaryPropertyName',
				type: 'string',
				default: 'data',
				description: 'Binary field for the first file. More files go to data_1, data_2 and so on.',
				displayOptions: { show: { '/waitForResult': [true], downloadOutput: [true] } },
			},
			{
				displayName: 'Webhook URL',
				name: 'webhookUrl',
				type: 'string',
				default: '',
				placeholder: 'e.g. {{ $execution.resumeUrl }}',
				description:
					'HTTPS address that Higgsfield calls when the generation finishes: the Production URL of a Higgsfield Trigger (to handle results in another workflow) or the resume URL of a Wait node set to "On Webhook Call". A local n8n (localhost) cannot receive it.',
			},
		],
	};
}

/** URL list + binary field list pair for typed Studio inputs. */
export function filesFields(
	displayOptions: IDisplayOptions,
	label: string,
	urlsName: string,
	binaryName: string,
	description: string,
): INodeProperties[] {
	return [
		{
			displayName: `${label} URLs`,
			name: urlsName,
			type: 'string',
			typeOptions: { rows: 2 },
			default: '',
			placeholder: 'e.g. https://example.com/product.png',
			description: `${description} One URL per line or comma-separated, or an expression that returns a list`,
			displayOptions,
		},
		{
			displayName: `${label} Binary Fields`,
			name: binaryName,
			type: 'string',
			default: '',
			placeholder: 'e.g. data, photo2',
			description:
				'Comma-separated names of binary fields. The files are uploaded to Higgsfield first.',
			displayOptions,
		},
	];
}
