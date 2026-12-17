/**
 * Package tiers by service charge.
 * Low tier (service_charge <= 150) keeps 31 days of history and has no monthly report.
 */
export const LOW_TIER_MAX_CHARGE = 150;

export const MONTHLY_NOT_AVAILABLE_MSG =
  "Monthly report is not available for this vehicle's package.";

export function isLowTier(device: { service_charge?: number | null } | null | undefined): boolean {
  return Number(device?.service_charge ?? 0) <= LOW_TIER_MAX_CHARGE;
}
