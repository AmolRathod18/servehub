const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
const emailPattern = /^[^\s,@<>]+@[^\s,@<>]+\.[^\s,@<>]+$/;

export function isEmailJsDemoSelected(env = process.env) {
  return env.SERVEHUB_EMAIL_PROVIDER === "emailjs";
}

export function emailJsDemoConfig(kind, origin, env = process.env) {
  if (!isEmailJsDemoSelected(env) || env.NODE_ENV === "production") return null;
  try {
    const web = new URL(origin);
    const db = new URL(env.MONGODB_URI || "");
    if (web.protocol !== "http:" || !localHosts.has(web.hostname) ||
        db.protocol !== "mongodb:" || !localHosts.has(db.hostname) ||
        db.pathname !== "/servehub_email_demo") return null;

    const service = env.EMAILJS_SERVICE_ID?.trim();
    const publicKey = env.EMAILJS_PUBLIC_KEY?.trim();
    const privateKey = env.EMAILJS_PRIVATE_KEY?.trim();
    const resetTemplate = env.EMAILJS_RESET_TEMPLATE_ID?.trim();
    const notificationTemplate = env.EMAILJS_NOTIFICATION_TEMPLATE_ID?.trim();
    const template = kind === "reset" ? resetTemplate : notificationTemplate;
    if (!service || !publicKey || !privateKey || !template ||
        (resetTemplate && resetTemplate === notificationTemplate)) return null;
    if (kind === "reset" && env.EMAILJS_RESET_HISTORY_DISABLED !== "true") return null;

    const recipients = new Set((env.EMAILJS_DEMO_RECIPIENTS ?? "").split(",")
      .map(email => email.trim().toLowerCase()).filter(Boolean));
    if (recipients.size < 1 || recipients.size > 5 || [...recipients].some(email => !emailPattern.test(email))) return null;
    return { transport: "emailjs-demo", origin, service, template, publicKey, privateKey, recipients };
  } catch {
    return null;
  }
}

export function emailJsAllowsRecipient(email, config) {
  return config.transport !== "emailjs-demo" || config.recipients.has(String(email).trim().toLowerCase());
}

export async function sendEmailJsDemo({ email, params }, config, fetcher = fetch) {
  if (config.transport !== "emailjs-demo" || !emailJsAllowsRecipient(email, config)) return;
  const response = await fetcher("https://api.emailjs.com/api/v1.0/email/send", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: config.service,
      template_id: config.template,
      user_id: config.publicKey,
      accessToken: config.privateKey,
      template_params: { ...params, to_email: email }
    })
  });
  if (response.body) await response.body.cancel().catch(() => {});
  if (!response.ok) throw new Error(`EmailJS returned HTTP ${response.status}`);
}
