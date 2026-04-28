/**
 * Oracle relayer — reads pending rows from `oracle_queue` in Supabase,
 * signs the message with ORACLE_PRIVATE_KEY, and submits the matching
 * on-chain instruction (update_momentum or resolve_challenge).
 *
 * Run as a long-lived worker (e.g. on Fly.io / Railway / a cron job):
 *   pnpm tsx scripts/relay-momentum.ts
 *
 * Environment:
 *   ANTHROPIC_API_KEY              — only used by score-creator route
 *   ORACLE_PRIVATE_KEY             — 64-byte JSON array (Solana keypair)
 *   NEXT_PUBLIC_SOLANA_RPC         — Helius / devnet RPC
 *   NEXT_PUBLIC_PROGRAM_ID         — deployed program ID
 *   SUPABASE_SERVICE_ROLE_KEY      — for queue read/write
 *   NEXT_PUBLIC_SUPABASE_URL       — Supabase project URL
 *
 * The relayer marks rows `sent` on success, `failed` after 5 attempts.
 */

import { createClient } from "@supabase/supabase-js";
import {
  Connection,
  Ed25519Program,
  Keypair,
  PublicKey,
  sendAndConfirmTransaction,
  Transaction,
} from "@solana/web3.js";
import nacl from "tweetnacl";
import { createHash } from "crypto";
import { AnchorProvider, Program, Wallet, Idl, BN } from "@coral-xyz/anchor";

// ---- env ------------------------------------------------------------

const RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";
const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID ||
    "PumpMe1111111111111111111111111111111111111"
);
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const ORACLE_KEY_RAW = process.env.ORACLE_PRIVATE_KEY!;
const POLL_MS = Number(process.env.RELAYER_POLL_MS ?? 10_000);
const MAX_ATTEMPTS = 5;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error("Supabase env not set");
}
if (!ORACLE_KEY_RAW) {
  throw new Error("ORACLE_PRIVATE_KEY not set");
}

// ---- clients --------------------------------------------------------

const oracleSecret = new Uint8Array(JSON.parse(ORACLE_KEY_RAW));
const oracleKp = Keypair.fromSecretKey(oracleSecret);
const oraclePub = oracleKp.publicKey.toBytes();

const conn = new Connection(RPC, "confirmed");
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false },
});

let idl: Idl | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  idl = require("../lib/idl/pump_me.json") as Idl;
} catch {
  console.warn("[relayer] no IDL — instructions will be skipped until anchor build runs");
}

const provider = new AnchorProvider(conn, new Wallet(oracleKp), {
  commitment: "confirmed",
});
const program = idl ? new Program(idl, provider) : null;

// ---- message builders ----------------------------------------------

function buildMomentumMsg(profile: PublicKey, score: number): Uint8Array {
  const buf = Buffer.concat([
    Buffer.from("momentum"),
    profile.toBuffer(),
    Buffer.from([Math.max(0, Math.min(100, Math.floor(score)))]),
  ]);
  return new Uint8Array(createHash("sha256").update(buf).digest());
}

function buildResolveMsg(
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

function deriveProfilePda(handle: string): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("profile"), Buffer.from(handle)],
    PROGRAM_ID
  )[0];
}

function deriveBondingCurvePda(profile: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("curve"), profile.toBuffer()],
    PROGRAM_ID
  )[0];
}

// ---- queue handlers ------------------------------------------------

async function handleMomentum(row: QueueRow): Promise<string> {
  if (!program) throw new Error("IDL missing");
  const { data: creator } = await supabase
    .from("creators")
    .select("handle")
    .eq("id", row.creator_id!)
    .single();
  if (!creator?.handle) throw new Error("creator handle missing");

  const profile = deriveProfilePda(creator.handle);
  const msg = buildMomentumMsg(profile, row.score!);
  const sig = nacl.sign.detached(msg, oracleSecret);

  // Pre-instruction: ed25519 sig verify
  const ed25519Ix = Ed25519Program.createInstructionWithPublicKey({
    publicKey: oraclePub,
    message: msg,
    signature: sig,
  });

  // @ts-ignore — IDL methods typed dynamically
  const ix = await program.methods
    .updateMomentum(row.score!, Array.from(sig))
    .accounts({
      authority: oracleKp.publicKey,
      profile,
    })
    .instruction();

  const tx = new Transaction().add(ed25519Ix, ix);
  return sendAndConfirmTransaction(conn, tx, [oracleKp]);
}

async function handleResolve(row: QueueRow): Promise<string> {
  if (!program) throw new Error("IDL missing");
  const { data: ch } = await supabase
    .from("challenges")
    .select("id, on_chain_id, creator_id, creators(handle)")
    .eq("id", row.challenge_id!)
    .single();
  // @ts-ignore — supabase typed loosely
  const handle = ch?.creators?.handle;
  if (!handle) throw new Error("challenge creator handle missing");
  const profile = deriveProfilePda(handle);
  const bondingCurve = deriveBondingCurvePda(profile);

  // Derive the on-chain challenge PDA from on_chain_id (u64).
  const idBuf = Buffer.alloc(8);
  // @ts-ignore — supabase typed loosely
  idBuf.writeBigUInt64LE(BigInt(ch.on_chain_id ?? 0));
  const challenge = PublicKey.findProgramAddressSync(
    [Buffer.from("challenge"), profile.toBuffer(), idBuf],
    PROGRAM_ID
  )[0];

  const msg = buildResolveMsg(challenge, !!row.completed, row.confidence ?? 0);
  const sig = nacl.sign.detached(msg, oracleSecret);
  const ed25519Ix = Ed25519Program.createInstructionWithPublicKey({
    publicKey: oraclePub,
    message: msg,
    signature: sig,
  });

  // @ts-ignore — IDL methods typed dynamically
  const ix = await program.methods
    .resolveChallenge(!!row.completed, row.confidence ?? 0, Array.from(sig))
    .accounts({
      authority: oracleKp.publicKey,
      challenge,
      profile,
      bondingCurve,
    })
    .instruction();

  const tx = new Transaction().add(ed25519Ix, ix);
  return sendAndConfirmTransaction(conn, tx, [oracleKp]);
}

// ---- main loop -----------------------------------------------------

interface QueueRow {
  id: string;
  type: "momentum" | "challenge_resolution";
  creator_id: string | null;
  challenge_id: string | null;
  score: number | null;
  completed: boolean | null;
  confidence: number | null;
  attempts: number;
  status: string;
}

async function tick(): Promise<void> {
  const { data: rows, error } = await supabase
    .from("oracle_queue")
    .select("*")
    .eq("status", "pending")
    .lt("attempts", MAX_ATTEMPTS)
    .order("created_at", { ascending: true })
    .limit(10);

  if (error) {
    console.error("[relayer] queue read", error.message);
    return;
  }
  if (!rows?.length) return;

  for (const row of rows as QueueRow[]) {
    try {
      const sig =
        row.type === "momentum"
          ? await handleMomentum(row)
          : await handleResolve(row);
      await supabase
        .from("oracle_queue")
        .update({ status: "sent", tx_signature: sig })
        .eq("id", row.id);
      console.log(`[relayer] ${row.type} → ${sig.slice(0, 16)}…`);
    } catch (e: any) {
      const attempts = (row.attempts ?? 0) + 1;
      await supabase
        .from("oracle_queue")
        .update({
          attempts,
          status: attempts >= MAX_ATTEMPTS ? "failed" : "pending",
          last_error: e.message ?? String(e),
        })
        .eq("id", row.id);
      console.error(`[relayer] ${row.type} fail (#${attempts})`, e.message ?? e);
    }
  }
}

async function main(): Promise<void> {
  console.log(
    `[relayer] starting — program=${PROGRAM_ID.toBase58()} oracle=${oracleKp.publicKey.toBase58()}`
  );
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      await tick();
    } catch (e: any) {
      console.error("[relayer] tick err", e.message ?? e);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

export { tick, handleMomentum, handleResolve };
