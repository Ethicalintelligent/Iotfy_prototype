/**
 * EIT's own support contact (16 Dec 2026, Heeba): one place for the EIT Support Team's line and email
 * address, used by the sign-in Contact Support pop-up and by Support Centre › Email Support. Demo values
 * (labelled demo on screen where shown to guests). Change them here.
 */
export const EIT_SUPPORT = {
  phone: '+966 11 000 0000',
  hours: 'Sun–Thu, 8:00 AM – 6:00 PM (Riyadh time)',
  /** The EIT Support Team's email address. */
  email: 'support@eit-smarttrack.demo',
};

/** Gmail's compose window with the address in To (the user writes the subject and message there). */
export const gmailComposeUrl = (to: string) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}`;

/** The user's default email app, with the address in To. */
export const mailtoUrl = (to: string) => `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}`;

/**
 * Opens Gmail's compose window in a new tab; if the browser does not open it (pop-up blocked, no
 * window), falls back to `mailto:` so the default email app opens instead.
 */
export function composeEmail(to: string) {
  const w = window.open(gmailComposeUrl(to), '_blank');
  if (w) {
    w.opener = null;
    return;
  }
  window.location.href = mailtoUrl(to);
}
