import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

import { filesFields, generateOptionsField, waitForResultField } from '../../shared/fields';
import { UUID_REGEX_SOURCE } from '../../shared/utils';

const show = (operation: string[]) => ({
	show: { resource: ['studio'], operation },
});

const ALL_STUDIO = ['generateAds', 'generateCinemaVideo', 'generateMarketingImage', 'restyleVideo'];

const uuidValidation = [
	{
		type: 'regex' as const,
		properties: { regex: UUID_REGEX_SOURCE, errorMessage: 'Not a valid UUID' },
	},
];

function titleCase(value: string): string {
	return value
		.split('-')
		.map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
		.join(' ');
}

/** Options from API values, labelled in Title Case and sorted by label. */
function enumOptions(
	values: string[],
	labels: Record<string, string> = {},
): INodePropertyOptions[] {
	return values
		.map((value) => ({ name: labels[value] ?? titleCase(value), value }))
		.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}

function ratioOptions(values: string[]): INodePropertyOptions[] {
	return values
		.map((value) => ({ name: value === 'auto' ? 'Auto' : value, value }))
		.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
}

// Cinema Studio 4.0 director controls (docs: models/cinema-studio-4/generate, 2026-11-19)
const CAMERA_MOVEMENTS = [
	'snorricam',
	'robot-arm',
	'tilt-up',
	'rack-focus',
	'tilt-down',
	'pov',
	'pan-left',
	'crane-up',
	'pan-right',
	'crane-down',
	'side-tracking',
	'pedestal-up',
	'pedestal-down',
	'handheld',
	'tracking',
	'drone-orbit',
	'dolly-zoom',
	'aerial-pullback',
	'static-shot',
	'bullet-time',
	'whip-pan',
	'slow-zoom-in',
	'arc-left',
	'slow-zoom-out',
	'arc-right',
	'truck-right',
	'dolly-in',
	'truck-left',
	'dolly-out',
	'slider-right',
	'crush-zoom',
	'slider-left',
	'helicopter-shot',
];
const COLOR_PALETTES = [
	'static-noon',
	'twilight-fable',
	'back-row-kissing-seats',
	'on-the-other-side-of-the-porthole',
	'the-emerald-ambush',
	'highway-standoff',
	'the-faded-fresco',
	'oil-ochre',
	'the-mountain-convent',
	'ghost-in-the-code',
	'pink-velvet',
	'two-days-to-the-horizon',
	'industrial-fog',
	'stairs-go-up',
	'field-post',
	'home-is-the-next-gas-station',
	'glossy-flesh',
	'the-crimson-ballet',
	'neon-rain-at-midnight',
	'the-morning-after-rain',
	'the-iron-borough',
	'the-ground',
	'the-investigation',
	'turquoise-mirage',
	'a-dream-in-color',
	'breakfast-on-schedule',
	'favela-gold',
	'a-hotel-for-one',
	'after-dark',
	'crimson-vigi',
	'the-neighbors-saw-everything',
	'the-grey-channel',
	'mirage-at-noon',
	'bubblegum-boulevard',
	'yellow-room',
	'the-earth-keeps-things-reluctantly',
	'tropic-fever-dream',
	'bioluminescent-night',
	'dont-turn-it-off-im-watching',
	'the-silk-curtain-falls',
	'the-butterfly',
	'playtime',
	'wallpaper-romance',
	'overtime',
	'the-way-home-is-longer',
	'everyone-speaks-in-whispers',
	'runaway-summer',
	'amber-wasteland',
	'the-circus',
	'gasoline-sunset',
];

export const studioOperations: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource: ['studio'] } },
		options: [
			{
				name: 'Generate Ads',
				value: 'generateAds',
				action: 'Generate ads',
				description: 'Ads Studio: 1 to 8 ad concepts from a brief and product images',
			},
			{
				name: 'Generate Cinema Video',
				value: 'generateCinemaVideo',
				action: 'Generate cinema video',
				description:
					'Cinema Studio 4.0: a film-style video with genre, era, light, lens and camera move',
			},
			{
				name: 'Generate Marketing Image',
				value: 'generateMarketingImage',
				action: 'Generate marketing image',
				description: 'Marketing Studio Image: product and brand visuals with presets',
			},
			{
				name: 'Restyle Video',
				value: 'restyleVideo',
				action: 'Restyle video',
				description: 'Genjutsu Restyle: turns a video into a style preset (anime, clay, and more)',
			},
		],
		default: 'generateAds',
	},
];

const ads = show(['generateAds']);
const cinema = show(['generateCinemaVideo']);
const marketing = show(['generateMarketingImage']);
const restyle = show(['restyleVideo']);

const adsFields: INodeProperties[] = [
	{
		displayName: 'Brief',
		name: 'prompt',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		placeholder: 'e.g. Summer launch of our cold brew: bold, playful, for Instagram',
		description: 'What to advertise and how, up to 8,000 characters',
		displayOptions: ads,
	},
	...filesFields(
		ads,
		'Product Image',
		'imageUrls',
		'imageBinaryFields',
		'Up to 10 product or brand images.',
	),
	{
		displayName: 'Aspect Ratio',
		name: 'aspectRatio',
		type: 'options',
		options: ratioOptions([
			'1:1',
			'4:5',
			'5:4',
			'16:9',
			'9:16',
			'4:3',
			'3:4',
			'21:9',
			'3:2',
			'2:3',
			'2:1',
			'1:2',
			'3:1',
			'1:3',
		]),
		default: '1:1',
		displayOptions: ads,
	},
	{
		displayName: 'Number of Ads',
		name: 'batchSize',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 8 },
		default: 1,
		description: 'How many ad concepts to make (1–8). Each image is billed.',
		displayOptions: ads,
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: ads,
		options: [
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: '',
				placeholder: 'e.g. Polish',
				description: 'Language of any text in the ads',
			},
			{
				displayName: 'Niche',
				name: 'niche',
				type: 'string',
				default: '',
				placeholder: 'e.g. specialty coffee',
			},
			{
				displayName: 'Target Audience',
				name: 'targetAudience',
				type: 'string',
				default: '',
				placeholder: 'e.g. students in big cities, 18–25',
			},
		],
	},
];

const cinemaFields: INodeProperties[] = [
	{
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		placeholder: 'e.g. A detective walks into a rain-soaked alley, <<<image_1>>> as the detective',
		description:
			'Scene description. Refer to references with &lt;&lt;&lt;image_1&gt;&gt;&gt;, &lt;&lt;&lt;video_1&gt;&gt;&gt;, &lt;&lt;&lt;audio_1&gt;&gt;&gt; (numbered from 1 in the order given).',
		displayOptions: cinema,
	},
	{
		displayName: 'Duration (Seconds)',
		name: 'duration',
		type: 'number',
		typeOptions: { minValue: 4, maxValue: 30 },
		default: 5,
		displayOptions: cinema,
	},
	{
		displayName: 'Resolution',
		name: 'resolution',
		type: 'options',
		options: [
			{ name: '480p', value: '480p' },
			{ name: '720p', value: '720p' },
		],
		default: '720p',
		displayOptions: cinema,
	},
	{
		displayName: 'Aspect Ratio',
		name: 'aspectRatio',
		type: 'options',
		options: ratioOptions(['16:9', '4:3', '1:1', '3:4', '9:16', '21:9']),
		default: '16:9',
		displayOptions: cinema,
	},
	{
		displayName: 'Generate Audio',
		name: 'generateAudio',
		type: 'boolean',
		default: true,
		description: 'Whether the video gets sound',
		displayOptions: cinema,
	},
	...filesFields(
		cinema,
		'Reference Image',
		'imageUrls',
		'imageBinaryFields',
		'Up to 30 images (characters, places, props).',
	),
	...filesFields(cinema, 'Reference Video', 'videoUrls', 'videoBinaryFields', 'Up to 10 videos.'),
	...filesFields(
		cinema,
		'Reference Audio',
		'audioUrls',
		'audioBinaryFields',
		'Up to 10 audio files.',
	),
	{
		displayName: 'Director Controls',
		name: 'directorControls',
		type: 'collection',
		placeholder: 'Add Control',
		default: {},
		description: 'Leave a control out to let the director choose it',
		displayOptions: cinema,
		options: [
			{
				displayName: 'Camera Aperture',
				name: 'cameraAperture',
				type: 'options',
				options: enumOptions(['f14-wide-open', 'f4-moderate', 'f11-deep-focus'], {
					'f14-wide-open': 'F/1.4 Wide Open',
					'f4-moderate': 'F/4 Moderate',
					'f11-deep-focus': 'F/11 Deep Focus',
				}),
				default: 'f4-moderate',
			},
			{
				displayName: 'Camera Lens',
				name: 'cameraLens',
				type: 'options',
				options: enumOptions([
					'clean-sharp',
					'anamorphic',
					'vintage-anamorphic',
					'warm-vintage',
					'halation-vintage',
				]),
				default: 'clean-sharp',
			},
			{
				displayName: 'Camera Model',
				name: 'cameraModel',
				type: 'options',
				options: enumOptions(['modern', '35mm-film', '8mm-film', 'dv-camcorder'], {
					'35mm-film': '35mm Film',
					'8mm-film': '8mm Film',
					'dv-camcorder': 'DV Camcorder',
				}),
				default: 'modern',
			},
			{
				displayName: 'Camera Movement',
				name: 'cameraMovement',
				type: 'options',
				options: enumOptions(CAMERA_MOVEMENTS, { pov: 'POV' }),
				default: 'static-shot',
			},
			{
				displayName: 'Color Palette',
				name: 'colorPalette',
				type: 'options',
				options: enumOptions(COLOR_PALETTES),
				default: 'neon-rain-at-midnight',
			},
			{
				displayName: 'Era',
				name: 'era',
				type: 'options',
				options: enumOptions(['1960s', '1980s', '1990s', '2000s', '2020s']),
				default: '2020s',
			},
			{
				displayName: 'Genre',
				name: 'genre',
				type: 'options',
				options: enumOptions(['epic', 'drama', 'noir', 'comedy', 'horror', 'action']),
				default: 'drama',
			},
			{
				displayName: 'Light',
				name: 'light',
				type: 'options',
				options: enumOptions([
					'silhouette',
					'practicals',
					'window',
					'overhead-fall',
					'contre-jour',
					'soft-cross',
				]),
				default: 'window',
			},
			{
				displayName: 'Pacing',
				name: 'pacing',
				type: 'options',
				options: enumOptions(['chaotic', 'dynamic', 'calm', 'single-shot']),
				default: 'calm',
			},
		],
	},
];

const marketingFields: INodeProperties[] = [
	{
		displayName: 'Version',
		name: 'version',
		type: 'options',
		options: [
			{ name: '2.0 Alpha', value: 'alpha' },
			{ name: '2.5 Flare', value: 'flare' },
			{ name: '2.5 Sunburst', value: 'sunburst' },
		],
		default: 'flare',
		displayOptions: marketing,
	},
	{
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		typeOptions: { rows: 4 },
		required: true,
		default: '',
		placeholder: 'e.g. Our sneaker on a wet street at night, neon reflections, hero shot',
		description: 'Up to 5,000 characters',
		displayOptions: marketing,
	},
	{
		displayName: 'Preset',
		name: 'preset',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Marketing Studio preset. Required when Enhance Prompt is on.',
		displayOptions: marketing,
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchMarketingPresets', searchable: true },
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
	...filesFields(
		marketing,
		'Product Image',
		'imageUrls',
		'imageBinaryFields',
		'Up to 16 product or brand images.',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: marketing,
		options: [
			{
				displayName: 'Aspect Ratio',
				name: 'aspectRatio',
				type: 'options',
				options: ratioOptions(['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16', '21:9']),
				default: 'auto',
			},
			{
				displayName: 'Enhance Prompt',
				name: 'enhancePrompt',
				type: 'boolean',
				default: false,
				description:
					'Whether Higgsfield should enhance the prompt. Needs a preset and 1–2 product images.',
			},
			{
				displayName: 'Moderation',
				name: 'moderation',
				type: 'options',
				options: [
					{ name: 'Auto', value: 'auto' },
					{ name: 'Low', value: 'low' },
				],
				default: 'auto',
			},
			{
				displayName: 'Quality',
				name: 'quality',
				type: 'options',
				options: [
					{ name: 'High', value: 'high' },
					{ name: 'Low', value: 'low' },
					{ name: 'Max (2.5 Only)', value: 'max' },
					{ name: 'Medium', value: 'medium' },
					{ name: 'XHigh (2.5 Only)', value: 'xhigh' },
				],
				default: 'high',
			},
			{
				displayName: 'Resolution',
				name: 'resolution',
				type: 'options',
				options: [
					{ name: '1K', value: '1k' },
					{ name: '2K', value: '2k' },
					{ name: '4K', value: '4k' },
				],
				default: '2k',
			},
		],
	},
];

const restyleFields: INodeProperties[] = [
	{
		displayName:
			'Restyle is billed per second of the source video: about $0.32 (480p), $0.68 (720p) or $1.63 (1080p). Set Max Cost in Options to be safe.',
		name: 'restyleNotice',
		type: 'notice',
		default: '',
		displayOptions: restyle,
	},
	{
		displayName: 'Video Source',
		name: 'videoSource',
		type: 'options',
		options: [
			{ name: 'Binary File', value: 'binary' },
			{ name: 'URL', value: 'url' },
		],
		default: 'url',
		description: 'The video to restyle: at least 4 seconds; only the first 30 seconds are used',
		displayOptions: restyle,
	},
	{
		displayName: 'Video URL',
		name: 'videoUrl',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. https://example.com/clip.mp4',
		displayOptions: {
			show: { resource: ['studio'], operation: ['restyleVideo'], videoSource: ['url'] },
		},
	},
	{
		displayName: 'Input Binary Field',
		name: 'videoBinaryField',
		type: 'string',
		required: true,
		default: 'data',
		description: 'Binary field with the MP4 video',
		displayOptions: {
			show: { resource: ['studio'], operation: ['restyleVideo'], videoSource: ['binary'] },
		},
	},
	{
		displayName: 'Style Preset',
		name: 'stylePreset',
		type: 'resourceLocator',
		required: true,
		default: { mode: 'list', value: '' },
		displayOptions: restyle,
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'searchRestylePresets', searchable: true },
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g. c2143317-f28d-4c3c-a0b8-39bd547e08a7',
				validation: uuidValidation,
			},
		],
	},
	{
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		placeholder: 'e.g. Keep the faces recognizable',
		description: 'Optional extra direction, up to 10,000 characters',
		displayOptions: restyle,
	},
	...filesFields(
		restyle,
		'Reference Image',
		'imageUrls',
		'imageBinaryFields',
		'Up to 5 images. Leave empty to keep the subjects of the video.',
	),
	{
		displayName: 'Resolution',
		name: 'resolution',
		type: 'options',
		options: [
			{ name: '1080p', value: '1080p' },
			{ name: '480p', value: '480p' },
			{ name: '720p', value: '720p' },
		],
		default: '720p',
		displayOptions: restyle,
	},
];

const allStudio = show(ALL_STUDIO);

export const studioFields: INodeProperties[] = [
	...adsFields,
	...cinemaFields,
	...marketingFields,
	...restyleFields,
	waitForResultField(allStudio),
	generateOptionsField(allStudio),
];
