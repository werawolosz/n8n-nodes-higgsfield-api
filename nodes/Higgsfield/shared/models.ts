/**
 * Higgsfield model catalog: all 83 generation workflows of the API.
 * Source: docs.higgsfield.ai model pages and llms-full.txt, checked on 2026-11-19.
 * A model's own docs page is the source of truth for its inputs; keep this file in step.
 */

export type Task =
	| 'textToImage'
	| 'imageEdit'
	| 'marketingImage'
	| 'textToVideo'
	| 'imageToVideo'
	| 'referenceToVideo'
	| 'videoEdit'
	| 'videoExtend'
	| 'motionControl';

export const TASK_LABELS: Record<Task, string> = {
	textToImage: 'Text to Image',
	imageEdit: 'Image Edit',
	marketingImage: 'Marketing & Ads Image',
	textToVideo: 'Text to Video',
	imageToVideo: 'Image to Video',
	referenceToVideo: 'Reference to Video',
	videoEdit: 'Video Edit',
	videoExtend: 'Video Extend',
	motionControl: 'Motion Control',
};

/** What a media input is for. Each model names the matching API field differently. */
export type MediaRole =
	| 'startImage'
	| 'endImage'
	| 'referenceImages'
	| 'sourceVideo'
	| 'referenceVideos'
	| 'audio';

export const MEDIA_ROLE_LABELS: Record<MediaRole, string> = {
	startImage: 'start image (first frame)',
	endImage: 'end image (last frame)',
	referenceImages: 'reference images',
	sourceVideo: 'source video',
	referenceVideos: 'reference videos',
	audio: 'audio',
};

/** Labels with an article, for sentences ("does not take a start image"). */
export const MEDIA_ROLE_NOUNS: Record<MediaRole, string> = {
	startImage: 'a start image (first frame)',
	endImage: 'an end image (last frame)',
	referenceImages: 'reference images',
	sourceVideo: 'a source video',
	referenceVideos: 'reference videos',
	audio: 'audio',
};

const MEDIA_ROLE_SHORT: Record<MediaRole, string> = {
	startImage: 'start image',
	endImage: 'end image',
	referenceImages: 'reference images',
	sourceVideo: 'source video',
	referenceVideos: 'reference videos',
	audio: 'audio',
};

/** One line for the model list: which media inputs the model takes. */
export function mediaSummary(model: HiggsfieldModel): string {
	const roles = Object.keys(model.media) as MediaRole[];
	if (roles.length === 0) return 'Prompt only';
	return `Takes: ${roles.map((role) => MEDIA_ROLE_SHORT[role]).join(', ')}`;
}

/** Field names used when a model is not in the catalog (pasted By ID). */
export const DEFAULT_MEDIA_FIELDS: Record<MediaRole, string> = {
	startImage: 'image_url',
	endImage: 'end_image_url',
	referenceImages: 'image_urls',
	sourceVideo: 'video_url',
	referenceVideos: 'video_urls',
	audio: 'audio_url',
};

export interface HiggsfieldModel {
	name: string;
	value: string;
	family: string;
	tasks: Task[];
	/** API field for each media role the model accepts. Fields ending in `_urls` take a list. */
	media: Partial<Record<MediaRole, string>>;
	/** How the model switches audio on or off, if it can. */
	audio?: 'generate_audio' | 'sound';
	notes: string;
	/** Slug of the family page on docs.higgsfield.ai/docs/models/ */
	docs: string;
}

export const SOUL_2_MODEL_ID = 'higgsfield-ai/soul/v2/standard';
export const CINEMA_STUDIO_MODEL_ID = 'higgsfield/cinema-studio/4.0';
export const ADS_STUDIO_MODEL_ID = 'higgsfield/ads-studio/v1.0';
export const RESTYLE_MODEL_ID = 'higgsfield/genjutsu/restyle/v1.0';
export const MARKETING_IMAGE_MODEL_IDS: Record<string, string> = {
	alpha: 'marketing-studio/image',
	flare: 'marketing-studio/image/flare',
	sunburst: 'marketing-studio/image/sunburst',
};

export const SOUL_MODEL_BY_VERSION: Record<string, string> = {
	v1: 'higgsfield-ai/soul/standard',
	v2: SOUL_2_MODEL_ID,
	cinema: 'higgsfield-ai/soul/cinema',
};

const i2v = { startImage: 'image_url' };
const i2vEnd = { startImage: 'image_url', endImage: 'end_image_url' };
const seedanceRefs = {
	referenceImages: 'image_urls',
	referenceVideos: 'video_urls',
	audio: 'audio_urls',
};
const seedance25Edit = {
	sourceVideo: 'video_url',
	referenceImages: 'image_urls',
	referenceVideos: 'video_urls',
	audio: 'audio_urls',
};
const motion = { startImage: 'image_url', sourceVideo: 'video_url' };
const firstLast = { startImage: 'first_frame_url', endImage: 'last_frame_url' };

export const MODELS: HiggsfieldModel[] = [
	// ── Image ──────────────────────────────────────────────────────────────
	{
		name: 'Soul 2 · Text to Image',
		value: SOUL_2_MODEL_ID,
		family: 'Soul 2',
		tasks: ['textToImage'],
		media: {},
		notes: '720p/1080p, 1 or 4 images, Soul ID and style presets (use Generate Soul Image)',
		docs: 'soul-2',
	},
	{
		name: 'Soul Cinema · Text to Image',
		value: 'higgsfield-ai/soul/cinema',
		family: 'Soul Cinema',
		tasks: ['textToImage'],
		media: {},
		notes: '720p/1080p, 1 or 4 images, cinematic look, Soul ID (cinema)',
		docs: 'soul-cinema',
	},
	{
		name: 'Soul · Text to Image',
		value: 'higgsfield-ai/soul/standard',
		family: 'Soul',
		tasks: ['textToImage'],
		media: { referenceImages: 'image_reference_url' },
		notes: '720p/1080p, 1 or 4 images, style presets, Soul ID (v1), one reference image',
		docs: 'soul-standard',
	},
	{
		name: 'Grok Image 2.0 · Generate and Edit',
		value: 'xai/grok-imagine-image-2.0',
		family: 'Grok Image 2.0',
		tasks: ['textToImage', 'imageEdit'],
		media: { referenceImages: 'image_urls' },
		notes: '1k/2k, quality low/medium; up to 10 images to edit',
		docs: 'grok-image-2',
	},
	{
		name: 'Ideogram 4.0',
		value: 'ideogram/v4.0',
		family: 'Ideogram 4.0',
		tasks: ['textToImage', 'imageEdit'],
		media: { startImage: 'image_url' },
		notes: 'strong text in images; 23 aspect ratios; rendering_speed TURBO/DEFAULT/QUALITY',
		docs: 'ideogram-4',
	},
	{
		name: 'Qwen Image 3 · Text to Image',
		value: 'alibaba/qwen-image-3/text-to-image',
		family: 'Qwen Image 3',
		tasks: ['textToImage'],
		media: {},
		notes: '1k/2k, prompt extension and thinking',
		docs: 'qwen-image-3',
	},
	{
		name: 'Qwen Image 3 · Edit',
		value: 'alibaba/qwen-image-3/edit',
		family: 'Qwen Image 3',
		tasks: ['imageEdit'],
		media: { referenceImages: 'image_urls' },
		notes: '1 to 3 images to edit, 1k/2k',
		docs: 'qwen-image-3',
	},
	{
		name: 'Recraft V4.1 · Text to Image',
		value: 'recraft/v4.1/text-to-image',
		family: 'Recraft V4.1',
		tasks: ['textToImage'],
		media: {},
		notes: '1k, jpg/png/webp, brand colors and background color',
		docs: 'recraft-v4-1',
	},
	{
		name: 'Recraft V4.1 Pro · Text to Image',
		value: 'recraft/v4.1/pro/text-to-image',
		family: 'Recraft V4.1 Pro',
		tasks: ['textToImage'],
		media: {},
		notes: '2k, jpg/png/webp, brand colors and background color',
		docs: 'recraft-v4-1-pro',
	},
	{
		name: 'Recraft V4.1 Utility · Text to Image',
		value: 'recraft/v4.1/utility/text-to-image',
		family: 'Recraft V4.1 Utility',
		tasks: ['textToImage'],
		media: {},
		notes: '1k, jpg/png/webp, brand colors and background color',
		docs: 'recraft-v4-1-utility',
	},
	{
		name: 'Recraft V4.1 Utility Pro · Text to Image',
		value: 'recraft/v4.1/utility/pro/text-to-image',
		family: 'Recraft V4.1 Utility Pro',
		tasks: ['textToImage'],
		media: {},
		notes: '2k, jpg/png/webp, brand colors and background color',
		docs: 'recraft-v4-1-utility-pro',
	},
	{
		name: 'Z-Image Turbo',
		value: 'z-image/turbo',
		family: 'Z-Image Turbo',
		tasks: ['textToImage'],
		media: {},
		notes: 'fast; prompt up to 800 characters; 1k/2k PNG',
		docs: 'z-image-turbo',
	},
	{
		name: 'Marketing Studio Image 2.5 Flare',
		value: MARKETING_IMAGE_MODEL_IDS.flare,
		family: 'Marketing Studio Image',
		tasks: ['marketingImage'],
		media: { referenceImages: 'image_urls' },
		notes:
			'product and brand images; presets; quality up to max; 1k/2k/4k (use Studio → Generate Marketing Image)',
		docs: 'marketing-studio-image',
	},
	{
		name: 'Marketing Studio Image 2.5 Sunburst',
		value: MARKETING_IMAGE_MODEL_IDS.sunburst,
		family: 'Marketing Studio Image',
		tasks: ['marketingImage'],
		media: { referenceImages: 'image_urls' },
		notes:
			'product and brand images; presets; quality up to max; 1k/2k/4k (use Studio → Generate Marketing Image)',
		docs: 'marketing-studio-image',
	},
	{
		name: 'Marketing Studio Image 2.0 Alpha',
		value: MARKETING_IMAGE_MODEL_IDS.alpha,
		family: 'Marketing Studio Image',
		tasks: ['marketingImage'],
		media: { referenceImages: 'image_urls' },
		notes:
			'product and brand images; presets; quality up to high; 1k/2k/4k (use Studio → Generate Marketing Image)',
		docs: 'marketing-studio-image',
	},
	{
		name: 'Ads Studio',
		value: ADS_STUDIO_MODEL_ID,
		family: 'Ads Studio',
		tasks: ['marketingImage'],
		media: { referenceImages: 'image_urls' },
		notes:
			'1 to 8 ad concepts per request; niche, language, target audience (use Studio → Generate Ads)',
		docs: 'ads-studio',
	},

	// ── Video: Higgsfield ──────────────────────────────────────────────────
	{
		name: 'Cinema Studio 4.0',
		value: CINEMA_STUDIO_MODEL_ID,
		family: 'Cinema Studio 4.0',
		tasks: ['textToVideo', 'referenceToVideo'],
		media: { referenceImages: 'image_urls', referenceVideos: 'video_urls', audio: 'audio_urls' },
		audio: 'generate_audio',
		notes:
			'4–30 s, 480p/720p, director controls: genre, era, light, lens, camera move, palette (use Studio → Generate Cinema Video)',
		docs: 'cinema-studio-4',
	},
	{
		name: 'Genjutsu · Motion Transfer',
		value: 'higgsfield/genjutsu/motion-transfer/v1.0',
		family: 'Genjutsu',
		tasks: ['motionControl'],
		media: { sourceVideo: 'video_url', referenceImages: 'image_urls' },
		notes: 'moves 1–8 characters like the source video (4–30 s); 480p/720p/1080p',
		docs: 'genjutsu',
	},
	{
		name: 'Genjutsu · Object Swap',
		value: 'higgsfield/genjutsu/object-swap/v1.0',
		family: 'Genjutsu',
		tasks: ['videoEdit'],
		media: { sourceVideo: 'video_url', referenceImages: 'image_urls' },
		notes: 'replaces an object in the source video with 1–8 reference images; 480p/720p/1080p',
		docs: 'genjutsu',
	},
	{
		name: 'Genjutsu · Restyle',
		value: RESTYLE_MODEL_ID,
		family: 'Genjutsu',
		tasks: ['videoEdit'],
		media: { sourceVideo: 'video_url', referenceImages: 'image_urls' },
		notes:
			'restyles a video with a preset (needs preset_id); about $0.32–1.63 per source second (use Studio → Restyle Video)',
		docs: 'genjutsu',
	},

	// ── Video: Seedance ────────────────────────────────────────────────────
	{
		name: 'Seedance 2.5 · Text to Video',
		value: 'bytedance/seedance-2.5/text-to-video',
		family: 'Seedance 2.5',
		tasks: ['textToVideo'],
		media: {},
		audio: 'generate_audio',
		notes: '4–30 s, 480p–1080p, mp4/mov, audio',
		docs: 'seedance-2-5',
	},
	{
		name: 'Seedance 2.5 · Image to Video',
		value: 'bytedance/seedance-2.5/image-to-video',
		family: 'Seedance 2.5',
		tasks: ['imageToVideo'],
		media: i2vEnd,
		audio: 'generate_audio',
		notes: '4–30 s, 480p–1080p, first and last frame, audio',
		docs: 'seedance-2-5',
	},
	{
		name: 'Seedance 2.5 · Reference to Video',
		value: 'bytedance/seedance-2.5/reference-to-video',
		family: 'Seedance 2.5',
		tasks: ['referenceToVideo'],
		media: seedanceRefs,
		audio: 'generate_audio',
		notes: '4–30 s; up to 30 images, 10 videos, 10 audio files as references',
		docs: 'seedance-2-5',
	},
	{
		name: 'Seedance 2.5 · Video Edit',
		value: 'bytedance/seedance-2.5/video-edit',
		family: 'Seedance 2.5',
		tasks: ['videoEdit'],
		media: seedance25Edit,
		audio: 'generate_audio',
		notes: 'edits a video with a prompt and references; no duration',
		docs: 'seedance-2-5',
	},
	{
		name: 'Seedance 2.5 · Video Extend',
		value: 'bytedance/seedance-2.5/video-extend',
		family: 'Seedance 2.5',
		tasks: ['videoExtend'],
		media: seedance25Edit,
		audio: 'generate_audio',
		notes: 'continues a video by 4–30 s',
		docs: 'seedance-2-5',
	},
	{
		name: 'Seedance 2.0 · Text to Video',
		value: 'bytedance/seedance-2.0/text-to-video',
		family: 'Seedance 2.0',
		tasks: ['textToVideo'],
		media: {},
		audio: 'generate_audio',
		notes: '4–15 s, 480p–4k, audio',
		docs: 'seedance-2',
	},
	{
		name: 'Seedance 2.0 · Image to Video',
		value: 'bytedance/seedance-2.0/image-to-video',
		family: 'Seedance 2.0',
		tasks: ['imageToVideo'],
		media: i2vEnd,
		audio: 'generate_audio',
		notes: '4–15 s, 480p–4k, first and last frame, audio',
		docs: 'seedance-2',
	},
	{
		name: 'Seedance 2.0 · Reference to Video',
		value: 'bytedance/seedance-2.0/reference-to-video',
		family: 'Seedance 2.0',
		tasks: ['referenceToVideo'],
		media: seedanceRefs,
		audio: 'generate_audio',
		notes: '4–15 s; 1–9 images, 1–3 videos, 1–3 audio files as references',
		docs: 'seedance-2',
	},

	// ── Video: Kling ───────────────────────────────────────────────────────
	{
		name: 'Kling 3.0 Turbo · Text to Video',
		value: 'kling-video/v3.0-turbo/text-to-video',
		family: 'Kling 3.0',
		tasks: ['textToVideo'],
		media: {},
		notes: '3–15 s, 720p/1080p, no sound',
		docs: 'kling-3',
	},
	{
		name: 'Kling 3.0 Turbo · Image to Video',
		value: 'kling-video/v3.0-turbo/image-to-video',
		family: 'Kling 3.0',
		tasks: ['imageToVideo'],
		media: i2v,
		notes: '3–15 s, 720p/1080p, no sound',
		docs: 'kling-3',
	},
	{
		name: 'Kling 3.0 Standard · Text to Video',
		value: 'kling-video/v3.0/std/text-to-video',
		family: 'Kling 3.0',
		tasks: ['textToVideo'],
		media: {},
		audio: 'sound',
		notes: '3–15 s, sound, multi-shot prompts',
		docs: 'kling-3',
	},
	{
		name: 'Kling 3.0 Standard · Image to Video',
		value: 'kling-video/v3.0/std/image-to-video',
		family: 'Kling 3.0',
		tasks: ['imageToVideo'],
		media: { startImage: 'image_url', endImage: 'last_image_url' },
		audio: 'sound',
		notes: '3–15 s, sound, first and last frame, multi-shot prompts',
		docs: 'kling-3',
	},
	{
		name: 'Kling 3.0 Pro · Text to Video',
		value: 'kling-video/v3.0/pro/text-to-video',
		family: 'Kling 3.0',
		tasks: ['textToVideo'],
		media: {},
		audio: 'sound',
		notes: '3–15 s, sound, multi-shot prompts',
		docs: 'kling-3',
	},
	{
		name: 'Kling 3.0 Pro · Image to Video',
		value: 'kling-video/v3.0/pro/image-to-video',
		family: 'Kling 3.0',
		tasks: ['imageToVideo'],
		media: { startImage: 'image_url', endImage: 'last_image_url' },
		audio: 'sound',
		notes: '3–15 s, sound, first and last frame, multi-shot prompts',
		docs: 'kling-3',
	},
	{
		name: 'Kling 3.0 4K · Text to Video',
		value: 'kling-video/v3.0/4k/text-to-video',
		family: 'Kling 3.0',
		tasks: ['textToVideo'],
		media: {},
		audio: 'sound',
		notes: '4K, 3–15 s, sound, multi-shot prompts',
		docs: 'kling-3',
	},
	{
		name: 'Kling 3.0 4K · Image to Video',
		value: 'kling-video/v3.0/4k/image-to-video',
		family: 'Kling 3.0',
		tasks: ['imageToVideo'],
		media: { startImage: 'image_url', endImage: 'last_image_url' },
		audio: 'sound',
		notes: '4K, 3–15 s, sound, first and last frame',
		docs: 'kling-3',
	},
	{
		name: 'Kling 3.0 Motion Control Pro',
		value: 'kling-video/v3/motion-control/pro',
		family: 'Kling 3.0 Motion Control',
		tasks: ['motionControl'],
		media: motion,
		notes: 'character image moves like the source video (3–30 s)',
		docs: 'kling-3-motion-control',
	},
	{
		name: 'Kling 3.0 Motion Control Standard',
		value: 'kling-video/v3/motion-control/std',
		family: 'Kling 3.0 Motion Control',
		tasks: ['motionControl'],
		media: motion,
		notes: 'character image moves like the source video (3–30 s)',
		docs: 'kling-3-motion-control',
	},
	{
		name: 'Kling O3 · First and Last Frame',
		value: 'kling-video/o3/first-last-frame',
		family: 'Kling O3',
		tasks: ['imageToVideo'],
		media: firstLast,
		audio: 'sound',
		notes: '3–15 s, mode std/pro/4k, sound, multi-shot',
		docs: 'kling-o3',
	},
	{
		name: 'Kling O3 · Image Reference',
		value: 'kling-video/o3/image-reference',
		family: 'Kling O3',
		tasks: ['referenceToVideo'],
		media: {
			referenceImages: 'image_urls',
			startImage: 'first_frame_url',
			endImage: 'last_frame_url',
		},
		audio: 'sound',
		notes: '3–15 s, mode std/pro/4k, elements, multi-shot',
		docs: 'kling-o3',
	},
	{
		name: 'Kling O3 · Video Edit',
		value: 'kling-video/o3/video-edit',
		family: 'Kling O3',
		tasks: ['videoEdit'],
		media: { sourceVideo: 'video_urls', referenceImages: 'image_urls' },
		notes: 'source 3–15.5 s; up to 4 reference images; mode std/pro/4k',
		docs: 'kling-o3',
	},
	{
		name: 'Kling O3 · Video Reference',
		value: 'kling-video/o3/video-reference',
		family: 'Kling O3',
		tasks: ['referenceToVideo'],
		media: { referenceVideos: 'video_urls', referenceImages: 'image_urls' },
		notes: '3–10 s, one reference video, up to 4 images',
		docs: 'kling-o3',
	},
	{
		name: 'Kling Omni · First and Last Frame',
		value: 'kling-video/omni/first-last-frame',
		family: 'Kling Omni',
		tasks: ['imageToVideo'],
		media: firstLast,
		notes: '5/10 s, mode std/pro',
		docs: 'kling-omni',
	},
	{
		name: 'Kling Omni · Image Reference',
		value: 'kling-video/omni/image-reference',
		family: 'Kling Omni',
		tasks: ['referenceToVideo'],
		media: { referenceImages: 'image_urls' },
		notes: '3–10 s, mode std/pro, elements',
		docs: 'kling-omni',
	},
	{
		name: 'Kling Omni · Video Edit',
		value: 'kling-video/omni/video-edit',
		family: 'Kling Omni',
		tasks: ['videoEdit'],
		media: { sourceVideo: 'video_urls', referenceImages: 'image_urls' },
		notes: 'source 3–10 s; up to 4 reference images',
		docs: 'kling-omni',
	},
	{
		name: 'Kling Omni · Video Reference',
		value: 'kling-video/omni/video-reference',
		family: 'Kling Omni',
		tasks: ['referenceToVideo'],
		media: { referenceVideos: 'video_urls', referenceImages: 'image_urls' },
		notes: '3–10 s, one reference video, up to 4 images',
		docs: 'kling-omni',
	},
	{
		name: 'Kling 2.6 Pro · Text to Video',
		value: 'kling-video/v2.6/pro/text-to-video',
		family: 'Kling 2.6',
		tasks: ['textToVideo'],
		media: {},
		audio: 'sound',
		notes: '5/10 s, sound',
		docs: 'kling-2-6',
	},
	{
		name: 'Kling 2.6 Pro · Image to Video',
		value: 'kling-video/v2.6/pro/image-to-video',
		family: 'Kling 2.6',
		tasks: ['imageToVideo'],
		media: i2v,
		audio: 'sound',
		notes: '5/10 s, sound',
		docs: 'kling-2-6',
	},
	{
		name: 'Kling 2.6 Motion Control Pro',
		value: 'kling-video/motion-control/pro',
		family: 'Kling 2.6 Motion Control',
		tasks: ['motionControl'],
		media: motion,
		notes: 'character image moves like the source video (3–30 s)',
		docs: 'kling-2-6-motion-control',
	},
	{
		name: 'Kling 2.6 Motion Control Standard',
		value: 'kling-video/motion-control/std',
		family: 'Kling 2.6 Motion Control',
		tasks: ['motionControl'],
		media: motion,
		notes: 'character image moves like the source video (3–30 s)',
		docs: 'kling-2-6-motion-control',
	},
	{
		name: 'Kling 2.5 Turbo Pro · Text to Video',
		value: 'kling-video/v2.5-turbo/pro/text-to-video',
		family: 'Kling 2.5 Turbo',
		tasks: ['textToVideo'],
		media: {},
		notes: '5/10 s, cfg_scale, negative prompt',
		docs: 'kling-2-5-turbo',
	},
	{
		name: 'Kling 2.5 Turbo Pro · Image to Video',
		value: 'kling-video/v2.5-turbo/pro/image-to-video',
		family: 'Kling 2.5 Turbo',
		tasks: ['imageToVideo'],
		media: i2v,
		notes: '5/10 s, cfg_scale, negative prompt',
		docs: 'kling-2-5-turbo',
	},
	{
		name: 'Kling 2.5 Turbo Standard · Image to Video',
		value: 'kling-video/v2.5-turbo/standard/image-to-video',
		family: 'Kling 2.5 Turbo',
		tasks: ['imageToVideo'],
		media: i2v,
		notes: '5/10 s, cfg_scale, negative prompt',
		docs: 'kling-2-5-turbo',
	},

	// ── Video: Alibaba (Wan, Happy Horse) ─────────────────────────────────
	{
		name: 'Wan 3.0 Prime · Text to Video',
		value: 'alibaba/wan-3.0-prime/text-to-video',
		family: 'Wan 3.0 Prime',
		tasks: ['textToVideo'],
		media: {},
		audio: 'generate_audio',
		notes: '2–30 s, up to 1080p, audio, thinking mode',
		docs: 'wan-3-prime',
	},
	{
		name: 'Wan 3.0 Prime · Image to Video',
		value: 'alibaba/wan-3.0-prime/image-to-video',
		family: 'Wan 3.0 Prime',
		tasks: ['imageToVideo'],
		media: i2vEnd,
		audio: 'generate_audio',
		notes: '2–30 s, up to 1080p, first and last frame, audio',
		docs: 'wan-3-prime',
	},
	{
		name: 'Wan 3.0 Prime · Reference to Video',
		value: 'alibaba/wan-3.0-prime/reference-to-video',
		family: 'Wan 3.0 Prime',
		tasks: ['referenceToVideo'],
		media: seedanceRefs,
		audio: 'generate_audio',
		notes: 'up to 10 images, 5 videos, 5 audio files; also file_url or link_url',
		docs: 'wan-3-prime',
	},
	{
		name: 'Wan 3.0 · Text to Video',
		value: 'alibaba/wan-3.0/text-to-video',
		family: 'Wan 3.0',
		tasks: ['textToVideo'],
		media: {},
		audio: 'generate_audio',
		notes: '2–30 s, up to 1080p, audio, thinking mode',
		docs: 'wan-3',
	},
	{
		name: 'Wan 3.0 · Image to Video',
		value: 'alibaba/wan-3.0/image-to-video',
		family: 'Wan 3.0',
		tasks: ['imageToVideo'],
		media: i2vEnd,
		audio: 'generate_audio',
		notes: '2–30 s, up to 1080p, first and last frame, audio',
		docs: 'wan-3',
	},
	{
		name: 'Wan 3.0 · Reference to Video',
		value: 'alibaba/wan-3.0/reference-to-video',
		family: 'Wan 3.0',
		tasks: ['referenceToVideo'],
		media: seedanceRefs,
		audio: 'generate_audio',
		notes: 'up to 10 images, 5 videos, 5 audio files; also file_url or link_url',
		docs: 'wan-3',
	},
	{
		name: 'Wan 2.7 · Text to Video',
		value: 'wan/v2.7/text-to-video',
		family: 'Wan 2.7',
		tasks: ['textToVideo'],
		media: { audio: 'audio_url' },
		notes: '2–15 s, 720p/1080p, optional audio track',
		docs: 'wan-2-7',
	},
	{
		name: 'Wan 2.7 · Image to Video',
		value: 'wan/v2.7/image-to-video',
		family: 'Wan 2.7',
		tasks: ['imageToVideo'],
		media: { startImage: 'image_url', endImage: 'end_image_url', audio: 'audio_url' },
		notes: '2–15 s, 720p/1080p, first and last frame, optional audio track',
		docs: 'wan-2-7',
	},
	{
		name: 'Wan 2.7 · Reference to Video',
		value: 'wan/v2.7/reference-to-video',
		family: 'Wan 2.7',
		tasks: ['referenceToVideo'],
		media: { referenceImages: 'image_urls', referenceVideos: 'video_urls' },
		notes: '2–10 s, up to 5 references in total',
		docs: 'wan-2-7',
	},
	{
		name: 'Wan 2.6 · Text to Video',
		value: 'wan/v2.6/text-to-video',
		family: 'Wan 2.6',
		tasks: ['textToVideo'],
		media: { audio: 'audio_url' },
		notes: '5/10/15 s, 720p/1080p, multi-shot, optional audio track',
		docs: 'wan-2-6',
	},
	{
		name: 'Wan 2.6 · Image to Video',
		value: 'wan/v2.6/image-to-video',
		family: 'Wan 2.6',
		tasks: ['imageToVideo'],
		media: { startImage: 'image_url', audio: 'audio_url' },
		notes: '5/10/15 s, 480p–1080p, optional audio track',
		docs: 'wan-2-6',
	},
	{
		name: 'Wan 2.6 · Reference to Video',
		value: 'wan/v2.6/reference-to-video',
		family: 'Wan 2.6',
		tasks: ['referenceToVideo'],
		media: { referenceVideos: 'video_urls' },
		notes: '5/10 s, 1–3 reference videos',
		docs: 'wan-2-6',
	},
	{
		name: 'HappyHorse 1.1 · Text to Video',
		value: 'alibaba/happy-horse/v1.1/text-to-video',
		family: 'HappyHorse 1.1',
		tasks: ['textToVideo'],
		media: {},
		notes: '3–15 s, 720p/1080p',
		docs: 'happy-horse-1-1',
	},
	{
		name: 'HappyHorse 1.1 · Image to Video',
		value: 'alibaba/happy-horse/v1.1/image-to-video',
		family: 'HappyHorse 1.1',
		tasks: ['imageToVideo'],
		media: i2v,
		notes: '2–15 s, 720p/1080p',
		docs: 'happy-horse-1-1',
	},
	{
		name: 'HappyHorse 1.1 · Reference to Video',
		value: 'alibaba/happy-horse/v1.1/reference-to-video',
		family: 'HappyHorse 1.1',
		tasks: ['referenceToVideo'],
		media: { referenceImages: 'image_urls' },
		notes: '2–15 s, 1–9 reference images',
		docs: 'happy-horse-1-1',
	},
	{
		name: 'Happy Horse 1.0 · Text to Video',
		value: 'alibaba/happy-horse/text-to-video',
		family: 'Happy Horse 1.0',
		tasks: ['textToVideo'],
		media: {},
		notes: '3–15 s, 720p/1080p',
		docs: 'happy-horse-1',
	},
	{
		name: 'Happy Horse 1.0 · Image to Video',
		value: 'alibaba/happy-horse/image-to-video',
		family: 'Happy Horse 1.0',
		tasks: ['imageToVideo'],
		media: i2v,
		notes: '2–15 s, 720p/1080p',
		docs: 'happy-horse-1',
	},
	{
		name: 'Happy Horse 1.0 · Reference to Video',
		value: 'alibaba/happy-horse/reference-to-video',
		family: 'Happy Horse 1.0',
		tasks: ['referenceToVideo'],
		media: { referenceImages: 'image_urls' },
		notes: '2–15 s, 1–9 reference images',
		docs: 'happy-horse-1',
	},

	// ── Video: others ──────────────────────────────────────────────────────
	{
		name: 'MiniMax H3 · Text to Video',
		value: 'minimax/h3/text-to-video',
		family: 'MiniMax H3',
		tasks: ['textToVideo'],
		media: {},
		notes: '5–15 s, 2K',
		docs: 'minimax-h3',
	},
	{
		name: 'MiniMax H3 · Image to Video',
		value: 'minimax/h3/image-to-video',
		family: 'MiniMax H3',
		tasks: ['imageToVideo'],
		media: i2vEnd,
		notes: '5–15 s, 2K, first and last frame',
		docs: 'minimax-h3',
	},
	{
		name: 'MiniMax H3 · Reference to Video',
		value: 'minimax/h3/reference-to-video',
		family: 'MiniMax H3',
		tasks: ['referenceToVideo'],
		media: seedanceRefs,
		notes: '5–15 s, 2K; 1–9 images or 1–3 videos, up to 3 audio files',
		docs: 'minimax-h3',
	},
	{
		name: 'Hailuo 2.3 Standard · Text to Video',
		value: 'minimax/hailuo-2.3/standard/text-to-video',
		family: 'Hailuo 2.3',
		tasks: ['textToVideo'],
		media: {},
		notes: '6/10 s, 768p, prompt optimizer',
		docs: 'hailuo-2-3',
	},
	{
		name: 'Hailuo 2.3 Standard · Image to Video',
		value: 'minimax/hailuo-2.3/standard/image-to-video',
		family: 'Hailuo 2.3',
		tasks: ['imageToVideo'],
		media: i2v,
		notes: '6/10 s, 768p, prompt optimizer',
		docs: 'hailuo-2-3',
	},
	{
		name: 'LTX-2.5 Pro · Text to Video',
		value: 'lightricks/ltx-2.5/text-to-video/pro',
		family: 'LTX-2.5',
		tasks: ['textToVideo'],
		media: {},
		audio: 'generate_audio',
		notes: '6/8/10 s, 720p/1080p, camera movement, audio',
		docs: 'ltx-2-5',
	},
	{
		name: 'LTX-2.5 Fast · Text to Video',
		value: 'lightricks/ltx-2.5/text-to-video/fast',
		family: 'LTX-2.5',
		tasks: ['textToVideo'],
		media: {},
		audio: 'generate_audio',
		notes: '6/8/10 s, up to 4k, camera movement, audio',
		docs: 'ltx-2-5',
	},
	{
		name: 'LTX-2.5 Pro · Image to Video',
		value: 'lightricks/ltx-2.5/image-to-video/pro',
		family: 'LTX-2.5',
		tasks: ['imageToVideo'],
		media: i2vEnd,
		audio: 'generate_audio',
		notes: '6/8/10 s, 720p/1080p, first and last frame, audio',
		docs: 'ltx-2-5',
	},
	{
		name: 'LTX-2.5 Fast · Image to Video',
		value: 'lightricks/ltx-2.5/image-to-video/fast',
		family: 'LTX-2.5',
		tasks: ['imageToVideo'],
		media: i2vEnd,
		audio: 'generate_audio',
		notes: '6/8/10 s, up to 4k, first and last frame, audio',
		docs: 'ltx-2-5',
	},
	{
		name: 'PixVerse V6 · Text to Video',
		value: 'pixverse/v6/text-to-video',
		family: 'PixVerse V6',
		tasks: ['textToVideo'],
		media: {},
		audio: 'generate_audio',
		notes: '1–15 s, 360p–1080p, audio',
		docs: 'pixverse-v6',
	},
	{
		name: 'PixVerse V6 · Image to Video',
		value: 'pixverse/v6/image-to-video',
		family: 'PixVerse V6',
		tasks: ['imageToVideo'],
		media: i2vEnd,
		audio: 'generate_audio',
		notes: '1–15 s, 360p–1080p, first and last frame, audio',
		docs: 'pixverse-v6',
	},
	{
		name: 'Grok Imagine Video 1.5 · Reference to Video',
		value: 'xai/grok-imagine-video/v1.5/reference-to-video',
		family: 'Grok Imagine Video 1.5',
		tasks: ['imageToVideo', 'referenceToVideo'],
		media: { startImage: 'image_url', referenceImages: 'image_urls', audio: 'audio_url' },
		notes: '1–15 s, 480p–1080p, first frame, up to 7 references, audio',
		docs: 'grok-video-1-5',
	},
];

export function findModel(modelId: string): HiggsfieldModel | undefined {
	return MODELS.find((model) => model.value === modelId);
}

export function modelsForTask(task: string): HiggsfieldModel[] {
	if (!task || task === 'all') return MODELS;
	return MODELS.filter((model) => model.tasks.includes(task as Task));
}

export function docsUrl(model: HiggsfieldModel): string {
	return `https://docs.higgsfield.ai/docs/models/${model.docs}`;
}
