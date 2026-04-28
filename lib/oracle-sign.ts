/**
 * Oracle signing — Ed25519 over deterministic message payloads that the
 * on-chain program verifies via the ed25519 sig-verify program.
 *
 * Message formats (must match programs/pump_me/programs/pump_me/src/lib.rs):
 *   resolve:  SHA256("resolve\0" || challenge_pubkey(32) || completed_byte(1) || confidence_byte(1))
 *   momentum: SHA256("momentum"   || profile_pubkey(32)   || score_byte(1))
 */

import nacl from "tweetnacl";
import { PublicKey } from "@solana/web3.js";
import { createHash } from "crypto";

function loadOracleKey(): Uint8Array {
  const raw = process.env.ORACLE_PRIVATE_KEY;
  if (!raw) throw new Error("ORACLE_PRIVATE_KEY not set");
  // Expect a 64-byte JSON array (Solana wallet format)
  const arr = JSON.parse(raw);
  if (!Array.isArray(arr) || arr.length !== 64) {
    throw new Error("ORACLE_PRIVATE_KEY must be a 64-byte JSON array");
  }
  return new Uint8Array(arr);
}

export function buildResolveMsg(
  challenge: PublicKey,
  completed: boolean,
  confidence: number
): Uint8Array {
  const buf = Buffer.concat([
    Buffer.from("resolve\0"),
    challenge.toBuffer(),
    Buffer.from([completed ? 1 : 0]),
    Buffer.from([Math.max(0, Math.min(100, Math.floor(confidence)))]),
  ]);
  return new Uint8Array(createHash("sha256").update(buf).digest());
}

export function buildMomentumMsg(
  profile: PublicKey,
  score: number
): Uint8Array {
  const buf = Buffer.concat([
    Buffer.from("momentum"),
    profile.toBuffer(),
    Buffer.from([Math.max(0, Math.min(100, Math.floor(score)))]),
  ]);
  return new Uint8Array(createHash("sha256").update(buf).digest());
}

export function signMsg(msg: Uint8Array): Uint8Array {
  const key = loadOracleKey();
  return nacl.sign.detached(msg, key);
}

export function oraclePublicKey(): Uint8Array {
  const key = loadOracleKey();
  // Last 32 bytes of a 64-byte ed25519 secret key are the public key.
  return key.slice(32);
}
