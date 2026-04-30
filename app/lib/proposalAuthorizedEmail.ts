/** Anusha may create proposals without a prior FSN; everyone else must satisfy the FSN rule on the server. */
export const PROPOSAL_FSN_BYPASS_EMAIL = 'anusha@techfluent.in';

export function isProposalFsnBypassEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === PROPOSAL_FSN_BYPASS_EMAIL.toLowerCase();
}

/** @deprecated use PROPOSAL_FSN_BYPASS_EMAIL */
export const PROPOSAL_AUTHORIZED_EMAIL = PROPOSAL_FSN_BYPASS_EMAIL;
/** @deprecated use isProposalFsnBypassEmail */
export const isProposalAuthorizedEmail = isProposalFsnBypassEmail;
