'use client'

import { getOsusuProgram, getOsusuProgramId } from '@project/anchor'
import { useConnection, useWallet } from '@solana/wallet-adapter-react'
import { Cluster, Keypair, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useCluster } from '../cluster/cluster-data-access'
import { useAnchorProvider } from '../solana/solana-provider'
import { useTransactionToast } from '../use-transaction-toast'
import { toast } from 'sonner'
import { BN } from '@coral-xyz/anchor'

// Helper function to derive group vault PDA
export function getGroupVaultPda(groupPublicKey: PublicKey, programId: PublicKey): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [Buffer.from('vault'), groupPublicKey.toBuffer()],
    programId
  )
}

// Helper functions for SOL/Lamports conversion
export function solToLamports(sol: number): number {
  return Math.floor(sol * LAMPORTS_PER_SOL)
}

export function lamportsToSol(lamports: number): number {
  return lamports / LAMPORTS_PER_SOL
}

export function useOsusuProgram() {
  const { connection } = useConnection()
  const { cluster } = useCluster()
  const { publicKey } = useWallet()
  const transactionToast = useTransactionToast()
  const provider = useAnchorProvider()
  const queryClient = useQueryClient()
  const programId = useMemo(() => getOsusuProgramId(cluster.network as Cluster), [cluster])
  const program = useMemo(() => getOsusuProgram(provider, programId), [provider, programId])

  const getProgramAccount = useQuery({
    queryKey: ['get-program-account', { cluster }],
    queryFn: () => connection.getParsedAccountInfo(programId),
  })

  // Initialize a new Osusu group
  const initializeGroup = useMutation({
    mutationKey: ['osusu', 'initialize-group', { cluster }],
    mutationFn: async ({ members, contributionAmountSol }: { members: string[], contributionAmountSol: number }) => {
      if (!publicKey) throw new Error('Wallet not connected')
      
      const memberPubkeys = members.map(m => new PublicKey(m))
      const contributionAmount = new BN(solToLamports(contributionAmountSol))
      const groupKeypair = Keypair.generate()

      const signature = await program.methods
        .initializeGroup(memberPubkeys, contributionAmount)
        .accounts({
          group: groupKeypair.publicKey,
          authority: publicKey,
        })
        .signers([groupKeypair])
        .rpc()

      return { signature, groupAddress: groupKeypair.publicKey.toString() }
    },
    onSuccess: ({ signature, groupAddress }) => {
      transactionToast(signature)
      toast.success(`Group created: ${groupAddress.slice(0, 8)}...`)
      queryClient.invalidateQueries({ queryKey: ['osusu', 'groups'] })
    },
    onError: (error) => {
      toast.error(`Failed to create group: ${error.message}`)
    },
  })

  // Contribute to a group
  const contribute = useMutation({
    mutationKey: ['osusu', 'contribute', { cluster }],
    mutationFn: async ({ groupAddress }: { groupAddress: string }) => {
      if (!publicKey) throw new Error('Wallet not connected')

      const groupPubkey = new PublicKey(groupAddress)

      const signature = await program.methods
        .contribute()
        .accounts({
          member: publicKey,
          group: groupPubkey,
        })
        .rpc()

      return signature
    },
    onSuccess: (signature, variables) => {
      transactionToast(signature)
      toast.success('Contribution successful!')
      queryClient.invalidateQueries({ queryKey: ['osusu', 'group', variables.groupAddress] })
      queryClient.invalidateQueries({ queryKey: ['osusu', 'groups'] })
    },
    onError: (error) => {
      toast.error(`Failed to contribute: ${error.message}`)
    },
  })

  // Trigger payout
  const payout = useMutation({
    mutationKey: ['osusu', 'payout', { cluster }],
    mutationFn: async ({ groupAddress, recipientAddress }: { groupAddress: string, recipientAddress: string }) => {
      if (!publicKey) throw new Error('Wallet not connected')

      const groupPubkey = new PublicKey(groupAddress)
      const recipientPubkey = new PublicKey(recipientAddress)

      const signature = await program.methods
        .payout()
        .accounts({
          group: groupPubkey,
          recipient: recipientPubkey,
          authority: publicKey,
        })
        .rpc()

      return signature
    },
    onSuccess: (signature, variables) => {
      transactionToast(signature)
      toast.success(`Payout sent to ${variables.recipientAddress.slice(0, 8)}...`)
      queryClient.invalidateQueries({ queryKey: ['osusu', 'group', variables.groupAddress] })
      queryClient.invalidateQueries({ queryKey: ['osusu', 'groups'] })
    },
    onError: (error) => {
      toast.error(`Failed to payout: ${error.message}`)
    },
  })

  return {
    program,
    programId,
    getProgramAccount,
    initializeGroup,
    contribute,
    payout,
  }
}

// Hook to fetch a specific group's details
export function useOsusuGroup(groupAddress: string | null) {
  const { program } = useOsusuProgram()
  const { cluster } = useCluster()

  return useQuery({
    queryKey: ['osusu', 'group', groupAddress, { cluster }],
    queryFn: async () => {
      if (!groupAddress) return null
      const groupPubkey = new PublicKey(groupAddress)
      const groupAccount = await program.account.osusuGroup.fetch(groupPubkey)
      return {
        address: groupAddress,
        ...groupAccount,
      }
    },
    enabled: !!groupAddress,
  })
}

// Hook to fetch all Osusu groups
export function useOsusuGroups() {
  const { program } = useOsusuProgram()
  const { cluster } = useCluster()

  return useQuery({
    queryKey: ['osusu', 'groups', { cluster }],
    queryFn: async () => {
      const groups = await program.account.osusuGroup.all()
      return groups.map(g => ({
        address: g.publicKey.toString(),
        ...g.account,
      }))
    },
  })
}

// Hook to fetch groups where user is a member or authority
export function useMemberGroups(memberAddress: string | null) {
  const { program } = useOsusuProgram()
  const { cluster } = useCluster()

  return useQuery({
    queryKey: ['osusu', 'member-groups', memberAddress, { cluster }],
    queryFn: async () => {
      if (!memberAddress) return []
      const allGroups = await program.account.osusuGroup.all()
      
      return allGroups
        .filter(g => 
          // Include if user is a member OR the authority
          g.account.members.some(m => m.toString() === memberAddress) ||
          g.account.authority.toString() === memberAddress
        )
        .map(g => ({
          address: g.publicKey.toString(),
          ...g.account,
        }))
    },
    enabled: !!memberAddress,
  })
}
