// Partner role names: the database keeps Dealer Admin / Dealer User (core.roles R2 / R6); people see
// Partner Admin / Partner User, the same words as the Admin Console (partner-flow review, 8 Dec 2026).
export const PARTNER_ADMIN_ROLE = 'Dealer Admin';
export const PARTNER_USER_ROLE = 'Dealer User';
export const partnerRoleLabel = (name: string | null | undefined) =>
  name === PARTNER_ADMIN_ROLE
    ? 'Partner Admin'
    : name === PARTNER_USER_ROLE
      ? 'Partner User'
      : (name ?? '—');
