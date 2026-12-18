import type { IncomingMessage, ServerResponse } from 'node:http';
import { handlePartnerHealth } from '../../src/server/partnerApi';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handlePartnerHealth(req, res);
}
