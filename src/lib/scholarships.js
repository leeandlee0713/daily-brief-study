import reviewed from '../data/scholarships.json' with { type: 'json' };

/**
 * Reviewed against CNU posts and their attachments. Keys are board post numbers.
 * @typedef {{start?:string, deadline?:string, deadlineNote?:string,
 *   eligibility?:string, benefit?:string, method?:string, note?:string}} GrantDetails
 */
/** @param {string} url @returns {GrantDetails | undefined} */
export function reviewedGrant(url) {
  const id = new URL(url).searchParams.get('no');
  if (id && Object.hasOwn(reviewed, id)) return reviewed[id];
}

// Dates without an explicit cutoff remain visible throughout the last Korean day.
/** @param {string} [deadline] */
export function closesAt(deadline) {
  if (!deadline) return Infinity;
  const cutoff = Date.parse(deadline + (deadline.includes('T') ? ':00' : 'T24:00:00') + '+09:00');
  return Number.isFinite(cutoff) ? cutoff : Infinity;
}
