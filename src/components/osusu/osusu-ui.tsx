'use client'

import { useState, useEffect } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'
import { PublicKey } from '@solana/web3.js'
import { useOsusuProgram, useOsusuGroup, lamportsToSol, getGroupVaultPda } from './osusu-data-access'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ExplorerLink } from '../cluster/cluster-ui'
import { ellipsify } from '@/lib/utils'
import { useConnection } from '@solana/wallet-adapter-react'

export function InitializeGroupForm() {
  const { initializeGroup } = useOsusuProgram()
  const { publicKey } = useWallet()
  const [members, setMembers] = useState<string[]>([''])
  const [contributionAmount, setContributionAmount] = useState('1')

  // Auto-populate first field with user's wallet
  useEffect(() => {
    if (publicKey && members.length === 1 && members[0] === '') {
      setMembers([publicKey.toString()])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicKey])

  const addMemberField = () => {
    setMembers([...members, ''])
  }

  const removeMemberField = (index: number) => {
    setMembers(members.filter((_, i) => i !== index))
  }

  const updateMember = (index: number, value: string) => {
    const updated = [...members]
    updated[index] = value
    setMembers(updated)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const validMembers = members.filter(m => m.trim() !== '')
    
    if (validMembers.length < 2) {
      alert('Need at least 2 members')
      return
    }

    try {
      validMembers.forEach(m => new PublicKey(m))
    } catch {
      alert('Invalid wallet address')
      return
    }

    const amount = parseFloat(contributionAmount)
    if (isNaN(amount) || amount <= 0) {
      alert('Invalid contribution amount')
      return
    }

    await initializeGroup.mutateAsync({
      members: validMembers,
      contributionAmountSol: amount,
    })

    // Reset form with user's wallet pre-filled
    setMembers([publicKey?.toString() || ''])
    setContributionAmount('1')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create New Osusu Group</CardTitle>
        <CardDescription>Set up a rotating savings pool with your friends</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Member Wallet Addresses</Label>
            <p className="text-sm text-muted-foreground">
              Your wallet is automatically added. Add other members&apos; wallet addresses below. You can remove yourself if you only want to be the authority.
            </p>
            {members.map((member, index) => {
              const isUserWallet = publicKey && member === publicKey.toString()
              return (
                <div key={index} className="flex gap-2">
                  <div className="flex-1 relative">
                    <Input
                      placeholder="Wallet address"
                      value={member}
                      onChange={(e) => updateMember(index, e.target.value)}
                      className="flex-1"
                    />
                    {isUserWallet && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs bg-primary text-primary-foreground px-2 py-1 rounded">
                        You
                      </span>
                    )}
                  </div>
                  {members.length > 1 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => removeMemberField(index)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              )
            })}
            <Button type="button" variant="outline" onClick={addMemberField} className="w-full">
              Add Member
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="contribution">Contribution Amount (SOL per cycle)</Label>
            <Input
              id="contribution"
              type="number"
              step="0.01"
              min="0.01"
              value={contributionAmount}
              onChange={(e) => setContributionAmount(e.target.value)}
              placeholder="1.0"
            />
            <p className="text-sm text-muted-foreground">
              Each member will contribute this amount per cycle
            </p>
          </div>

          <Button type="submit" disabled={initializeGroup.isPending} className="w-full">
            {initializeGroup.isPending ? 'Creating Group...' : 'Create Group'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export function ContributeButton({ groupAddress }: { groupAddress: string }) {
  const { contribute } = useOsusuProgram()
  const { data: group } = useOsusuGroup(groupAddress)
  const { publicKey } = useWallet()

  if (!group || !publicKey) return null

  const isMember = group.members.some(m => m.toString() === publicKey.toString())
  if (!isMember) return null

  const contributionAmountSol = lamportsToSol(group.contributionAmount.toNumber())

  return (
    <Button
      onClick={() => contribute.mutateAsync({ groupAddress })}
      disabled={contribute.isPending}
    >
      {contribute.isPending ? 'Contributing...' : `Contribute ${contributionAmountSol} SOL`}
    </Button>
  )
}

export function PayoutButton({ groupAddress }: { groupAddress: string }) {
  const { payout } = useOsusuProgram()
  const { data: group } = useOsusuGroup(groupAddress)
  const { publicKey } = useWallet()

  if (!group || !publicKey) return null

  const isAuthority = group.authority.toString() === publicKey.toString()
  if (!isAuthority) return null

  const nextRecipientIndex = group.nextPayoutIndex
  const nextRecipient = group.members[nextRecipientIndex]
  const totalPotSol = lamportsToSol(group.totalContributed.toNumber())

  if (group.totalContributed.toNumber() === 0) {
    return (
      <Button disabled variant="outline">
        No funds to payout
      </Button>
    )
  }

  return (
    <Button
      onClick={() =>
        payout.mutateAsync({
          groupAddress,
          recipientAddress: nextRecipient.toString(),
        })
      }
      disabled={payout.isPending}
    >
      {payout.isPending ? 'Processing...' : `Payout ${totalPotSol} SOL to ${ellipsify(nextRecipient.toString())}`}
    </Button>
  )
}

export function GroupDetails({ groupAddress }: { groupAddress: string }) {
  const { data: group, isLoading } = useOsusuGroup(groupAddress)
  const { publicKey } = useWallet()
  const { connection } = useConnection()
  const { programId } = useOsusuProgram()
  const [vaultBalance, setVaultBalance] = useState<number>(0)

  // Fetch vault balance
  useEffect(() => {
    const [groupVault] = getGroupVaultPda(new PublicKey(groupAddress), programId)
    connection.getBalance(groupVault).then(balance => setVaultBalance(lamportsToSol(balance)))
  }, [groupAddress, programId, connection])

  if (isLoading) {
    return <div className="text-center py-8">Loading group details...</div>
  }

  if (!group) {
    return <div className="text-center py-8">Group not found</div>
  }

  const contributionAmountSol = lamportsToSol(group.contributionAmount.toNumber())
  const totalContributedSol = lamportsToSol(group.totalContributed.toNumber())
  const nextRecipientIndex = group.nextPayoutIndex
  const isAuthority = publicKey?.toString() === group.authority.toString()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Group Details</CardTitle>
        <CardDescription>
          <ExplorerLink path={`account/${groupAddress}`} label={ellipsify(groupAddress)} />
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Contribution per cycle</p>
            <p className="text-2xl font-bold">{contributionAmountSol} SOL</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Total in pot</p>
            <p className="text-2xl font-bold">{totalContributedSol} SOL</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Vault balance</p>
            <p className="text-2xl font-bold">{vaultBalance.toFixed(4)} SOL</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Total members</p>
            <p className="text-2xl font-bold">{group.members.length}</p>
          </div>
        </div>

        <div>
          <h3 className="font-semibold mb-2">Authority</h3>
          <div className="flex items-center gap-2">
            <ExplorerLink path={`account/${group.authority.toString()}`} label={ellipsify(group.authority.toString())} />
            {isAuthority && <span className="text-xs bg-primary text-primary-foreground px-2 py-1 rounded">You</span>}
          </div>
        </div>

        <div>
          <h3 className="font-semibold mb-3">Members & Rotation Order</h3>
          <div className="space-y-2">
            {group.members.map((member, index) => {
              const isNext = index === nextRecipientIndex
              const isYou = publicKey?.toString() === member.toString()
              
              return (
                <div
                  key={member.toString()}
                  className={`flex items-center justify-between p-3 rounded-lg border ${
                    isNext ? 'border-primary bg-primary/5' : 'border-border'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-muted-foreground font-mono">#{index + 1}</span>
                    <ExplorerLink
                      path={`account/${member.toString()}`}
                      label={ellipsify(member.toString())}
                    />
                  </div>
                  <div className="flex gap-2">
                    {isYou && <span className="text-xs bg-secondary px-2 py-1 rounded">You</span>}
                    {isNext && <span className="text-xs bg-primary text-primary-foreground px-2 py-1 rounded">Next Recipient</span>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex gap-3">
          <ContributeButton groupAddress={groupAddress} />
          <PayoutButton groupAddress={groupAddress} />
        </div>
      </CardContent>
    </Card>
  )
}
