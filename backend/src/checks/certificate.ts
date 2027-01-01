import { isIP } from 'node:net';
import tls, { type PeerCertificate } from 'node:tls';
import { errorMessage } from '../errors.js';
import { assertPublicLiteral, guardedLookup } from './network.js';

const TIMEOUT_MS = 10_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DANGER_DAYS = 30;
const WARNING_DAYS = 59;
/** Most certificates renew themselves about 30 days before the end, so alert only when that has clearly failed. */
const ALERT_DAYS = 14;

export interface CertificateInfo {
  host: string;
  type: 'success' | 'expiring soon' | 'danger' | 'error';
  reason?: string;
  validFor?: string[];
  subject?: { org?: string; common_name?: string; sans?: string };
  issuer?: { org?: string; common_name?: string; country?: string };
  info: { validFrom?: string; validTo?: string; daysLeft?: string; backgroundClass: 'success' | 'warning' | 'danger' };
}

interface Handshake {
  certificate: PeerCertificate;
  /** Why the certificate is not trusted, if it is not. */
  problem?: string;
}

function shakeHands(url: URL): Promise<Handshake> {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  return new Promise((resolve, reject) => {
    assertPublicLiteral(host);
    const socket = tls.connect({
      host,
      port: Number(url.port) || 443,
      servername: isIP(host) ? undefined : host,
      lookup: guardedLookup,
      // An invalid certificate is a result to report, so the connection must not fail on it.
      rejectUnauthorized: false
    });
    const timer = setTimeout(() => socket.destroy(new Error('The server did not answer in time')), TIMEOUT_MS);
    socket.once('secureConnect', () => {
      resolve({
        certificate: socket.getPeerCertificate(),
        problem: socket.authorized ? undefined : errorMessage(socket.authorizationError)
      });
      socket.end();
    });
    socket.once('error', reject);
    socket.once('close', () => clearTimeout(timer));
  });
}

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function describeCertificate(host: string, { certificate, problem }: Handshake, now = Date.now()): CertificateInfo {
  const daysLeft = Math.floor((Date.parse(certificate.valid_to) - now) / DAY_MS);
  const details = {
    host,
    validFor: certificate.subjectaltname?.replace(/DNS:|IP Address:/g, '').split(', '),
    subject: {
      org: first(certificate.subject?.O),
      common_name: first(certificate.subject?.CN),
      sans: certificate.subjectaltname
    },
    issuer: {
      org: first(certificate.issuer?.O),
      common_name: first(certificate.issuer?.CN),
      country: first(certificate.issuer?.C)
    }
  };
  const dates = { validFrom: certificate.valid_from, validTo: certificate.valid_to, daysLeft: String(daysLeft) };
  if (problem) {
    return { ...details, type: 'error', reason: problem, info: { ...dates, backgroundClass: 'danger' } };
  }
  if (daysLeft <= DANGER_DAYS) {
    return { ...details, type: 'danger', info: { ...dates, backgroundClass: 'danger' } };
  }
  if (daysLeft <= WARNING_DAYS) {
    return { ...details, type: 'expiring soon', info: { ...dates, backgroundClass: 'warning' } };
  }
  return { ...details, type: 'success', info: { ...dates, backgroundClass: 'success' } };
}

export const needsAttention = ({ type, info }: CertificateInfo) =>
  type === 'error' || Number(info.daysLeft) <= ALERT_DAYS;

export async function checkCertificate(address: string): Promise<CertificateInfo> {
  try {
    const url = new URL(address);
    return describeCertificate(url.host, await shakeHands(url));
  } catch (error) {
    return { host: address, type: 'error', reason: errorMessage(error), info: { backgroundClass: 'danger' } };
  }
}
