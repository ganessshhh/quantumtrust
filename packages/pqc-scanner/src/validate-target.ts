import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import type { ValidatedTarget } from './types.js';

export class TargetValidationError extends Error {
  public readonly code:
    | 'INVALID_INPUT'
    | 'INVALID_PORT'
    | 'BLOCKED_HOST'
    | 'DNS_FAILED'
    | 'SSRF_BLOCKED';

  constructor(
    code:
      | 'INVALID_INPUT'
      | 'INVALID_PORT'
      | 'BLOCKED_HOST'
      | 'DNS_FAILED'
      | 'SSRF_BLOCKED',
    message: string
  ) {
    super(message);
    this.name = 'TargetValidationError';
    this.code = code;
  }
}

const ALLOWED_PORTS = new Set<number>([443, 8443]);

const BLOCKED_TLDS = new Set<string>([
  'local',
  'localhost',
  'internal',
  'lan',
  'home',
  'arpa',
  'corp',
  'intranet',
  'localdomain',
  'invalid',
  'test',
  'example',
]);

const LABEL_CHARS_REGEX = /^[a-z0-9-]+$/;
const NUMERIC_OR_HEX_REGEX = /^(?:0x[0-9a-f]+|0[0-7]+|[0-9]+)$/i;

function isValidHostnameLabel(label: string): boolean {
  if (label.length < 1 || label.length > 63) return false;
  if (label.startsWith('-') || label.endsWith('-')) return false;
  return LABEL_CHARS_REGEX.test(label);
}

/**
 * Parse an IPv4 dotted-quad string into an unsigned 32-bit integer.
 * Returns null if not a canonical decimal IPv4 address.
 */
function parseIpv4ToUint32(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^(?:0|[1-9][0-9]{0,2})$/.test(part)) return null;
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
}

function inIpv4Cidr(ipNum: number, baseStr: string, prefixLen: number): boolean {
  const base = parseIpv4ToUint32(baseStr);
  if (base === null) return false;
  const mask = prefixLen === 0 ? 0 : (0xffffffff << (32 - prefixLen)) >>> 0;
  return (ipNum & mask) === (base & mask);
}

const BLOCKED_IPV4_CIDRS: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8], // "This" network (RFC 1122)
  ['10.0.0.0', 8], // Private-Use (RFC 1918)
  ['100.64.0.0', 10], // Shared Address Space / CGNAT (RFC 6598)
  ['127.0.0.0', 8], // Loopback (RFC 1122)
  ['169.254.0.0', 16], // Link-Local & Cloud Metadata (169.254.169.254)
  ['172.16.0.0', 12], // Private-Use (RFC 1918)
  ['192.0.0.0', 24], // IETF Protocol Assignments
  ['192.0.2.0', 24], // TEST-NET-1
  ['192.88.99.0', 24], // 6to4 Relay Anycast (deprecated)
  ['192.168.0.0', 16], // Private-Use (RFC 1918)
  ['198.18.0.0', 15], // Benchmarking
  ['198.51.100.0', 24], // TEST-NET-2
  ['203.0.113.0', 24], // TEST-NET-3
  ['224.0.0.0', 4], // Multicast
  ['240.0.0.0', 4], // Reserved + Broadcast (255.255.255.255)
];

export function isBlockedIpv4(ip: string): boolean {
  const ipNum = parseIpv4ToUint32(ip);
  if (ipNum === null) return true;
  for (const [base, prefix] of BLOCKED_IPV4_CIDRS) {
    if (inIpv4Cidr(ipNum, base, prefix)) return true;
  }
  return false;
}

/**
 * Expand an IPv6 address (including IPv4-embedded forms like ::ffff:127.0.0.1)
 * into 8 unsigned 16-bit groups. Returns null on invalid input.
 */
function parseIpv6Groups(rawIp: string): number[] | null {
  // Strip zone index if present (e.g., fe80::1%eth0) — always reject zoned addresses later
  const zoneIdx = rawIp.indexOf('%');
  const ip = zoneIdx === -1 ? rawIp : rawIp.slice(0, zoneIdx);

  const doubleColonParts = ip.split('::');
  if (doubleColonParts.length > 2) return null;

  const parseSegment = (segment: string): number[] | null => {
    if (!segment) return [];
    const tokens = segment.split(':');
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token === undefined || token === '') return null;
      if (token.includes('.')) {
        // IPv4 suffix is only valid as the very last token
        if (i !== tokens.length - 1) return null;
        const ipv4 = parseIpv4ToUint32(token);
        if (ipv4 === null) return null;
        out.push((ipv4 >>> 16) & 0xffff, ipv4 & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/i.test(token)) return null;
        out.push(Number.parseInt(token, 16));
      }
    }
    return out;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseSegment(doubleColonParts[0] ?? '');
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseSegment(doubleColonParts[0] ?? '');
  const right = parseSegment(doubleColonParts[1] ?? '');
  if (!left || !right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;

  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function groupsToIpv4(high16: number, low16: number): string {
  return [
    (high16 >>> 8) & 0xff,
    high16 & 0xff,
    (low16 >>> 8) & 0xff,
    low16 & 0xff,
  ].join('.');
}

export function isBlockedIpv6(rawIp: string): boolean {
  // Any scoped/zoned IPv6 address (e.g. %eth0) is local and forbidden
  if (rawIp.includes('%')) return true;

  const g = parseIpv6Groups(rawIp);
  if (!g || g.length !== 8) return true;

  const g0 = g[0] ?? 0;
  const g1 = g[1] ?? 0;
  const g2 = g[2] ?? 0;
  const g3 = g[3] ?? 0;
  const g4 = g[4] ?? 0;
  const g5 = g[5] ?? 0;
  const g6 = g[6] ?? 0;
  const g7 = g[7] ?? 0;

  // ::/128 (unspecified) and ::1/128 (loopback)
  const firstSevenZero =
    g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0;
  if (firstSevenZero && (g7 === 0 || g7 === 1)) return true;

  // ::ffff:0:0/96 (IPv4-mapped IPv6) — check embedded IPv4
  if (
    g0 === 0 &&
    g1 === 0 &&
    g2 === 0 &&
    g3 === 0 &&
    g4 === 0 &&
    g5 === 0xffff
  ) {
    return isBlockedIpv4(groupsToIpv4(g6, g7));
  }

  // ::ffff:0:0:0/96 (IPv4-translated)
  if (
    g0 === 0 &&
    g1 === 0 &&
    g2 === 0 &&
    g3 === 0 &&
    g4 === 0xffff &&
    g5 === 0
  ) {
    return isBlockedIpv4(groupsToIpv4(g6, g7));
  }

  // 64:ff9b::/96 and 64:ff9b:1::/48 (NAT64)
  if (g0 === 0x0064 && g1 === 0xff9b) {
    if (g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
      return isBlockedIpv4(groupsToIpv4(g6, g7));
    }
    if (g2 === 1) return true;
  }

  // 2002::/16 (6to4 — embeds IPv4 in g1:g2)
  if (g0 === 0x2002) {
    return isBlockedIpv4(groupsToIpv4(g1, g2));
  }

  // 100::/64 (Discard-Only)
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return true;

  // 2001:db8::/32 (Documentation)
  if (g0 === 0x2001 && g1 === 0x0db8) return true;

  // 2001:10::/28 (ORCHID) and 2001:20::/28 (ORCHIDv2)
  if (g0 === 0x2001 && (g1 & 0xfff0) === 0x0010) return true;
  if (g0 === 0x2001 && (g1 & 0xfff0) === 0x0020) return true;

  // 2001::/32 (Teredo tunneling — block to prevent SSRF bypass)
  if (g0 === 0x2001 && g1 === 0x0000) return true;

  // fc00::/7 (Unique Local Address)
  if ((g0 & 0xfe00) === 0xfc00) return true;

  // fe80::/10 (Link-Local)
  if ((g0 & 0xffc0) === 0xfe80) return true;

  // fec0::/10 (Deprecated Site-Local)
  if ((g0 & 0xffc0) === 0xfec0) return true;

  // ff00::/8 (Multicast)
  if ((g0 & 0xff00) === 0xff00) return true;

  // Only permit global unicast (2000::/3) outside the reserved ranges above
  if ((g0 & 0xe000) !== 0x2000) return true;

  return false;
}

/**
 * Returns true if the given IPv4 or IPv6 address is private, loopback,
 * link-local, metadata, multicast, reserved, or malformed.
 */
export function isBlockedIp(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return isBlockedIpv4(ip);
  if (family === 6) return isBlockedIpv6(ip);
  return true;
}

export interface NormalizedTarget {
  domain: string;
  port: number;
}

/**
 * Strictly parses and normalizes a domain or HTTPS URL input.
 * Rejects IP literals, credentials, internal TLDs, and disallowed ports.
 */
export function normalizeDomainInput(
  rawInput: string,
  overridePort?: number
): NormalizedTarget {
  if (typeof rawInput !== 'string') {
    throw new TargetValidationError('INVALID_INPUT', 'Domain must be a string.');
  }

  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 2048) {
    throw new TargetValidationError(
      'INVALID_INPUT',
      'Please enter a valid public domain name (e.g., example.com).'
    );
  }

  // Reject ASCII control chars and whitespace inside input
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) {
      throw new TargetValidationError(
        'INVALID_INPUT',
        'Domain contains invalid whitespace or control characters.'
      );
    }
  }

  // Reject explicit userinfo credentials before URL parsing
  if (trimmed.includes('@')) {
    throw new TargetValidationError(
      'INVALID_INPUT',
      'Credentials in target URL are not permitted.'
    );
  }

  const withScheme = trimmed.includes('://') ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new TargetValidationError(
      'INVALID_INPUT',
      'Invalid domain or URL format.'
    );
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new TargetValidationError(
      'INVALID_INPUT',
      'Only HTTPS/HTTP web domains are supported.'
    );
  }

  if (parsed.username || parsed.password) {
    throw new TargetValidationError(
      'INVALID_INPUT',
      'Credentials in target URL are not permitted.'
    );
  }

  let hostname = parsed.hostname.toLowerCase();
  if (hostname.endsWith('.')) {
    hostname = hostname.slice(0, -1);
  }

  // Reject IPv6 brackets or raw IP addresses
  if (hostname.startsWith('[') || hostname.endsWith(']') || isIP(hostname) !== 0) {
    throw new TargetValidationError(
      'BLOCKED_HOST',
      'Direct IP addresses are not allowed. Please enter a public domain name.'
    );
  }

  if (hostname.length === 0 || hostname.length > 253) {
    throw new TargetValidationError(
      'INVALID_INPUT',
      'Hostname length must be between 1 and 253 characters.'
    );
  }

  const labels = hostname.split('.');
  if (labels.length < 2) {
    throw new TargetValidationError(
      'BLOCKED_HOST',
      'Single-label internal hostnames are not permitted.'
    );
  }

  for (const label of labels) {
    if (!isValidHostnameLabel(label)) {
      throw new TargetValidationError(
        'INVALID_INPUT',
        'Hostname contains invalid characters or label format.'
      );
    }
  }

  // Block integer/hex/octal IP encodings disguised as hostnames
  if (labels.every((label) => NUMERIC_OR_HEX_REGEX.test(label))) {
    throw new TargetValidationError(
      'BLOCKED_HOST',
      'Numeric or hex IP representations are not allowed.'
    );
  }

  const tld = labels[labels.length - 1] ?? '';
  if (BLOCKED_TLDS.has(tld) || /^\d+$/.test(tld)) {
    throw new TargetValidationError(
      'BLOCKED_HOST',
      `Internal or reserved top-level domain (.${tld}) is not permitted.`
    );
  }

  let port = 443;
  if (overridePort !== undefined) {
    port = overridePort;
  } else if (parsed.port) {
    port = Number(parsed.port);
  }

  if (!Number.isInteger(port) || !ALLOWED_PORTS.has(port)) {
    throw new TargetValidationError(
      'INVALID_PORT',
      'Only standard HTTPS ports (443, 8443) are permitted.'
    );
  }

  return { domain: hostname, port };
}

/**
 * Validates the target domain, resolves all DNS records, and enforces strict
 * SSRF protection: if ANY resolved IP belongs to a private/internal/reserved
 * range, the entire request is rejected.
 */
export async function validateTarget(
  rawInput: string,
  overridePort?: number
): Promise<ValidatedTarget> {
  const { domain, port } = normalizeDomainInput(rawInput, overridePort);

  let records: Array<{ address: string; family: number }>;
  try {
    records = await lookup(domain, { all: true, verbatim: true });
  } catch {
    throw new TargetValidationError(
      'DNS_FAILED',
      `Could not resolve DNS records for ${domain}.`
    );
  }

  if (!records || records.length === 0) {
    throw new TargetValidationError(
      'DNS_FAILED',
      `No DNS A or AAAA records found for ${domain}.`
    );
  }

  const allResolvedIps: string[] = [];
  for (const rec of records) {
    if (isBlockedIp(rec.address)) {
      throw new TargetValidationError(
        'SSRF_BLOCKED',
        `Target ${domain} resolved to a restricted or non-public network address and was blocked.`
      );
    }
    allResolvedIps.push(rec.address);
  }

  // Prefer IPv4 for broad host compatibility; fall back to IPv6
  const preferred =
    records.find((r) => r.family === 4) ?? records[0];

  if (!preferred || (preferred.family !== 4 && preferred.family !== 6)) {
    throw new TargetValidationError(
      'DNS_FAILED',
      `No usable IPv4/IPv6 address resolved for ${domain}.`
    );
  }

  return {
    domain,
    port,
    resolvedIp: preferred.address,
    ipFamily: preferred.family,
    allResolvedIps,
  };
}
