import { randomUUID } from 'node:crypto';
import type { CryptoFinding, CycloneDxCbom, CycloneDxComponent } from './types.js';

interface CryptoRule {
  algorithm: string;
  primitive: CryptoFinding['primitive'];
  quantumSafety: CryptoFinding['quantumSafety'];
  nistLevel: number;
  pattern: RegExp;
  note: string;
}

const CRYPTO_RULES: ReadonlyArray<CryptoRule> = [
  // Quantum-Vulnerable Asymmetric Primitives (Shor's algorithm)
  {
    algorithm: 'RS256/RSA-JWT',
    primitive: 'signature',
    quantumSafety: 'quantum-vulnerable',
    nistLevel: 0,
    pattern: /\bRS(?:256|384|512)\b|\bPS(?:256|384|512)\b/,
    note: 'RSA JWT signing is quantum-vulnerable; migrating to ML-DSA-65 grows tokens to ~4.8 KB.',
  },
  {
    algorithm: 'ES256/ECDSA-JWT',
    primitive: 'signature',
    quantumSafety: 'quantum-vulnerable',
    nistLevel: 0,
    pattern: /\bES(?:256|384|512)\b/,
    note: 'ECDSA JWT signing is quantum-vulnerable; plan migration to ML-DSA or opaque session IDs.',
  },
  {
    algorithm: 'RSA',
    primitive: 'pke',
    quantumSafety: 'quantum-vulnerable',
    nistLevel: 0,
    pattern: /\bRSA[-_]?(?:1024|2048|3072|4096)\b|generateKeyPair(?:Sync)?\s*\(\s*['"]rsa['"]|\bRSASSA-PKCS1|\bRSA-OAEP\b/i,
    note: 'RSA asymmetric cryptography is broken by Shor’s algorithm; NIST IR 8547 deprecates by 2030.',
  },
  {
    algorithm: 'ECDSA / ECDH',
    primitive: 'key-agree',
    quantumSafety: 'quantum-vulnerable',
    nistLevel: 0,
    pattern: /\b(?:prime256v1|secp256r1|secp384r1|secp256k1|P-256|P-384)\b|createECDH\s*\(|generateKeyPair(?:Sync)?\s*\(\s*['"]ec['"]/i,
    note: 'Classical elliptic curve keys are vulnerable to quantum discrete-log attacks.',
  },
  {
    algorithm: 'Ed25519 / X25519 (Classical)',
    primitive: 'signature',
    quantumSafety: 'quantum-vulnerable',
    nistLevel: 0,
    pattern: /\b(?:Ed25519|Ed448|EdDSA)\b|generateKeyPair(?:Sync)?\s*\(\s*['"]ed25519['"]/i,
    note: 'Classical Edwards-curve signatures are vulnerable to quantum attacks; migrate to ML-DSA.',
  },
  {
    algorithm: 'Diffie-Hellman (Classic)',
    primitive: 'key-agree',
    quantumSafety: 'quantum-vulnerable',
    nistLevel: 0,
    pattern: /createDiffieHellman\s*\(|\bDHE-RSA\b|\bECDHE-RSA\b/i,
    note: 'Classical Diffie-Hellman key exchange is exposed to Harvest-Now-Decrypt-Later interception.',
  },

  // Quantum-Safe Primitives (Smart Noise Filter: Grover-resistant symmetric/hashes + NIST PQC)
  {
    algorithm: 'ML-KEM / X25519MLKEM768',
    primitive: 'kem',
    quantumSafety: 'quantum-safe',
    nistLevel: 3,
    pattern: /\b(?:X25519MLKEM768|ML-KEM-512|ML-KEM-768|ML-KEM-1024|MLKEM768)\b/i,
    note: 'NIST FIPS 203 post-quantum key encapsulation mechanism.',
  },
  {
    algorithm: 'ML-DSA (FIPS 204)',
    primitive: 'signature',
    quantumSafety: 'quantum-safe',
    nistLevel: 3,
    pattern: /\b(?:ML-DSA-44|ML-DSA-65|ML-DSA-87|SLH-DSA)\b/i,
    note: 'NIST FIPS 204/205 post-quantum digital signature standard.',
  },
  {
    algorithm: 'AES-256-GCM',
    primitive: 'ae',
    quantumSafety: 'quantum-safe',
    nistLevel: 1,
    pattern: /\baes-256-(?:gcm|cbc|ctr)\b|\bAES_256_GCM\b/i,
    note: 'Smart Noise Filter: 256-bit symmetric encryption retains 128-bit post-quantum security.',
  },
  {
    algorithm: 'ChaCha20-Poly1305',
    primitive: 'ae',
    quantumSafety: 'quantum-safe',
    nistLevel: 1,
    pattern: /\bchacha20-poly1305\b|\bCHACHA20_POLY1305\b/i,
    note: 'Smart Noise Filter: 256-bit AEAD cipher is quantum-resistant.',
  },
  {
    algorithm: 'SHA-256 / SHA-384 / SHA-512',
    primitive: 'hash',
    quantumSafety: 'quantum-safe',
    nistLevel: 1,
    pattern: /\b(?:sha256|sha384|sha512|sha-256|sha-384|sha-512|sha3-256|sha3-512)\b/i,
    note: 'Smart Noise Filter: SHA-2/SHA-3 (>=256-bit) hashes are quantum-resistant.',
  },
  {
    algorithm: 'Argon2 / Scrypt',
    primitive: 'kdf',
    quantumSafety: 'quantum-safe',
    nistLevel: 1,
    pattern: /\b(?:argon2id|argon2|scrypt)\b/i,
    note: 'Smart Noise Filter: Memory-hard password KDF is quantum-resistant.',
  },
];

export function scanCodeForCrypto(
  relativeFilePath: string,
  content: string
): CryptoFinding[] {
  const findings: CryptoFinding[] = [];
  const lines = content.split(/\r?\n/);
  const seenPerFile = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (!line || line.length > 2000) continue;

    for (const rule of CRYPTO_RULES) {
      if (rule.pattern.test(line)) {
        const dedupeKey = `${rule.algorithm}:${relativeFilePath}`;
        if (seenPerFile.has(dedupeKey)) continue;
        seenPerFile.add(dedupeKey);

        // Zero source code captured — only algorithm metadata, relative path, and line number
        findings.push({
          algorithm: rule.algorithm,
          primitive: rule.primitive,
          quantumSafety: rule.quantumSafety,
          file: relativeFilePath,
          line: i + 1,
          note: rule.note,
        });
      }
    }
  }

  return findings;
}

export function buildCycloneDxCbom(
  repoName: string,
  findings: CryptoFinding[]
): CycloneDxCbom {
  const grouped = new Map<
    string,
    { finding: CryptoFinding; locations: string[]; nistLevel: number }
  >();

  for (const f of findings) {
    const rule = CRYPTO_RULES.find((r) => r.algorithm === f.algorithm);
    const existing = grouped.get(f.algorithm);
    const loc = `${f.file}:${f.line}`;
    if (existing) {
      if (existing.locations.length < 25) {
        existing.locations.push(loc);
      }
    } else {
      grouped.set(f.algorithm, {
        finding: f,
        locations: [loc],
        nistLevel: rule?.nistLevel ?? (f.quantumSafety === 'quantum-safe' ? 1 : 0),
      });
    }
  }

  const components: CycloneDxComponent[] = Array.from(grouped.values()).map(
    ({ finding, locations, nistLevel }, index) => ({
      type: 'cryptographic-asset',
      'bom-ref': `crypto-${index + 1}-${finding.algorithm
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`,
      name: finding.algorithm,
      cryptoProperties: {
        assetType: finding.primitive === 'protocol' ? 'protocol' : 'algorithm',
        algorithmProperties: {
          primitive: finding.primitive,
          nistQuantumSecurityLevel: nistLevel,
        },
      },
      properties: [
        { name: 'quantumtrust:quantum_safety', value: finding.quantumSafety },
        { name: 'quantumtrust:occurrences', value: String(locations.length) },
        { name: 'quantumtrust:locations', value: locations.join(', ') },
        { name: 'quantumtrust:note', value: finding.note },
      ],
    })
  );

  return {
    bomFormat: 'CycloneDX',
    specVersion: '1.6',
    serialNumber: `urn:uuid:${randomUUID()}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [{ vendor: 'QuantumTrust', name: '@quantumtrust/cli', version: '0.1.0' }],
      component: {
        type: 'application',
        name: repoName,
      },
    },
    components,
  };
}
