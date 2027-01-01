import dns from 'node:dns';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { config } from '../config.js';

// Two lists, because an IPv6 rule for mapped addresses would also match every IPv4 address.
const privateV4 = new BlockList();
const privateV6 = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3]
] as const) {
  privateV4.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['::', 96],
  ['::ffff:0:0', 96],
  ['64:ff9b::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8]
] as const) {
  privateV6.addSubnet(network, prefix, 'ipv6');
}

export function isPrivateAddress(address: string): boolean {
  const family = isIP(address);
  return family === 6 ? privateV6.check(address, 'ipv6') : family === 4 && privateV4.check(address, 'ipv4');
}

const blocked = (host: string) => new Error(`${host} is a private address, which this server does not check.`);

const withoutBrackets = (host: string) => host.replace(/^\[|\]$/g, '');

/** Throws for an address literal. Names are checked by guardedLookup when they are resolved. */
export function assertPublicLiteral(host: string): void {
  if (!config.allowPrivateTargets && isPrivateAddress(withoutBrackets(host))) {
    throw blocked(host);
  }
}

/** Resolves like dns.lookup but refuses private addresses, including after a redirect. */
export const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) {
      return callback(error, '', 0);
    }
    if (!config.allowPrivateTargets && addresses.some(({ address }) => isPrivateAddress(address))) {
      return callback(blocked(hostname), '', 0);
    }
    const [first] = addresses;
    if (options.all) {
      return callback(null, addresses);
    }
    return first ? callback(null, first.address, first.family) : callback(new Error(`${hostname} not found`), '', 0);
  });
};

/** For clients that do their own connecting: checks every host before they start. */
export async function assertPublicHosts(hosts: string[]): Promise<void> {
  if (config.allowPrivateTargets) {
    return;
  }
  for (const host of hosts.map(withoutBrackets)) {
    const addresses = await dns.promises.lookup(host, { all: true });
    if (addresses.some(({ address }) => isPrivateAddress(address))) {
      throw blocked(host);
    }
  }
}
