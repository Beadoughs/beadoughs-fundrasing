type SendInput = {
  apiKey: string
  from: string
  to: string
  replyTo: string
  subject: string
  html: string
  text: string
}

const VERIFIED_FROM = "Sunny's Donuts <sunny@beadoughs.com>"

const FAILED =
  "We could not send that just now. Please try again, or email Sunny@sunnysdonuts.com.au."

type PostResult =
  | { ok: true }
  | { ok: false; error: string; retryWithVerifiedFrom: boolean }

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

  const testingLimit = /only send testing emails|verify a domain|not verified/i.test(message)
  const detail = message ? ` ${message}` : ""
  return { ok: false, error: `${FAILED}${detail}`, retryWithVerifiedFrom: testingLimit }
}

/** Send via Resend. If the account is still on the test sender, retry from the verified Beadoughs address. */
export async function deliverEmail(
  input: SendInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const first = await postEmail(input)
    if (first.ok) return { ok: true }
    if (
      first.retryWithVerifiedFrom &&
      input.from.trim().toLowerCase() !== VERIFIED_FROM.toLowerCase()
    ) {
      const second = await postEmail({ ...input, from: VERIFIED_FROM })
      if (second.ok) return { ok: true }
      return { ok: false, error: second.error }
    }
    return { ok: false, error: first.error }
  } catch {
    return { ok: false, error: FAILED }
  }
}
