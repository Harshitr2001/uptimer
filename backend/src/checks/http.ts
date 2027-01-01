import http from 'node:http';
import https from 'node:https';
import type { Readable } from 'node:stream';
import axios, { type AxiosRequestConfig } from 'axios';
import type { Monitor } from '../db/models.js';
import { errorMessage } from '../errors.js';
import type { CheckResult } from '../types.js';
import { assertPublicLiteral, guardedLookup } from './network.js';
import { maxResponseTime, parseList, timeoutMs } from './settings.js';

const MAX_BYTES_READ = 1024 * 1024;
const MAX_BODY_SAVED = 10_000;
const DEFAULT_STATUS_CODES = ['200'];

const httpAgent = new http.Agent({ lookup: guardedLookup });
const httpsAgent = new https.Agent({ lookup: guardedLookup });

function authorization(monitor: Monitor): Record<string, string> {
  if (monitor.httpAuthMethod === 'basic') {
    const credentials = Buffer.from(`${monitor.basicAuthUser ?? ''}:${monitor.basicAuthPass ?? ''}`).toString('base64');
    return { Authorization: `Basic ${credentials}` };
  }
  return monitor.httpAuthMethod === 'token' ? { Authorization: `Bearer ${monitor.bearerToken ?? ''}` } : {};
}

/** Request headers are shown in the check history, so credentials are left out. */
const withoutSecrets = (headers: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [
      name,
      /authorization|cookie|token|secret|key/i.test(name) ? '[hidden]' : value
    ])
  );

async function readBody(stream: Readable): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    chunks.push(chunk as Buffer);
    size += (chunk as Buffer).length;
    if (size >= MAX_BYTES_READ) {
      break;
    }
  }
  // Postgres text cannot hold a null character.
  return Buffer.concat(chunks).toString('utf8').replaceAll('\0', '').slice(0, MAX_BODY_SAVED);
}

function findProblem(monitor: Monitor, status: number, contentType: string, responseTime: number): string | null {
  const codes = parseList(monitor.statusCode);
  const accepted = codes.length ? codes : DEFAULT_STATUS_CODES;
  if (!accepted.includes(String(status))) {
    return `Expected status ${accepted.join(' or ')}, got ${status}`;
  }
  const limit = maxResponseTime(monitor);
  if (limit && responseTime > limit) {
    return `Took ${responseTime} ms, the limit is ${limit} ms`;
  }
  const types = parseList(monitor.contentType);
  const received = contentType.toLowerCase();
  if (types.length && !types.some((type) => received.startsWith(type.toLowerCase()))) {
    return `Expected content type ${types.join(' or ')}, got ${contentType || 'none'}`;
  }
  return null;
}

export async function checkHttp(monitor: Monitor): Promise<CheckResult> {
  const startedAt = performance.now();
  const elapsed = () => Math.round(performance.now() - startedAt);
  const timeout = timeoutMs(monitor);
  const signal = AbortSignal.timeout(timeout);
  try {
    assertPublicLiteral(new URL(monitor.url).hostname);
    const headers: Record<string, string> = {
      Accept: 'text/html,application/json',
      'User-Agent': 'Uptimer/2.0',
      ...(monitor.body ? { 'Content-Type': 'application/json' } : {}),
      ...authorization(monitor),
      ...(monitor.headers ? (JSON.parse(monitor.headers) as Record<string, string>) : {})
    };
    const request: AxiosRequestConfig = {
      url: monitor.url,
      method: monitor.method || 'GET',
      headers,
      data: monitor.body || undefined,
      maxRedirects: monitor.redirects,
      signal,
      httpAgent,
      httpsAgent,
      proxy: false,
      responseType: 'stream',
      validateStatus: () => true,
      beforeRedirect: (options) => assertPublicLiteral(String(options.hostname))
    };
    const response = await axios.request<Readable>(request);
    const resBody = await readBody(response.data);
    const responseTime = elapsed();
    const problem = findProblem(monitor, response.status, String(response.headers['content-type'] ?? ''), responseTime);
    return {
      up: !problem,
      code: response.status,
      message: problem ?? `${response.status} ${response.statusText}`.trim(),
      responseTime,
      reqHeaders: JSON.stringify(withoutSecrets(headers)),
      resHeaders: JSON.stringify(response.headers),
      reqBody: monitor.body ?? '',
      resBody
    };
  } catch (error) {
    const message = signal.aborted ? `No answer within ${timeout / 1000} seconds` : errorMessage(error);
    return { up: false, code: 0, message, responseTime: elapsed() };
  }
}
