'use client';

import Link from 'next/link';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LogoIcon } from '@/components/ui/LogoIcon';
import { Loader2, Award, Star, ArrowLeft, TrendingUp } from 'lucide-react';
import { useMyLoyalty } from '@/hooks/useMyLoyalty';
import {
  POINTS_PER_GHS,
  REDEMPTION_RATE_GHS_PER_POINT,
  TIER_MULTIPLIERS,
  TIER_THRESHOLDS,
  type LoyaltyTier,
} from '@/lib/loyalty';

/**
 * Tier presentation. The descriptions state only what the platform
 * actually does today — a bonus points multiplier. (An earlier version
 * of this file also promised "Free additional driver" and "Dedicated
 * support line" for GOLD; neither exists anywhere in the codebase, so
 * the promises were removed rather than left standing.)
 */
const TIER_CONFIG: Record<string, { color: string; icon: string; description: string }> = {
  BRONZE: {
    color: 'from-amber-600 to-amber-800',
    icon: '🥉',
    description: 'Welcome tier — earn points on every completed rental',
  },
  SILVER: {
    color: 'from-slate-400 to-slate-600',
    icon: '🥈',
    description: `${(TIER_MULTIPLIERS.SILVER - 1) * 100}% bonus points on rentals`,
  },
  GOLD: {
    color: 'from-yellow-400 to-amber-600',
    icon: '🥇',
    description: `${(TIER_MULTIPLIERS.GOLD - 1) * 100}% bonus points on rentals`,
  },
};

const REASON_LABELS: Record<string, string> = {
  RENTAL_COMPLETED: 'Rental completed',
  BONUS_POINTS: 'Bonus points',
  MANUAL_ADJUSTMENT: 'Manual adjustment',
  REFERRAL_BONUS: 'Referral bonus',
  BIRTHDAY_BONUS: 'Birthday bonus',
  PROMOTION: 'Promotion',
};

const LoyaltyPage = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');
  const { data, isLoading, error, refetch } = useMyLoyalty();

  if (isLoading) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col items-center px-4 py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-4 text-muted-foreground">Loading your loyalty account...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-3xl flex-col items-center px-4 py-12">
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center">
          <p className="text-destructive">
            {error instanceof Error ? error.message : 'Could not load loyalty account'}
          </p>
          <Button onClick={() => refetch()} className="mt-4">
            Try again
          </Button>
        </div>
      </main>
    );
  }

  const { loyalty, history, total, page, pageSize } = data!;
  const tierConfig = TIER_CONFIG[loyalty.tier] || TIER_CONFIG.BRONZE;

  let nextTier: LoyaltyTier | null = null;
  if (loyalty.tier === 'BRONZE') {
    nextTier = 'SILVER';
  } else if (loyalty.tier === 'SILVER') {
    nextTier = 'GOLD';
  }
  // Thresholds come from lib/loyalty so the progress bar and the tier
  // definition can never drift apart.
  const currentTierThreshold = TIER_THRESHOLDS[loyalty.tier as LoyaltyTier] ?? 0;
  const pointsToNextTier = nextTier ? TIER_THRESHOLDS[nextTier] - loyalty.pointsBalance : 0;
  const progressPercent =
    nextTier && pointsToNextTier > 0
      ? Math.max(
          0,
          Math.min(
            100,
            ((loyalty.pointsBalance - currentTierThreshold) /
              (TIER_THRESHOLDS[nextTier] - currentTierThreshold)) *
              100,
          ),
        )
      : 0;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      {/* Header */}
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/15 via-primary/5 to-card border border-primary/20 p-8 shadow-sm text-center">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-primary/20 text-primary shadow-xs">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              CIT Rewards & Loyalty
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground max-w-md mx-auto">
              Earn points on every kilometre, climb membership tiers for exclusive multipliers, and
              redeem discounts on your next rental.
            </p>
          </div>
        </div>
      </header>

      {/* Tier Card */}
      <Card className={`relative overflow-hidden border-2 ${tierConfig.color}`}>
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent" />
        <CardContent className="relative flex flex-col items-center gap-4 p-8 text-center">
          <span className="text-6xl">{tierConfig.icon}</span>
          <div>
            <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              {loyalty.tier} Member
            </p>
            <h2 className="font-display text-4xl font-bold text-foreground">
              {loyalty.pointsBalance.toLocaleString()}
            </h2>
            <p className="text-sm text-muted-foreground">Points balance</p>
          </div>
          <p className="text-sm text-muted-foreground max-w-md">{tierConfig.description}</p>

          {nextTier && pointsToNextTier > 0 && (
            <div className="w-full max-w-xs">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted-foreground">Progress to {nextTier}</span>
                <span className="font-medium">
                  {pointsToNextTier.toLocaleString()} points to go
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg bg-muted p-1">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'overview'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <span className="flex items-center justify-center gap-1">
            <Award className="h-4 w-4" />
            Overview
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'history'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <span className="flex items-center justify-center gap-1">
            <Star className="h-4 w-4" />
            History
          </span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Earn Rules */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                How to earn points
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Star className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium">Complete a rental</p>
                  <p className="text-sm text-muted-foreground">
                    Earn 1 point per GHS {1 / POINTS_PER_GHS} spent on rentals (excluding deposit)
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium">Tier bonuses</p>
                  <p className="text-sm text-muted-foreground">
                    SILVER: +{(TIER_MULTIPLIERS.SILVER - 1) * 100}% bonus points · GOLD: +
                    {(TIER_MULTIPLIERS.GOLD - 1) * 100}% bonus points on every rental
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium">Special promotions</p>
                  <p className="text-sm text-muted-foreground">
                    Birthday bonuses, referral rewards, and seasonal promotions
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Redeem Info */}
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-primary">
                <Award className="h-5 w-5" />
                Redeem your points
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                Points can be redeemed for rental discounts at checkout. Redemption rates:
              </p>
              <ul className="space-y-2 pl-4 list-disc">
                {[1000, 5000, 10000].map((pts) => (
                  <li key={pts} className="flex items-center justify-between">
                    <span>{pts.toLocaleString()} points</span>
                    <span className="font-medium text-primary">
                      GHS {(pts * REDEMPTION_RATE_GHS_PER_POINT).toLocaleString()} discount
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                Select &apos;Use points&apos; at checkout on your next booking. Points never expire
                while your account is active.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'history' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Star className="h-5 w-5" />
              Points History
            </CardTitle>
            <span className="text-sm text-muted-foreground">
              {total} {total === 1 ? 'entry' : 'entries'}
            </span>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <div className="py-12 text-center">
                <Star className="h-12 w-12 mx-auto text-muted-foreground/30" />
                <p className="mt-4 font-medium">No points activity yet</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Points are earned when a rental is completed and the vehicle is checked back in.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {history.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-card p-4"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                          entry.points >= 0
                            ? 'bg-green-100 text-green-600'
                            : 'bg-red-100 text-red-600'
                        }`}
                      >
                        {entry.points >= 0 ? (
                          <Star className="h-5 w-5" />
                        ) : (
                          <Star className="h-5 w-5" style={{ transform: 'rotate(180deg)' }} />
                        )}
                      </div>
                      <div>
                        <p className="font-medium capitalize">
                          {REASON_LABELS[entry.reason] || entry.reason}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(entry.createdAt).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono font-semibold ${entry.points >= 0 ? 'text-green-600' : 'text-red-600'}`}
                    >
                      {entry.points >= 0 ? '+' : ''}
                      {entry.points.toLocaleString()} pts
                    </span>
                  </div>
                ))}

                {/* Pagination */}
                {total > pageSize && (
                  <div className="mt-6 flex items-center justify-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => {
                        const newPage = page - 1;
                        refetch();
                        window.history.replaceState(null, '', `?page=${newPage}`);
                      }}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Page {page} of {Math.ceil(total / pageSize)}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= Math.ceil(total / pageSize)}
                      onClick={() => {
                        const newPage = page + 1;
                        refetch();
                        window.history.replaceState(null, '', `?page=${newPage}`);
                      }}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </main>
  );
};

export default LoyaltyPage;
