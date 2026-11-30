import type { INodeProperties } from 'n8n-workflow';

import {
	commonSettingsField,
	generateOptionsField,
	mediaInputsField,
	parametersField,
	promptField,
	taskField,
	waitForResultField,
} from '../../shared/fields';
import { UUID_REGEX_SOURCE } from '../../shared/utils';

const show = (operation: string[]) => ({
	show: { resource: ['generation'], operation },
});

const uuidValidation = [
	{
		type: 'regex' as const,
		properties: { regex: UUID_REGEX_SOURCE, errorMessage: 'Not a valid UUID' },
	},
];

export const generationOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['generation'] } },
		options: [
			{
				name: 'Cancel',
				value: 'cancel',
				action: 'Cancel queued generation',
				description: 'Cancel a generation that has not started yet',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete generation',
				description: 'Delete a finished generation and its files from Higgsfield',
			},
			{
				name: 'Estimate Cost',
				value: 'estimate',
				action: 'Estimate generation cost',
				description: 'Get the price of a generation without running it',
			},
			{
				name: 'Generate',
				value: 'generate',
				action: 'Generate with any model',
				description: 'Run any of the 80+ Higgsfield image and video models',
			},
			{
				name: 'Generate Soul Image',
				value: 'generateSoulImage',
				action: 'Generate soul image',
				description: 'Generate an image with Soul 2, optionally with a Soul ID and a style',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get generation',
				description: 'Retrieve the status and output of a generation',
			},
		],
		default: 'generate',
	},
];

const anyModel = show(['generate', 'estimate']);

const modelField: INodeProperties = {
	displayName: 'Model',
	name: 'model',
	type: 'resourceLocator',
	required: true,
	default: { mode: 'list', value: '' },
	description:
		"Model to run. The list shows only models for the chosen Task and what media each one takes; or paste any model ID from the model's API page on docs.higgsfield.ai.",
	displayOptions: anyModel,
	typeOptions: { loadOptionsDependsOn: ['task'] },
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			typeOptions: { searchListMethod: 'searchModels', searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. bytedance/seedance-2.5/image-to-video',
			validation: [
				{
					type: 'regex',
					properties: { regex: '^[^\\s?#]+$', errorMessage: 'Not a valid model ID' },
				},
			],
		},
	],
};

const anyModelFields: INodeProperties[] = [
	taskField(anyModel, true),
	modelField,
	promptField(anyModel, false, 'e.g. A slow dolly shot through a neon-lit street at night'),
	mediaInputsField(anyModel),
	commonSettingsField(anyModel),
	parametersField(anyModel),
];

const soulImageFields: INodeProperties[] = [
	{
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		placeholder: 'e.g. Editorial portrait in soft daylight, film grain',
		displayOptions: show(['generateSoulImage']),
	},
	{
		displayName: 'Aspect Ratio',
		name: 'aspectRatio',
		type: 'options',
		options: [
			{ name: '1:1', value: '1:1' },
			{ name: '16:9', value: '16:9' },
			{ name: '2:3', value: '2:3' },
			{ name: '3:2', value: '3:2' },
			{ name: '3:4', value: '3:4' },
			{ name: '4:3', value: '4:3' },
			{ name: '9:16', value: '9:16' },
		],
		default: '1:1',
		displayOptions: show(['generateSoulImage']),
	},
	{
		displayName: 'Resolution',
		name: 'resolution',
		type: 'options',
		options: [
			{ name: '1080p', value: '1080p' },
			{ name: '720p', value: '720p' },
		],
		default: '720p',
		displayOptions: show(['generateSoulImage']),
	},
	{
		displayName: 'Batch Size',
		name: 'batchSize',
		type: 'options',
		options: [
			{ name: '1 Image', value: 1 },
			{ name: '4 Images', value: 4 },
		],
		default: 1,
		description: 'How many images to generate. Each image is billed.',
		displayOptions: show(['generateSoulImage']),
	},
	{
		displayName: 'Soul ID',
		name: 'soulId',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description:
			'Trained character to keep consistent. The list shows Soul IDs that finished training for Soul 2.',
		displayOptions: show(['generateSoulImage']),
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchSoulIds', searchable: true },
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g. 3c90c3cc-0d44-4b50-8888-8dd25736052a',
				validation: uuidValidation,
			},
		],
	},
	{
		displayName: 'Style',
		name: 'style',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Soul 2 style preset',
		displayOptions: show(['generateSoulImage']),
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchSoulStyles', searchable: true },
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g. 3c90c3cc-0d44-4b50-8888-8dd25736052a',
				validation: uuidValidation,
			},
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show(['generateSoulImage']),
		options: [
			{
				displayName: 'Enhance Prompt',
				name: 'enhancePrompt',
				type: 'boolean',
				default: false,
				description:
					'Whether Higgsfield should rewrite the prompt. Short prompts in the general style may be enhanced even when this is off.',
			},
			{
				displayName: 'Seed',
				name: 'seed',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 1000000 },
				default: 1,
				description: 'Same seed and inputs give a similar image. 1 to 1,000,000.',
			},
			{
				displayName: 'Soul ID Strength',
				name: 'soulIdStrength',
				type: 'number',
				typeOptions: { minValue: 0.05, maxValue: 1, numberPrecision: 2 },
				default: 1,
				description: 'How strongly the Soul ID shapes the image. Used only with a Soul ID.',
			},
		],
	},
];

const requestIdField: INodeProperties = {
	displayName: 'Request ID',
	name: 'requestId',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'e.g. 3c90c3cc-0d44-4b50-8888-8dd25736052a',
	description: "The generation's request_id",
	displayOptions: show(['get', 'cancel', 'delete']),
};

const getFields: INodeProperties[] = [
	{
		displayName: 'Wait for Result',
		name: 'waitForResult',
		type: 'boolean',
		default: false,
		description: 'Whether to wait until the generation finishes',
		displayOptions: show(['get']),
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show(['get']),
		options: [
			{
				displayName: 'Download Output',
				name: 'downloadOutput',
				type: 'boolean',
				default: false,
				description: 'Whether to download the files of a finished generation as binary data',
			},
			{
				displayName: 'Max Wait (Minutes)',
				name: 'maxWaitMinutes',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 15,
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
				displayOptions: { show: { downloadOutput: [true] } },
			},
		],
	},
];

const generating = show(['generate', 'generateSoulImage']);

export const generationFields: INodeProperties[] = [
	...anyModelFields,
	...soulImageFields,
	waitForResultField(generating),
	generateOptionsField(generating),
	requestIdField,
	...getFields,
];
