# Core change request 027: Support Centre Email Support replies and delivery status

- **What** (migration `db/migrations/core/042_support_email_replies.sql`): `gps.support_emails` gets
  `direction` ('out' = the user wrote to support, default, every earlier row; 'in' = a reply from
  support), `cc` (text, up to 500 characters) and `demo` (boolean, default false: rows made only to show
  the screen, labelled "Demo" there). Its status check now allows Sent, Delivered, Failed, Received and
  Read (was Sent and Read). No existing row changes.
- **Schema:** `gps` (the table's schema since 025).
- **Why:** Heeba (15 Dec 2026) asked the Email Support popup's Previous Messages to show sent and
  received emails with sender, To, CC, status and attachments. The table could only hold the user's own
  emails.
- **Shared code:** `packages/data` type `SupportEmailsRow` (status list, `direction`, `cc`, `demo`;
  edited by hand). Needs the core owner's approval, like every `packages/*` change.
- **Data on dev/heeba:** one demo reply (`1-MAIL-demo-reply-1`, `demo` true, invented sender
  `support@eit.example`) so the received look can be shown. Not part of the migration.
- **Known limits:** no mail server and no screen for EIT staff to write replies yet, so 'in' rows,
  Delivered and Failed come only from a future mail integration.
