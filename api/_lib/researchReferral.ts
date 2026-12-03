export type ReferralStatus = 'referred' | 'seen' | 'consented' | 'declined' | 'withdrawn' | 'cancelled';
export type ResearchConsentAction = 'seen' | 'consent' | 'decline' | 'withdraw';

/**
 * Pure state machine for patient actions on a research referral.
 * Returns the next status if the transition is allowed, or null if disallowed.
 */
export function nextReferralStatus(current: ReferralStatus, action: ResearchConsentAction): ReferralStatus | null {
  if (action === 'seen' && current === 'referred') return 'seen';
  if (action === 'consent' && (current === 'referred' || current === 'seen')) return 'consented';
  if (action === 'decline' && (current === 'referred' || current === 'seen')) return 'declined';
  if (action === 'withdraw' && current === 'consented') return 'withdrawn';
  return null;
}
