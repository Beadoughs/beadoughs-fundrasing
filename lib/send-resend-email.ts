type SendInput = {
  apiKey: string
  from: string
  to: string
  replyTo: string
  subject: string
  html: string
  text: string
}

/** Resend login for this project. Unverified accounts can only deliver here. */
const RESEND_ACCOUNT_INBOX = "sunny@beadoughs.com"
const RESEND_TEST_FROM = "Sunny's Donuts <onboarding@resend.dev>"

const FAILED =
  "We could not send that just now. Please try again, or email Sunny@sunnysdonuts.com.au."

type PostResult =
  | { ok: true }
  | { ok: false; message: string }

async function postEmail(input: SendInput): Promise<PostResult> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: input.from,
      to: [input.to],
      reply_to: input.replyTo,
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  })

  if (res.ok) return { ok: true }

  let message = ""
  try {
    const body = (await res.json()) as { message?: unknown }
    if (typeof body.message === "string") message = body.message
  } catch {
    message = ""
  }
  return { ok: false, message }
}

function isTestingLimit(message: string): boolean {
  return /only send testing emails/i.test(message)
}

function isUnverifiedFrom(message: string): boolean {
  return /domain is not verified|verify your domain/i.test(message)
}

/**
 * Deliver an enquiry email.
 * The Resend account is unverified, so it can only send from onboarding@resend.dev
 * to sunny@beadoughs.com. Try the requested inbox first, then fall back to that pair.
 */
export async function deliverEmail(
  input: SendInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const attempts: SendInput[] = [input]
    const accountTo = input.to.toLowerCase() !== RESEND_ACCOUNT_INBOX
    const testFrom = input.from.toLowerCase().includes("onboarding@resend.dev")
      ? input.from
      : RESEND_TEST_FROM

    if (accountTo) {
      attempts.push({ ...input, to: RESEND_ACCOUNT_INBOX })
    }
    if (!input.from.toLowerCase().includes("onboarding@resend.dev") || accountTo) {
      attempts.push({ ...input, from: testFrom, to: RESEND_ACCOUNT_INBOX })
    }

    const seen = new Set<string>()
    for (const attempt of attempts) {
      const key = `${attempt.from.toLowerCase()}|${attempt.to.toLowerCase()}`
      if (seen.has(key)) continue
      seen.add(key)
      const result = await postEmail(attempt)
      if (result.ok) return { ok: true }
      if (!isTestingLimit(result.message) && !isUnverifiedFrom(result.message) && attempt === input) {
        return { ok: false, error: FAILED }
      }
    }
    return { ok: false, error: FAILED }
  } catch {
    return { ok: false, error: FAILED }
  }
}
