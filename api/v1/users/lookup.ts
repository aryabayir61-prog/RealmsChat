import type { IncomingMessage, ServerResponse } from 'node:http';
import { handlePartnerUsernameLookup } from '../../../src/server/partnerApi';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handlePartnerUsernameLookup(req, res);
}
