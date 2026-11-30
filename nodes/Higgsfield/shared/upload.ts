import type { IDataObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';

import { higgsfieldApiRequest } from './transport';
import { isObject } from './utils';

/** Content types accepted by POST /files/generate-upload-url (docs, 2026-11-18). */
export const ACCEPTED_UPLOAD_TYPES = [
	'image/jpeg',
	'image/jpg',
	'image/png',
	'image/webp',
	'image/gif',
	'audio/wav',
	'audio/x-wav',
	'video/mp4',
];

export interface UploadResult {
	publicUrl: string;
	contentType: string;
	fileName: string;
}

/**
 * Uploads one binary field to Higgsfield storage and returns its public URL.
 * 1. POST /files/generate-upload-url { content_type }
 * 2. PUT the raw file to upload_url with exactly upload_headers.
 * The PUT uses the plain helper on purpose: credentials must not reach storage.
 */
export async function uploadBinary(
	this: IExecuteFunctions,
	itemIndex: number,
	binaryPropertyName: string,
): Promise<UploadResult> {
	const binaryData = this.helpers.assertBinaryData(itemIndex, binaryPropertyName);
	const contentType = String(binaryData.mimeType ?? '')
		.split(';')[0]
		.trim()
		.toLowerCase();

	if (!ACCEPTED_UPLOAD_TYPES.includes(contentType)) {
		throw new NodeOperationError(
			this.getNode(),
			`File type '${contentType || 'unknown'}' is not accepted by Higgsfield`,
			{
				itemIndex,
				description: `Binary field '${binaryPropertyName}'. Accepted: JPEG, PNG, WebP, GIF, WAV and MP4. Convert the file first.`,
			},
		);
	}

	const buffer = await this.helpers.getBinaryDataBuffer(itemIndex, binaryPropertyName);

	const target = (await higgsfieldApiRequest.call(
		this,
		'POST',
		'/files/generate-upload-url',
		{ content_type: contentType },
		{ itemIndex, retry: true },
	)) as IDataObject;

	const uploadUrl = target.upload_url;
	const publicUrl = target.public_url;
	if (typeof uploadUrl !== 'string' || typeof publicUrl !== 'string') {
		throw new NodeOperationError(this.getNode(), 'Higgsfield did not return an upload URL', {
			itemIndex,
			description: JSON.stringify(target),
		});
	}

	const uploadHeaders: Record<string, string> = {};
	if (isObject(target.upload_headers)) {
		for (const [name, value] of Object.entries(target.upload_headers)) {
			uploadHeaders[name] = String(value);
		}
	} else {
		uploadHeaders['Content-Type'] = contentType;
	}

	try {
		await this.helpers.httpRequest({
			method: 'PUT',
			url: uploadUrl,
			headers: uploadHeaders,
			body: buffer,
			json: false,
		});
	} catch (error) {
		throw new NodeOperationError(
			this.getNode(),
			'Uploading the file to Higgsfield storage failed',
			{
				itemIndex,
				description: `Binary field '${binaryPropertyName}': ${(error as Error).message}`,
			},
		);
	}

	return {
		publicUrl,
		contentType,
		fileName: binaryData.fileName ?? binaryPropertyName,
	};
}
