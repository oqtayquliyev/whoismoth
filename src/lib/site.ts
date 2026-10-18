// Public operator details shown on legal pages. Set in the environment.
export function siteInfo() {
  return {
    operator: process.env.OPERATOR_NAME || null,
    contactEmail: process.env.CONTACT_EMAIL || null,
    jurisdiction: process.env.OPERATOR_JURISDICTION || null,
    updated: '19 October 2026',
  };
}
