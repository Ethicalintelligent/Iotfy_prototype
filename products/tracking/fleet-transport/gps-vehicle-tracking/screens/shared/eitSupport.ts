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

/**
 * EIT's own Call Support per region (17 Dec 2026, Heeba, option 1: kept here in the code, demo values).
 * Shown on the sign-in Contact Support › Call in the Support Centre's region design (nobody is signed
 * in there, so no company's Ticket Settings can be used). Same shape as a `gps.support_contacts` row so
 * the Support Centre's region parts draw it; it can move to the database later. Change them here.
 */
export const EIT_REGIONS = [
  {
    company_id: 0,
    region: 'IN' as const,
    label: 'India',
    phone: '+91 80 0000 0100',
    email: 'support.india@eit-smarttrack.demo',
    time_zone: 'Asia/Kolkata',
    week: {
      mon: { open: '09:00', close: '18:00' },
      tue: { open: '09:00', close: '18:00' },
      wed: { open: '09:00', close: '18:00' },
      thu: { open: '09:00', close: '18:00' },
      fri: { open: '09:00', close: '18:00' },
      sat: { open: '10:00', close: '14:00' },
      sun: { closed: true },
    },
    exceptions: [{ date: '2027-01-26', closed: true, note: 'Republic Day' }],
    demo: true,
  },
  {
    company_id: 0,
    region: 'SA' as const,
    label: 'Saudi Arabia',
    phone: EIT_SUPPORT.phone,
    email: EIT_SUPPORT.email,
    time_zone: 'Asia/Riyadh',
    week: {
      sun: { open: '08:00', close: '18:00' },
      mon: { open: '08:00', close: '18:00' },
      tue: { open: '08:00', close: '18:00' },
      wed: { open: '08:00', close: '18:00' },
      thu: { open: '08:00', close: '18:00' },
      fri: { closed: true },
      sat: { closed: true },
    },
    exceptions: [{ date: '2027-02-22', closed: true, note: 'Founding Day' }],
    demo: true,
  },
];
