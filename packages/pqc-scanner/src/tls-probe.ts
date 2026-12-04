import { X509Certificate } from 'node:crypto';
import * as tls from 'node:tls';
import type { CertSummary, RiskLevel, TlsProbeResult, ValidatedTarget } from './types.js';

interface SingleHandshakeResult {
  ok: boolean;
  protocol?: string;
  cipher?: string;
  negotiatedGroup?: string;
  durationMs: number;
  certificateChain: CertSummary[];
  totalCertChainBytes: number;
  errorCode?: string;
  errorMessage?: string;
  timedOut: boolean;
}

const MAX_CERT_CHAIN_DEPTH = 10;

function formatDistinguishedName(
  field: Record<string, string | string[]> | undefined
): string {
  if (!field) return 'Unknown';
  const cn = field['CN'];
  if (typeof cn === 'string' && cn.length > 0) return cn;
  if (Array.isArray(cn) && cn[0]) return cn[0];
  const o = field['O'];
  if (typeof o === 'string' && o.length > 0) return o;
  if (Array.isArray(o) && o[0]) return o[0];
  return 'Unknown';
}

function inspectPublicKey(rawDer: Buffer): {
  algorithm: string;
  keyBits?: number;
  isQuantumSafe: boolean;
} {
  try {
    const x509 = new X509Certificate(rawDer);
    const pubKey = x509.publicKey;
    const keyType = String(pubKey.asymmetricKeyType ?? 'unknown').toLowerCase();
    const details = pubKey.asymmetricKeyDetails;

    if (
      keyType.includes('ml-dsa') ||
      keyType.includes('slh-dsa') ||
      keyType.includes('dilithium') ||
      keyType.includes('falcon')
    ) {
      return {
        algorithm: keyType.toUpperCase(),
        isQuantumSafe: true,
      };
    }

    if (keyType === 'rsa' || keyType === 'rsa-pss') {
      const bits = details?.modulusLength;
      return {
        algorithm: bits ? `RSA-${bits}` : 'RSA',
        keyBits: bits,
        isQuantumSafe: false,
      };
    }

    if (keyType === 'ec') {
      const curve = details?.namedCurve ?? 'unknown';
      const curveLabel =
        curve === 'prime256v1'
          ? 'ECDSA P-256'
          : curve === 'secp384r1'
            ? 'ECDSA P-384'
            : curve === 'secp521r1'
              ? 'ECDSA P-521'
              : `ECDSA (${curve})`;
      const bits =
        curve === 'prime256v1'
          ? 256
          : curve === 'secp384r1'
            ? 384
            : curve === 'secp521r1'
              ? 521
              : undefined;
      return {
        algorithm: curveLabel,
        keyBits: bits,
        isQuantumSafe: false,
      };
    }

    if (keyType === 'ed25519' || keyType === 'ed448') {
      return {
        algorithm: keyType.toUpperCase(),
        keyBits: keyType === 'ed25519' ? 256 : 448,
        isQuantumSafe: false,
      };
    }

    return { algorithm: keyType.toUpperCase(), isQuantumSafe: false };
  } catch {
    return { algorithm: 'Unknown', isQuantumSafe: false };
  }
}

function extractCertificateChain(socket: tls.TLSSocket): {
  chain: CertSummary[];
  totalBytes: number;
} {
  const chain: CertSummary[] = [];
  let totalBytes = 0;
  const seenFingerprints = new Set<string>();

  let current: tls.DetailedPeerCertificate | undefined =
    socket.getPeerCertificate(true);

  let depth = 0;
  while (
    current &&
    Object.keys(current).length > 0 &&
    depth < MAX_CERT_CHAIN_DEPTH
  ) {
    const fp = current.fingerprint256;
    if (fp && seenFingerprints.has(fp)) {
      break;
    }
    if (fp) seenFingerprints.add(fp);

    const rawBuffer = Buffer.isBuffer(current.raw) ? current.raw : Buffer.alloc(0);
    const sizeBytes = rawBuffer.length;
    totalBytes += sizeBytes;

    const keyInfo =
      sizeBytes > 0
        ? inspectPublicKey(rawBuffer)
        : { algorithm: 'Unknown', isQuantumSafe: false };

    const validToStr = current.valid_to ?? '';
    const parsedExpiry = validToStr ? Date.parse(validToStr) : Number.NaN;
    const daysRemaining = Number.isFinite(parsedExpiry)
      ? Math.ceil((parsedExpiry - Date.now()) / (1000 * 60 * 60 * 24))
      : undefined;

    chain.push({
      subject: formatDistinguishedName(
        current.subject as unknown as Record<string, string | string[]>
      ),
      issuer: formatDistinguishedName(
        current.issuer as unknown as Record<string, string | string[]>
      ),
      algorithm: keyInfo.algorithm,
      keyBits: keyInfo.keyBits,
      validFrom: current.valid_from ?? '',
      validTo: validToStr,
      daysRemaining,
      isQuantumSafe: keyInfo.isQuantumSafe,
      sizeBytes,
    });

    const next: tls.DetailedPeerCertificate | undefined =
      current.issuerCertificate;
    if (!next || next === current) break;
    current = next;
    depth += 1;
  }

  return { chain, totalBytes };
}

function readNegotiatedGroup(socket: tls.TLSSocket): string | undefined {
  const info = socket.getEphemeralKeyInfo() as
    | { type?: string; name?: string; size?: number }
    | Record<string, never>;
  if (info && typeof info.name === 'string' && info.name.length > 0) {
    return info.name;
  }
  if (info && typeof info.type === 'string' && info.type.length > 0) {
    return info.type;
  }
  return undefined;
}

function runSingleHandshake(
  target: ValidatedTarget,
  options: {
    ecdhCurve: string;
    minVersion: tls.SecureVersion;
    timeoutMs: number;
  }
): Promise<SingleHandshakeResult> {
  return new Promise((resolve) => {
    const startedAt = performance.now();
    let settled = false;

    // Connect directly to validated resolvedIp (prevents DNS rebinding SSRF)
    // while passing the validated domain as TLS SNI with strict cert verification.
    const socket = tls.connect({
      host: target.resolvedIp,
      port: target.port,
      servername: target.domain,
      ecdhCurve: options.ecdhCurve,
      minVersion: options.minVersion,
      rejectUnauthorized: true,
    });

    const finish = (result: SingleHandshakeResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };

    const timer = setTimeout(() => {
      finish({
        ok: false,
        durationMs: Math.round(performance.now() - startedAt),
        certificateChain: [],
        totalCertChainBytes: 0,
        errorCode: 'ETIMEDOUT',
        errorMessage: 'TLS handshake timed out',
        timedOut: true,
      });
    }, options.timeoutMs);

    socket.once('secureConnect', () => {
      const durationMs = Math.round(performance.now() - startedAt);
      const protocol = socket.getProtocol() ?? undefined;
      const cipherObj = socket.getCipher();
      const cipher = cipherObj?.standardName || cipherObj?.name || undefined;
      const negotiatedGroup = readNegotiatedGroup(socket);
      const { chain, totalBytes } = extractCertificateChain(socket);

      finish({
        ok: true,
        protocol,
        cipher,
        negotiatedGroup,
        durationMs,
        certificateChain: chain,
        totalCertChainBytes: totalBytes,
        timedOut: false,
      });
    });

    socket.once('error', (err: NodeJS.ErrnoException) => {
      finish({
        ok: false,
        durationMs: Math.round(performance.now() - startedAt),
        certificateChain: [],
        totalCertChainBytes: 0,
        errorCode: err.code ?? 'TLS_ERROR',
        errorMessage: sanitizeTlsErrorMessage(err),
        timedOut: err.code === 'ETIMEDOUT',
      });
    });
  });
}

function sanitizeTlsErrorMessage(err: NodeJS.ErrnoException): string {
  const code = err.code ?? '';
  if (code === 'CERT_HAS_EXPIRED') return 'TLS certificate has expired.';
  if (code === 'DEPTH_ZERO_SELF_SIGNED_CERT' || code === 'SELF_SIGNED_CERT_IN_CHAIN') {
    return 'TLS certificate is self-signed or untrusted.';
  }
  if (code === 'ERR_TLS_CERT_ALTNAME_INVALID') {
    return 'TLS certificate hostname does not match the target domain.';
  }
  if (code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
    return 'TLS certificate chain is incomplete or untrusted.';
  }
  if (code === 'ECONNREFUSED') return 'Connection refused on target port.';
  if (code === 'ECONNRESET') return 'Connection reset by peer during TLS handshake.';
  if (code === 'ETIMEDOUT') return 'TLS handshake timed out.';
  return code ? `TLS handshake failed (${code}).` : 'TLS handshake failed.';
}

function isHybridMlKemGroup(group: string | undefined): boolean {
  if (!group) return false;
  const upper = group.toUpperCase();
  return upper.includes('MLKEM') || upper.includes('KYBER');
}

export async function probeTls(
  target: ValidatedTarget,
  timeoutMs = 6000
): Promise<TlsProbeResult> {
  // Probe A: Hybrid PQC TLS 1.3 (X25519MLKEM768)
  const hybridProbe = await runSingleHandshake(target, {
    ecdhCurve: 'X25519MLKEM768',
    minVersion: 'TLSv1.3',
    timeoutMs,
  });

  // Probe B: Classical baseline (X25519 / P-256)
  const classicalProbe = await runSingleHandshake(target, {
    ecdhCurve: 'X25519:P-256:P-384',
    minVersion: 'TLSv1.2',
    timeoutMs,
  });

  // If hybrid strict failed, run a preference-list probe to test middlebox tolerance
  // of a large ML-KEM ClientHello even when the server selects classical X25519.
  let hybridOfferedProbe: SingleHandshakeResult | null = null;
  if (!hybridProbe.ok && classicalProbe.ok) {
    hybridOfferedProbe = await runSingleHandshake(target, {
      ecdhCurve: 'X25519MLKEM768:X25519',
      minVersion: 'TLSv1.2',
      timeoutMs,
    });
  }

  const primarySuccess = hybridProbe.ok
    ? hybridProbe
    : hybridOfferedProbe?.ok
      ? hybridOfferedProbe
      : classicalProbe.ok
        ? classicalProbe
        : null;

  if (!primarySuccess) {
    return {
      reachable: false,
      resolvedIp: target.resolvedIp,
      supportsHybridMlKem: false,
      fragmentationRisk: 'unknown',
      fragmentationNote:
        'Endpoint could not complete a verified TLS handshake.',
      certificateChain: [],
      totalCertChainBytes: 0,
      error:
        classicalProbe.errorMessage ??
        hybridProbe.errorMessage ??
        'TLS handshake failed.',
    };
  }

  const supportsHybridMlKem =
    isHybridMlKemGroup(hybridProbe.negotiatedGroup) ||
    isHybridMlKemGroup(hybridOfferedProbe?.negotiatedGroup);

  const hybridHandshakeMs = hybridProbe.ok
    ? hybridProbe.durationMs
    : hybridOfferedProbe?.ok
      ? hybridOfferedProbe.durationMs
      : undefined;
  const classicalHandshakeMs = classicalProbe.ok
    ? classicalProbe.durationMs
    : undefined;

  let fragmentationRisk: RiskLevel = 'low';
  let fragmentationNote =
    'TLS ClientHello with hybrid ML-KEM key share completed cleanly without middlebox drops.';

  if (supportsHybridMlKem) {
    const deltaMs =
      hybridHandshakeMs !== undefined && classicalHandshakeMs !== undefined
        ? hybridHandshakeMs - classicalHandshakeMs
        : 0;

    if (primarySuccess.totalCertChainBytes > 12_000) {
      fragmentationRisk = 'medium';
      fragmentationNote = `Hybrid ML-KEM negotiated cleanly, but the certificate chain is already ${primarySuccess.totalCertChainBytes.toLocaleString()} bytes (close to 15 KB PQC chain limits).`;
    } else if (deltaMs > 400) {
      fragmentationRisk = 'medium';
      fragmentationNote = `Hybrid ML-KEM succeeded but added +${deltaMs} ms over classical X25519, indicating potential TCP packet fragmentation overhead.`;
    }
  } else {
    // Server did not negotiate ML-KEM. Check if offering ML-KEM caused a timeout/reset!
    const middleboxDrop =
      (hybridOfferedProbe &&
        !hybridOfferedProbe.ok &&
        (hybridOfferedProbe.timedOut ||
          hybridOfferedProbe.errorCode === 'ECONNRESET')) ||
      (hybridProbe.timedOut && classicalProbe.ok);

    if (middleboxDrop) {
      fragmentationRisk = 'high';
      fragmentationNote =
        'Classical TLS succeeded, but offering a hybrid ML-KEM ClientHello (~1.2 KB) timed out or reset. A firewall, load balancer, or DPI middlebox is likely dropping fragmented ClientHello packets.';
    } else {
      fragmentationRisk = 'medium';
      fragmentationNote =
        'Endpoint gracefully fell back to classical TLS when ML-KEM was offered, but does not yet negotiate hybrid post-quantum key exchange.';
    }
  }

  return {
    reachable: true,
    resolvedIp: target.resolvedIp,
    protocol: primarySuccess.protocol,
    cipher: primarySuccess.cipher,
    supportsHybridMlKem,
    negotiatedGroup: primarySuccess.negotiatedGroup,
    hybridHandshakeMs,
    classicalHandshakeMs,
    fragmentationRisk,
    fragmentationNote,
    certificateChain: primarySuccess.certificateChain,
    totalCertChainBytes: primarySuccess.totalCertChainBytes,
  };
}
