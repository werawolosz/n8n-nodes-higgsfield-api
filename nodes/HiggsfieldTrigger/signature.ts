import { createHmac, timingSafeEqual } from 'crypto';

/** Higgsfield signs webhooks per the Standard Webhooks spec (docs: how-to/webhooks, 2026-11-19). */
export const TIMESTAMP_TOLERANCE_SECONDS = 5 * 60;

export type SignatureCheck = { valid: true } | { valid: false; reason: string };

/**
 * Checks `webhook-signature` against HMAC-SHA256 of `{webhook-id}.{webhook-timestamp}.{raw body}`.
 * The key is the signing secret without `whsec_`, base64-decoded. Any matching `v1,` entry
 * passes (during a secret rotation Higgsfield sends two). Timestamps more than five minutes
 * from our clock are rejected.
 */
export function verifySignature(
	secret: string,
	webhookId: string | undefined,
	timestamp: string | undefined,
	signatureHeader: string | undefined,
	rawBody: Buffer,
	nowSeconds: number = Math.floor(Date.now() / 1000),
): SignatureCheck {
	if (!webhookId || !timestamp || !signatureHeader) {
		return {
			valid: false,
			reason: 'Missing webhook-id, webhook-timestamp or webhook-signature header',
		};
	}
	const sentAt = Number(timestamp);
	if (!Number.isFinite(sentAt) || Math.abs(nowSeconds - sentAt) > TIMESTAMP_TOLERANCE_SECONDS) {
		return {
			valid: false,
			reason: 'Timestamp is more than five minutes away from the server clock',
		};
	}

	const key = Buffer.from(secret.trim().replace(/^whsec_/, ''), 'base64');
	if (key.length === 0)
		return { valid: false, reason: 'The signing secret is empty or not base64' };

	const signedContent = Buffer.concat([Buffer.from(`${webhookId}.${timestamp}.`), rawBody]);
	const expected = createHmac('sha256', key).update(signedContent).digest();

	for (const part of signatureHeader.split(' ')) {
		const [version, value] = part.split(',', 2);
		if (version !== 'v1' || !value) continue;
		const given = Buffer.from(value, 'base64');
		if (given.length === expected.length && timingSafeEqual(given, expected)) {
			return { valid: true };
		}
	}
	return { valid: false, reason: 'No signature matches the signing secret' };
}
