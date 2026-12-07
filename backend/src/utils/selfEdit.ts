import type { ApprovalStatus } from '../types/auth.js';
import { AppError } from './AppError.js';

/**
 * Who may edit their own shop / electrician profile (DECISIONS.md #26):
 *   approved  -> yes
 *   rejected  -> yes, and the edit resubmits it for review (returns true)
 *   pending   -> 403 ACCOUNT_PENDING (wait for the review)
 *   suspended -> 403 ACCOUNT_SUSPENDED
 */
export function checkSelfEdit(status: ApprovalStatus, label: string): { resubmit: boolean } {
  switch (status) {
    case 'approved':
      return { resubmit: false };
    case 'rejected':
      return { resubmit: true };
    case 'pending':
      throw new AppError('ACCOUNT_PENDING', `Your ${label} is waiting for approval`);
    case 'suspended':
      throw new AppError('ACCOUNT_SUSPENDED', `Your ${label} is suspended`);
  }
}
