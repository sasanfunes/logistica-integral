import { z } from '@li/shared';

/**
 * Objective profile (SPEC §6.6). The same problem is solved with different weights.
 * H0b uses only `min_cost`; `max_punctuality` and `min_change` arrive with replanning (H9).
 */
export const objectiveProfileSchema = z.object({
  name: z.enum(['min_cost', 'max_punctuality', 'min_change']),
  /** Multiplies every shipment's unserved penalty (higher = serve more, even at higher cost). */
  unservedPenaltyMultiplier: z.number().positive(),
});
export type ObjectiveProfile = z.infer<typeof objectiveProfileSchema>;
