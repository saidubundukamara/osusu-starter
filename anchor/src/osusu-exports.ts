// Here we export some useful types and functions for interacting with the Anchor program.
import { AnchorProvider, Program } from '@coral-xyz/anchor'
import { Cluster, PublicKey } from '@solana/web3.js'
import OsusuIDL from '../target/idl/osusu.json'
import type { Osusu } from '../target/types/osusu'

// Re-export the generated IDL and type
export { Osusu, OsusuIDL }

// The programId is imported from the program IDL.
export const OSUSU_PROGRAM_ID = new PublicKey(OsusuIDL.address)

// This is a helper function to get the Osusu Anchor program.
export function getOsusuProgram(provider: AnchorProvider, address?: PublicKey): Program<Osusu> {
  return new Program({ ...OsusuIDL, address: address ? address.toBase58() : OsusuIDL.address } as Osusu, provider)
}

// This is a helper function to get the program ID for the Osusu program depending on the cluster.
export function getOsusuProgramId(cluster: Cluster) {
  switch (cluster) {
    case 'devnet':
    case 'testnet':
    case 'mainnet-beta':
    default:
      // Use the same program ID from the IDL for all clusters
      return OSUSU_PROGRAM_ID
  }
}
