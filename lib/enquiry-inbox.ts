const SUNNYS_INBOX = "sunny@sunnysdonuts.com.au"

/** Inbox for enquiry, booking, and waitlist emails.
 *  A leftover ENQUIRY_TO_EMAIL on @beadoughs.com is ignored. */
export function enquiryInbox(): string {
  const configured = process.env.ENQUIRY_TO_EMAIL?.trim()
  if (!configured) return SUNNYS_INBOX
  if (configured.toLowerCase().includes("@beadoughs.com")) return SUNNYS_INBOX
  return configured
}
