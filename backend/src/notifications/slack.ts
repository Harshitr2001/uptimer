import https from 'node:https';
import axios from 'axios';
import { assertPublicLiteral, guardedLookup } from '../checks/network.js';

const httpsAgent = new https.Agent({ lookup: guardedLookup });

export async function sendToSlack(webhookUrl: string, text: string): Promise<void> {
  assertPublicLiteral(new URL(webhookUrl).hostname);
  await axios.post(webhookUrl, { text }, { httpsAgent, proxy: false, maxRedirects: 0, timeout: 15_000 });
}
