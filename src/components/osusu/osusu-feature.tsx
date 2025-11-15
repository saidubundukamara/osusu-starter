'use client'

import { useState } from 'react'
import { useWallet } from '@solana/wallet-adapter-react'
import { ExplorerLink } from '../cluster/cluster-ui'
import { WalletButton } from '../solana/solana-provider'
import { useOsusuProgram, useMemberGroups, lamportsToSol } from './osusu-data-access'
import { InitializeGroupForm, GroupDetails } from './osusu-ui'
import { AppHero } from '../app-hero'
import { ellipsify } from '@/lib/utils'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export default function OsusuFeature() {
  const { publicKey } = useWallet()
  const { programId } = useOsusuProgram()
  const { data: groups, isLoading } = useMemberGroups(publicKey?.toString() || null)
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)

  if (!publicKey) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="hero py-[64px]">
          <div className="hero-content text-center">
            <div className="space-y-4">
              <h1 className="text-5xl font-bold">Osusu</h1>
              <p className="text-xl text-muted-foreground">Rotating Savings Pool on Solana</p>
              <p className="max-w-md">
                Join or create savings groups where members contribute regularly and take turns receiving the pot.
              </p>
              <WalletButton />
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto py-8 space-y-8">
      <AppHero title="Osusu" subtitle="Manage your rotating savings groups">
        <p className="mb-6">
          <ExplorerLink path={`account/${programId}`} label={ellipsify(programId.toString())} />
        </p>
      </AppHero>

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold">Your Groups</h2>
            <Button onClick={() => setShowCreateForm(!showCreateForm)} variant={showCreateForm ? 'outline' : 'default'}>
              {showCreateForm ? 'Cancel' : 'Create New Group'}
            </Button>
          </div>

          {showCreateForm && (
            <div className="animate-in slide-in-from-top">
              <InitializeGroupForm />
            </div>
          )}

          {isLoading ? (
            <Card>
              <CardContent className="py-8 text-center">Loading your groups...</CardContent>
            </Card>
          ) : !groups || groups.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground mb-4">You are not part of any Osusu groups yet.</p>
                <Button onClick={() => setShowCreateForm(true)}>Create Your First Group</Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {groups.map((group) => {
                const contributionSol = lamportsToSol(group.contributionAmount.toNumber())
                const totalSol = lamportsToSol(group.totalContributed.toNumber())
                const isSelected = selectedGroup === group.address

                return (
                  <Card
                    key={group.address}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'ring-2 ring-primary' : 'hover:bg-accent'
                    }`}
                    onClick={() => setSelectedGroup(group.address)}
                  >
                    <CardHeader>
                      <CardTitle className="text-lg">
                        <ExplorerLink path={`account/${group.address}`} label={ellipsify(group.address)} />
                      </CardTitle>
                      <CardDescription>{group.members.length} members</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Contribution</p>
                          <p className="font-semibold">{contributionSol} SOL</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Current Pot</p>
                          <p className="font-semibold">{totalSol} SOL</p>
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2">
                        {group.authority.toString() === publicKey.toString() && (
                          <span className="text-xs bg-primary text-primary-foreground px-2 py-1 rounded">
                            Authority
                          </span>
                        )}
                        {group.members.some(m => m.toString() === publicKey.toString()) && (
                          <span className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded">
                            Member
                          </span>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        <div>
          {selectedGroup ? (
            <GroupDetails groupAddress={selectedGroup} />
          ) : (
            <Card>
              <CardContent className="py-16 text-center text-muted-foreground">
                Select a group to view details
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
