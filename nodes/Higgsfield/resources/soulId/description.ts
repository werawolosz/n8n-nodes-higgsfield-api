import type { INodeProperties } from 'n8n-workflow';

const show = (operation: string[]) => ({
	show: { resource: ['soulId'], operation },
});

export const soulIdOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['soulId'] } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Train character',
				description: 'Train a character from photos (paid)',
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete character',
				description: 'Delete a trained character',
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get character',
				description: 'Retrieve a character and its training status',
			},
			{
				name: 'Get Many',
				value: 'getMany',
				action: 'Get many characters',
				description: 'Retrieve a list of characters',
			},
		],
		default: 'create',
	},
];

const waitOptions = (defaultPoll: number, defaultMax: number): INodeProperties[] => [
	{
		displayName: 'Max Wait (Minutes)',
		name: 'maxWaitMinutes',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: defaultMax,
		description: 'When the time runs out, the node returns the current status and training goes on',
		displayOptions: { show: { waitForTraining: [true] } },
	},
	{
		displayName: 'Poll Interval (Seconds)',
		name: 'pollIntervalSeconds',
		type: 'number',
		typeOptions: { minValue: 2 },
		default: defaultPoll,
		description: 'First wait between status checks. It grows up to 30 seconds.',
		displayOptions: { show: { waitForTraining: [true] } },
	},
	{
		displayName: 'Wait for Training',
		name: 'waitForTraining',
		type: 'boolean',
		default: false,
		description: 'Whether to wait until training is completed or failed',
	},
];

export const soulIdFields: INodeProperties[] = [
	// Create
	{
		displayName:
			"Training a Soul ID is paid. Use only photos you have the right to use: your own, or with the person's consent.",
		name: 'createNotice',
		type: 'notice',
		default: '',
		displayOptions: show(['create']),
	},
	{
		displayName: 'Name',
		name: 'name',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. Wera',
		description: 'Name of the character, up to 100 characters',
		displayOptions: show(['create']),
	},
	{
		displayName: 'Model Version',
		name: 'modelVersion',
		type: 'options',
		options: [
			{
				name: 'Soul',
				value: 'v1',
				description: 'Use with higgsfield-ai/soul/standard',
			},
			{
				name: 'Soul 2',
				value: 'v2',
				description: 'Use with Generate Soul Image (higgsfield-ai/soul/v2/standard)',
			},
			{
				name: 'Soul Cinema',
				value: 'cinema',
				description: 'Use with higgsfield-ai/soul/cinema',
			},
		],
		default: 'v2',
		description: 'Which Soul model the character is trained for',
		displayOptions: show(['create']),
	},
	{
		displayName: 'Images Source',
		name: 'imagesSource',
		type: 'options',
		options: [
			{ name: 'All Binary Fields of the Item', value: 'allBinary' },
			{ name: 'Binary Fields', value: 'binaryFields' },
			{ name: 'Image URLs', value: 'urls' },
		],
		default: 'urls',
		description: '1 to 100 photos of the person',
		displayOptions: show(['create']),
	},
	{
		displayName: 'Image URLs',
		name: 'imageUrls',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/photo-1.jpg',
		description:
			'Public image URLs, one per line or comma-separated, or an expression that returns a list',
		displayOptions: {
			show: { resource: ['soulId'], operation: ['create'], imagesSource: ['urls'] },
		},
	},
	{
		displayName: 'Binary Fields',
		name: 'binaryFields',
		type: 'string',
		required: true,
		default: 'data',
		placeholder: 'e.g. photo1, photo2, photo3',
		description:
			'Comma-separated names of the binary fields with the photos. They are uploaded to Higgsfield first.',
		displayOptions: {
			show: { resource: ['soulId'], operation: ['create'], imagesSource: ['binaryFields'] },
		},
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show(['create']),
		options: waitOptions(15, 30),
	},

	// Get, Delete
	{
		displayName: 'Soul ID',
		name: 'referenceId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 3c90c3cc-0d44-4b50-8888-8dd25736052a',
		displayOptions: show(['get', 'delete']),
	},
	{
		displayName: 'Options',
		name: 'options',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show(['get']),
		options: waitOptions(15, 30),
	},

	// Get Many
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: show(['getMany']),
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: ['soulId'], operation: ['getMany'], returnAll: [false] } },
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: show(['getMany']),
		options: [
			{
				displayName: 'Model Version',
				name: 'modelVersions',
				type: 'multiOptions',
				options: [
					{ name: 'Soul', value: 'v1' },
					{ name: 'Soul 2', value: 'v2' },
					{ name: 'Soul Cinema', value: 'cinema' },
				],
				default: [],
			},
			{
				displayName: 'Status',
				name: 'statuses',
				type: 'multiOptions',
				options: [
					{ name: 'Completed', value: 'completed' },
					{ name: 'Failed', value: 'failed' },
					{ name: 'In Progress', value: 'in_progress' },
					{ name: 'Not Ready', value: 'not_ready' },
					{ name: 'Queued', value: 'queued' },
				],
				default: [],
			},
		],
	},
];
