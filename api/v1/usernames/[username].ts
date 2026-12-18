import type { IncomingMessage, ServerResponse } from 'node:http';
import { handlePartnerUsernameLookup } from '../../../src/server/partnerApi';

interface VercelLikeRequest extends IncomingMessage {
  query?: { username?: string | string[] };
}

export default async function handler(req: VercelLikeRequest, res: ServerResponse): Promise<void> {
  const param = req.query?.username;
  const raw = Array.isArray(param) ? param[0] : param;
  await handlePartnerUsernameLookup(req, res, raw);
}
