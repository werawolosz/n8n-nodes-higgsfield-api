import type { IBinaryKeyData, IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import type { FullResponse } from './transport';
import { getHeader } from './transport';
import { isObject } from './utils';

const SKIPPED_KEYS = ['status_url', 'cancel_url'];

/**
 * Collects every output URL of a finished request: images[].url, video.url,
 * audio.url, audios[].url and other artifacts such as zip, mov, jsx, fbx, ply.
 */
export function collectOutputUrls(response: IDataObject): string[] {
	const urls: string[] = [];
	const add = (value: unknown) => {
		if (isObject(value) && typeof value.url === 'string' && value.url !== '') urls.push(value.url);
	};
	for (const [key, value] of Object.entries(response)) {
		if (SKIPPED_KEYS.includes(key)) continue;
		if (Array.isArray(value)) value.forEach(add);
		else add(value);
	}
	return [...new Set(urls)];
}

const EXTENSIONS: Record<string, string> = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/jpg': 'jpg',
	'image/webp': 'webp',
	'image/gif': 'gif',
	'image/svg+xml': 'svg',
	'video/mp4': 'mp4',
	'video/quicktime': 'mov',
	'video/webm': 'webm',
	'audio/mpeg': 'mp3',
	'audio/wav': 'wav',
	'audio/x-wav': 'wav',
	'application/zip': 'zip',
	'model/gltf-binary': 'glb',
};

function extensionFor(mimeType: string | undefined, url: string): string {
	if (mimeType && EXTENSIONS[mimeType]) return EXTENSIONS[mimeType];
	const fromUrl = /\.([a-z0-9]{2,5})(?:$|[?#])/i.exec(url);
	return fromUrl ? fromUrl[1].toLowerCase() : 'bin';
}

/**
 * Downloads output URLs into binary fields: first file in `fieldName`,
 * then `fieldName_1`, `fieldName_2`… File names: `{requestId}-{n}.{ext}`.
 */
export async function downloadOutputs(
	this: IExecuteFunctions,
	itemIndex: number,
	urls: string[],
	requestId: string,
	fieldName: string,
): Promise<IBinaryKeyData> {
	const binary: IBinaryKeyData = {};
	for (let n = 0; n < urls.length; n++) {
		let response: FullResponse;
		try {
			response = (await this.helpers.httpRequest({
				method: 'GET',
				url: urls[n],
				encoding: 'arraybuffer',
				json: false,
				returnFullResponse: true,
			})) as FullResponse;
		} catch (error) {
			throw new NodeOperationError(this.getNode(), 'Downloading the Higgsfield output failed', {
				itemIndex,
				description: `${urls[n]}\n${(error as Error).message}\nOutput URLs expire when the request's retention ends (7 days by default).`,
			});
		}
		const mimeType =
			(getHeader(response.headers, 'content-type') ?? '').split(';')[0].trim() || undefined;
		const fileName = `${requestId || 'higgsfield'}-${n + 1}.${extensionFor(mimeType, urls[n])}`;
		const key = n === 0 ? fieldName : `${fieldName}_${n}`;
		binary[key] = await this.helpers.prepareBinaryData(
			Buffer.from(response.body as ArrayBuffer),
			fileName,
			mimeType,
		);
	}
	return binary;
}
