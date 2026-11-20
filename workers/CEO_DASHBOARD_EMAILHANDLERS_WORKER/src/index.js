import { connect } from "cloudflare:sockets";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const DEPARTMENT_SENDERS = {
  recruitment: "talents@operavaglobal.com",
  application_status: "talents@operavaglobal.com",
  employment_verification: "hr@operavaglobal.com",
  compliance: "compliance@operavaglobal.com",
  partnership: "partnerships@operavaglobal.com",
  service_offering: "partnerships@operavaglobal.com",
  service_enquiry: "cs@operavaglobal.com",
  customer_service: "cs@operavaglobal.com",
  technical_support: "cs@operavaglobal.com",
  finance: "cs@operavaglobal.com",
  general: "cs@operavaglobal.com",
  vip: "client.vip@operavaglobal.com"
};
const TEAM = {
  recruitment: "Talent Acquisition",
  application_status: "Recruitment",
  employment_verification: "Human Resources",
  compliance: "Compliance",
  partnership: "Partnerships",
  service_offering: "Partnerships",
  service_enquiry: "Customer Solutions",
  customer_service: "Customer Solutions",
  technical_support: "Technical Support",
  finance: "Finance",
  general: "Customer Solutions",
  vip: "VIP Client Services"
};
const RESPONSES = {
  recruitment: [
    "Thank you for reaching out to Operava Global and for your interest in joining our team. Our Talent Acquisition team has received your message and will review it against the relevant application records. We will contact you through this email if an update or further information is needed.",
    "Hello, and thank you for contacting Operava Global. Your recruitment enquiry has been received by our Talent Acquisition team. We appreciate your interest and will review the details before providing an update.",
    "Thank you for your message. We have routed your recruitment enquiry to our Talent Acquisition team for review. If anything further is needed to progress your application, the team will let you know."
  ],
  application_status: [
    "Thank you for following up. Our Talent Acquisition team has received your application-status enquiry. To protect applicant information, we will verify the request before sharing any application-specific update.",
    "Hello, thanks for checking in with Operava Global. Your enquiry is with our Recruitment team. We will verify the applicant details before providing any status information.",
    "We appreciate your follow-up. Our Recruitment team will review your enquiry and confirm the appropriate next update through this email."
  ],
  employment_verification: [
    "Thank you for contacting Operava Global. Your employment-verification request has been referred for the required identity, authority, consent and compliance checks. We cannot disclose employee information until those checks and approvals are complete.",
    "Thank you for your request. Our Human Resources and Compliance teams will review the supporting authority and consent requirements before any employment information can be confirmed.",
    "We have received your employment-verification enquiry. It is subject to our privacy and verification controls, and no employee information will be released before the required checks are completed."
  ],
  compliance: [
    "Thank you for bringing this matter to our attention. We have referred your message to the appropriate Compliance team for careful review. If further information is required, an authorized representative will contact you.",
    "We appreciate you contacting Operava Global. Your message has been flagged for the appropriate Compliance review. We will handle the matter with care and limit access to the relevant team.",
    "Thank you for your message. The relevant Compliance team has been notified for review. We will avoid making assumptions and will follow up once the appropriate checks have been completed."
  ],
  partnership: [
    "Thank you for considering a partnership with Operava Global. Our Partnerships team has received your proposal and will review the opportunity, including its operational fit and any relevant commercial considerations.",
    "Hello, and thank you for reaching out. We appreciate your interest in working with Operava Global. Your proposal has been referred to our Partnerships team for review.",
    "Thank you for sharing your partnership idea. Our team will assess the opportunity and coordinate internally where needed before coming back to you."
  ],
  service_offering: [
    "Thank you for introducing your services to Operava Global. Our team will review the information for relevance to our current business needs. We will contact you if there is a suitable next step.",
    "We appreciate you reaching out and sharing your service offering. Your message has been referred for an initial fit review. We will be in touch if additional information is needed.",
    "Thank you for the introduction. Our team will assess whether your offering is relevant to our current requirements and follow up where appropriate."
  ],
  service_enquiry: [
    "Thank you for contacting Operava Global. We have received your enquiry and referred it to the appropriate team to review your requirements. We will come back to you with a considered response rather than send you an incomplete estimate.",
    "Hello, and thank you for your interest in Operava Global. Your enquiry is being reviewed by the relevant team so we can understand the scope and provide an accurate response.",
    "Thank you for getting in touch. We have shared your enquiry with the teams best placed to review the requirements. We will follow up with the next useful information once the initial review is complete."
  ],
  technical_support: [
    "Thank you for reporting this to Operava Global. Our Technical Support team has received your message and will review the issue. If possible, please keep any relevant error message or reference number available for follow-up.",
    "Hello, thanks for letting us know. Your technical enquiry has been referred to our Support team for review. We will contact you if we need additional details to investigate.",
    "We appreciate you flagging this issue. Our Support team will review the information provided and determine the appropriate next step."
  ],
  finance: [
    "Thank you for your message. We have referred your billing or payment enquiry to the appropriate Finance reviewer. For security, payment instructions and bank-detail changes will not be actioned solely on the basis of an email request.",
    "Thank you for contacting Operava Global. Our Finance team will review the details and follow up through an appropriate verified channel if anything further is required.",
    "We have received your finance-related enquiry and referred it for review. Please do not send full card numbers, passwords, one-time codes or other authentication secrets by email."
  ],
  general: [
    "Thank you for contacting Operava Global. Your message has been received and is being directed to the team best placed to assist. If we need anything else to understand your request, we will let you know.",
    "Hello, and thank you for getting in touch. We have received your message and will make sure it reaches the appropriate team for review.",
    "We appreciate you reaching out to Operava Global. Your message is with our team for initial review, and we will follow up with the most relevant next step."
  ],
  vip: [
    "Thank you for contacting Operava Global. Your message has been received and prioritized for review by our client services team. We appreciate your continued trust and will follow up with the most relevant next step.",
    "Thank you for reaching out. Your message has been referred to our dedicated client services team for priority review. We will be in touch once the appropriate team has checked the details.",
    "We appreciate your message and your continued partnership with Operava Global. Our client services team has received it and will coordinate the next update."
  ]
};
const UNSUBSCRIBE = /\b(unsubscribe|remove me|stop (?:sending|emailing)|opt[- ]out|do not contact me)\b/i;
const OTP = /\b(otp|one[- ]time (?:password|passcode)|verification code|security code|two[- ]factor|2fa|mfa|sign[- ]in code|login code|password reset|account recovery|magic link)\b/i;
const SPAM = /\b(you have won|claim your prize|urgent wire transfer|inheritance fund|advance fee|click here to claim)\b/i;
const IRRELEVANT = /\b(seo backlinks?|guest post(?:ing)?|casino|crypto signals?|forex signals?|bulk leads?|email list for sale|link building package|sponsored article|adult traffic|web traffic package)\b/i;
const CRITICAL = /\b(data breach|security incident|court order|subpoena|regulator|regulatory deadline|fraud in progress|urgent legal notice)\b/i;

function parseHeaders(raw) {
  const split = raw.indexOf("\r\n\r\n");
  const head = split >= 0 ? raw.slice(0, split) : raw.slice(0, 16000);
  const unfolded = head.replace(/\r?\n[ \t]+/g, " ");
  const headers = {};
  for (const line of unfolded.split(/\r?\n/)) {
    const at = line.indexOf(":");
    if (at > 0) headers[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
  }
  return { headers, body: split >= 0 ? raw.slice(split + 4) : "" };
}
function decodeSubject(value = "") {
  return value.replace(/=\?UTF-8\?B\?([^?]+)\?=/gi, (_, b64) => {
    try { return decoder.decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0))); } catch { return ""; }
  }).replace(/=\?UTF-8\?Q\?([^?]+)\?=/gi, (_, q) => q.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
}
function decodeMimePart(content, transferEncoding) {
  const encoding = String(transferEncoding || "").toLowerCase();
  if (encoding === "base64") {
    try {
      const compact = content.replace(/\\s+/g, "");
      return decoder.decode(Uint8Array.from(atob(compact), c => c.charCodeAt(0)));
    } catch { return ""; }
  }
  if (encoding === "quoted-printable") {
    const decoded = content.replace(/=\\r?\\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    return decoder.decode(Uint8Array.from(decoded, c => c.charCodeAt(0)));
  }
  return content;
}
function bodyText(rawBody, mainHeaders = {}) {
  const contentType = mainHeaders["content-type"] || "";
  const boundary = contentType.match(/boundary="?([^";]+)"?/i)?.[1];
  const parts = boundary ? rawBody.split("--" + boundary) : [rawBody];
  const extracted = [];
  for (const part of parts) {
    const trimmed = part.replace(/^\\r?\\n/, "").replace(/\\r?\\n--?\\s*$/, "");
    const split = trimmed.search(/\\r?\\n\\r?\\n/);
    const partHeadersText = split >= 0 ? trimmed.slice(0, split) : "";
    const payload = split >= 0 ? trimmed.slice(split).replace(/^\\r?\\n\\r?\\n/, "") : trimmed;
    const partHeaders = {};
    for (const line of partHeadersText.replace(/\\r?\\n[ \\t]+/g, " ").split(/\\r?\\n/)) {
      const at = line.indexOf(":");
      if (at > 0) partHeaders[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
    }
    const disposition = partHeaders["content-disposition"] || "";
    const type = (partHeaders["content-type"] || contentType || "text/plain").toLowerCase();
    if (/attachment/i.test(disposition) || /filename\\s*=/i.test(disposition)) continue;
    if (!type.includes("text/plain") && !type.includes("text/html")) continue;
    let decoded = decodeMimePart(payload, partHeaders["content-transfer-encoding"] || mainHeaders["content-transfer-encoding"]);
    if (type.includes("text/html")) decoded = decoded.replace(/<(script|style)[^>]*>[\\s\\S]*?<\\/\\1>/gi, " ").replace(/<[^>]*>/g, " ");
    extracted.push(decoded);
  }
  return extracted.join(" ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\\s+/g, " ").slice(0, 12000);
}
function categoryFor(to, subject, body, headers) {
  const text = (subject + " " + body).toLowerCase();
  if (OTP.test(subject + " " + body) || /^(otp|security|authentication|auth|verify|verification)@/i.test(to) ||
      headers["x-operava-otp"] === "1" || headers["x-operava-security-message"] === "true" ||
      /^(otp|2fa|mfa|authentication|security-code)$/i.test(headers["x-operava-message-class"] || "")) return { category: "otp_security", disposition: "OTP_SECURITY_FORWARD", departments: [], priority: "critical", human: true };
  if (UNSUBSCRIBE.test(subject) || UNSUBSCRIBE.test(body) || headers["list-unsubscribe"] || headers["list-unsubscribe-post"]) return { category: "marketing", disposition: "UNSUBSCRIBE_SUPPRESS_AND_DELETE", departments: [], priority: "medium", human: false };
  if (IRRELEVANT.test(text)) return { category: "marketing", disposition: "DROP_IRRELEVANT_MARKETING", departments: [], priority: "low", human: false };
  if (SPAM.test(text)) return { category: "marketing", disposition: "DROP_SPAM", departments: [], priority: "low", human: false };
  if (to.toLowerCase() === "client.vip@operavaglobal.com") return { category: "vip", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["sales", "operations", "support"], priority: "high", human: false };
  if (/\b(application status|my application|applicant status|interview status|assessment status|screening status)\b/i.test(text)) return { category: "application_status", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["hr"], priority: "medium", human: true };
  if (/\b(job application|apply for (?:a )?job|resume|curriculum vitae|\bcv\b|candidate|applicant|recruitment|vacancy|job opening|interview)\b/i.test(text)) return { category: "recruitment", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["hr", "operations"], priority: "medium", human: true };
  if (/\b(employment verification|proof of employment|verify employment|employment certificate|certificate of employment|reference check|background check)\b/i.test(text)) return { category: "employment_verification", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["hr", "compliance", "legal"], priority: "high", human: true };
  if (/\b(complaint|compliance|data protection|privacy|regulator|regulatory|legal|court|contract dispute|breach|investigation|policy violation)\b/i.test(text)) return { category: "compliance", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["compliance", "legal", "operations"], priority: CRITICAL.test(text) ? "critical" : "high", human: true };
  if (/\b(partnership|partner with|strategic alliance|reseller|referral partner|channel partner|vendor partnership|collaboration)\b/i.test(text)) return { category: "partnership", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["sales", "operations", "legal"], priority: "medium", human: false };
  if (/\b(offer(?:ing)? (?:our )?services|we provide|we offer|vendor proposal|outsourcing provider|supplier proposal|service provider)\b/i.test(text)) return { category: "service_offering", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["sales", "operations"], priority: "low", human: false };
  if (/\b(price|pricing|quotation|quote|proposal|business process outsourcing|\bbpo\b|automation|cloud computing|managed it|help desk|technical support|customer service|virtual assistant|data processing|it services|outsourcing)\b/i.test(text)) return { category: "service_enquiry", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["sales", "operations", "finance", "support"], priority: "medium", human: /\b(price|pricing|quotation|quote|proposal|contract|discount|sla|service level)\b/i.test(text) };
  if (/\b(invoice|payment|billing|refund|remittance|purchase order|tax invoice|bank transfer)\b/i.test(text)) return { category: "finance", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["finance", "operations"], priority: "medium", human: true };
  if (/\b(error|bug|technical issue|not working|server|website|login issue|api|integration|system outage|access issue)\b/i.test(text)) return { category: "technical_support", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["support", "engineering", "operations"], priority: "medium", human: false };
  if (/\b(newsletter|promotion|special offer|campaign|marketing services|advertising|sponsorship)\b/i.test(text)) return { category: "marketing", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["marketing", "sales"], priority: "low", human: false };
  return { category: "general", disposition: "QUEUE_DEPARTMENT_REVIEW", departments: ["support", "operations"], priority: "low", human: false };
}
function delayMinutes() { return 8 + crypto.getRandomValues(new Uint32Array(1))[0] % 11; }
async function sha256(value) {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(value.toLowerCase().trim()));
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function clean(value) { return String(value || "").replace(/[\r\n<>]/g, " ").slice(0, 500); }
async function audit(env, caseId, type, details = {}) {
  await env.EMAIL_DB.prepare("INSERT INTO email_case_events (id,case_id,event_type,actor_type,actor_id,event_at,details_json) VALUES (?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), caseId, type, "system", "CEO_DASHBOARD_EMAILHANDLERS_WORKER", new Date().toISOString(), JSON.stringify(details)).run();
}
async function getMcpContext(env, departments, category) {
  if (!env.MCP_URL || !env.MCP_TOKEN) return { connected: false, contexts: [] };
  const url = new URL("/v1/email/department-context", env.MCP_URL);
  url.searchParams.set("departments", departments.join(","));
  url.searchParams.set("category", category);
  const token = await env.MCP_TOKEN.get();
  const response = await fetch(url, { headers: { authorization: "Bearer " + token, accept: "application/json" }, signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!response.ok) throw new Error("CEO_MCP department-context request failed: HTTP " + response.status);
  const data = await response.json();
  if (!Array.isArray(data.contexts)) throw new Error("CEO_MCP returned an invalid department-context response.");
  return { connected: true, contexts: data.contexts };
}
function responseText(category, senderName, contexts) {
  const options = RESPONSES[category] || RESPONSES.general;
  const pick = crypto.getRandomValues(new Uint32Array(1))[0] % options.length;
  const teamNames = contexts.map(item => item.role).filter(Boolean);
  const departmentNote = teamNames.length > 1
    ? " Our " + teamNames.slice(0, 4).join(", ") + " teams are coordinating the review so you receive one consistent update."
    : teamNames.length === 1
      ? " Our " + teamNames[0] + " team is reviewing the request and will provide the appropriate next step."
      : "";
  return options[pick] + departmentNote + "\n\nKind regards,\n" + (TEAM[category] || "Customer Solutions") + "\nOperava Global\n" + (DEPARTMENT_SENDERS[category] || DEPARTMENT_SENDERS.general) + "\nwww.operavaglobal.com\n\nThis email and any attachments may contain confidential and privileged information intended solely for the named recipient. Unauthorized use, disclosure, copying, or distribution is prohibited. If you received this communication in error, please notify the sender and delete the message.\n© Operava Global. All Rights Reserved.";
}
function htmlEscape(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function base64(s) { return btoa(unescape(encodeURIComponent(s))); }
async function smtpSend(env, to, from, subject, text) {
  const [host, portRaw, region, username, password] = await Promise.all([
    env.SES_SMTP_HOST.get(), env.SES_SMTP_PORT.get(), env.SES_SMTP_REGION.get(),
    env.SES_SMTP_USERNAME.get(), env.SES_SMTP_PASSWORD.get()
  ]);
  const port = Number(portRaw);
  if (!host || ![465, 587].includes(port) || !region || !username || !password) throw new Error("SES SMTP configuration is incomplete or uses an unsupported port.");
  const socket = connect({ hostname: host, port }, { secureTransport: port === 465 ? "on" : "starttls", allowHalfOpen: false });
  let active = socket;
  let reader = active.readable.getReader();
  let writer = active.writable.getWriter();
  let buffer = "";
  const line = async () => {
    while (!buffer.includes("\r\n")) {
      const part = await reader.read();
      if (part.done) throw new Error("SES SMTP connection closed unexpectedly.");
      buffer += decoder.decode(part.value, { stream: true });
    }
    const i = buffer.indexOf("\r\n");
    const out = buffer.slice(0, i);
    buffer = buffer.slice(i + 2);
    return out;
  };
  const reply = async expected => {
    let value;
    do { value = await line(); } while (value.length >= 4 && value[3] === "-");
    if (!value.startsWith(String(expected))) throw new Error("SES SMTP returned an unexpected response (" + value.slice(0, 3) + ").");
  };
  const write = async value => writer.write(encoder.encode(value + "\r\n"));
  const command = async (value, expected) => { await write(value); await reply(expected); };
  try {
    await reply(220);
    await command("EHLO operavaglobal.com", 250);
    if (port === 587) {
      await command("STARTTLS", 220);
      reader.releaseLock(); writer.releaseLock();
      active = socket.startTls();
      reader = active.readable.getReader(); writer = active.writable.getWriter(); buffer = "";
      await command("EHLO operavaglobal.com", 250);
    }
    await command("AUTH LOGIN", 334);
    await command(btoa(username), 334);
    await command(btoa(password), 235);
    await command("MAIL FROM:<" + from + ">", 250);
    await command("RCPT TO:<" + to + ">", 250);
    await command("DATA", 354);
    const messageId = "<" + crypto.randomUUID() + "@operavaglobal.com>";
    const html = "<!doctype html><html><body style=\"font-family:Arial,sans-serif;color:#252525;line-height:1.6\"><div style=\"max-width:640px;margin:auto;padding:24px\"><div style=\"font-weight:700;color:#b85b24\">OPERAVA GLOBAL</div><p>" + htmlEscape(text).replace(/\n/g, "<br>") + "</p></div></body></html>";
    const mime = [
      "From: Operava Global <" + from + ">",
      "To: <" + to + ">",
      "Subject: =?UTF-8?B?" + base64(subject.replace(/[\r\n]/g, " ").slice(0, 180)) + "?=",
      "Date: " + new Date().toUTCString(),
      "Message-ID: " + messageId,
      "MIME-Version: 1.0",
      "Content-Type: multipart/alternative; boundary=\"operava-" + messageId.slice(1, 20) + "\"",
      "",
      "--operava-" + messageId.slice(1, 20),
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      base64(text),
      "--operava-" + messageId.slice(1, 20),
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      base64(html),
      "--operava-" + messageId.slice(1, 20) + "--"
    ].join("\r\n").replace(/^\./gm, "..");
    await writer.write(encoder.encode(mime + "\r\n.\r\n"));
    await reply(250);
    await command("QUIT", 221);
    return messageId;
  } finally {
    try { reader.releaseLock(); } catch {}
    try { writer.releaseLock(); } catch {}
    try { active.close(); } catch {}
  }
}
async function handleInbound(message, env) {
  const rawBuffer = await new Response(message.raw).arrayBuffer();
  const raw = decoder.decode(rawBuffer);
  const { headers, body } = parseHeaders(raw);
  const subject = decodeSubject(headers.subject || "");
  const text = bodyText(body, headers);
  const from = clean(message.from || headers.from || "");
  const to = clean(message.to || headers.to || "");
  const providerId = clean(headers["message-id"] || crypto.randomUUID());
  const senderHash = await sha256(from);
  const existing = await env.EMAIL_DB.prepare("SELECT scope FROM email_suppressions WHERE recipient_hash = ?").bind(senderHash).first();
  const decision = categoryFor(to, subject, text, headers);

  if (decision.disposition === "OTP_SECURITY_FORWARD") {
    if (!env.OTP_FORWARD_TO) {
      message.setReject("Secure OTP forwarding is not configured. Please retry later or contact the recipient by an approved channel.");
      console.error("OTP message rejected because OTP_FORWARD_TO is not configured; content was not stored or processed.");
      return;
    }
    await message.forward(env.OTP_FORWARD_TO);
    return;
  }
  if (decision.disposition === "UNSUBSCRIBE_SUPPRESS_AND_DELETE") {
    await env.EMAIL_DB.prepare("INSERT INTO email_suppressions (recipient_hash,scope,reason,source,created_at) VALUES (?,'marketing','unsubscribe','inbound-opt-out',?) ON CONFLICT(recipient_hash) DO UPDATE SET scope='marketing',reason='unsubscribe',source='inbound-opt-out'")
      .bind(senderHash, new Date().toISOString()).run();
    message.setReject("Unsubscribe recorded. Marketing email content has been discarded.");
    return;
  }
  if (existing?.scope === "marketing" && decision.category === "marketing") {
    message.setReject("Suppressed recipient. Marketing email content has been discarded.");
    return;
  }
  if (decision.disposition === "DROP_SPAM" || decision.disposition === "DROP_IRRELEVANT_MARKETING") {
    message.setReject("Unsolicited or irrelevant marketing email rejected.");
    return;
  }

  const duplicate = await env.EMAIL_DB.prepare("SELECT id FROM email_cases WHERE provider_message_id = ?").bind(providerId).first();
  if (duplicate?.id) return;
  const id = crypto.randomUUID();
  const delay = 8 + crypto.getRandomValues(new Uint32Array(1))[0] % 11;
  const receivedAt = new Date().toISOString();
  const dueAt = new Date(Date.now() + delay * 60000).toISOString();
  const hasAttachment = /content-disposition:\s*attachment/i.test(raw) || /filename\s*=/i.test(raw);
  const humanReview = decision.human || hasAttachment || decision.priority === "critical";
  const rawKey = "quarantine/" + id + ".eml";
  await env.EMAIL_RAW.put(rawKey, rawBuffer, { httpMetadata: { contentType: "message/rfc822" }, customMetadata: { caseId: id, senderHash, category: decision.category, attachmentDetected: String(hasAttachment) } });
  try {
    const receipt = await env.EMAIL_DB.prepare("INSERT INTO email_ingress_receipts (provider_message_id,received_at,status,case_id) VALUES (?,?,'accepted',?) ON CONFLICT(provider_message_id) DO NOTHING RETURNING provider_message_id")
      .bind(providerId, receivedAt, id).first();
    if (!receipt?.provider_message_id) {
      await env.EMAIL_RAW.delete(rawKey);
      return;
    }
    await env.EMAIL_DB.prepare("INSERT INTO email_cases (id,provider_message_id,sender,recipient,subject,received_at,category,departments_json,priority,disposition,status,raw_object_key,response_due_at,sender_hash,requires_human_review,human_approval_status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id, providerId, from, to, subject.slice(0, 500), receivedAt, decision.category, JSON.stringify(decision.departments), decision.priority, decision.disposition, humanReview ? "awaiting_human_review" : "queued", rawKey, dueAt, senderHash, humanReview ? 1 : 0, humanReview ? "pending" : "not_required", receivedAt, receivedAt).run();
    await env.EMAIL_DB.prepare("UPDATE email_ingress_receipts SET status='persisted',case_id=? WHERE provider_message_id=?").bind(id, providerId).run();
    await audit(env, id, "email.accepted", { category: decision.category, departments: decision.departments, priority: decision.priority, responseDelayMinutes: delay, humanReview, attachmentDetected: hasAttachment });
    for (const department of decision.departments) {
      await env.EMAIL_DB.prepare("INSERT INTO email_case_assignments (id,case_id,department,assignment_status,assigned_at) VALUES (?,?,?,'pending',?)")
        .bind(crypto.randomUUID(), id, department, receivedAt).run();
    }
    if (humanReview) {
      await audit(env, id, "email.held_for_human_review", { reason: hasAttachment ? "attachment_requires_scan_and_review" : "category_requires_human_review" });
    } else {
      await env.EMAIL_QUEUE.send({ caseId: id }, { delaySeconds: delay * 60 });
    }
  } catch (error) {
    await env.EMAIL_DB.prepare("UPDATE email_ingress_receipts SET status='failed' WHERE provider_message_id=?").bind(providerId).run().catch(() => {});
    await env.EMAIL_DB.prepare("INSERT INTO email_dead_letters (id,provider_message_id,failure_stage,error_code,attempts,first_failed_at,last_failed_at) VALUES (?,?,?,'ingress_processing_failed',1,?,?)")
      .bind(crypto.randomUUID(), providerId, "ingress", receivedAt, new Date().toISOString()).run();
    message.setReject("Operava email intake could not safely persist this message. Please retry later.");
    throw error;
  }
}
async function handleQueued(batch, env) {
  for (const message of batch.messages) {
    const { caseId } = message.body || {};
    try {
      const row = await env.EMAIL_DB.prepare("SELECT * FROM email_cases WHERE id = ?").bind(caseId).first();
      if (!row) throw new Error("Email case does not exist.");
      if (row.status !== "queued") { message.ack(); continue; }
      if (row.requires_human_review) {
        await env.EMAIL_DB.prepare("UPDATE email_cases SET status='awaiting_human_review',updated_at=? WHERE id=?").bind(new Date().toISOString(), caseId).run();
        await audit(env, caseId, "email.review_required", { category: row.category });
        message.ack(); continue;
      }
      const departments = JSON.parse(row.departments_json || "[]");
      if (!env.MCP_TOKEN) {
        const at = new Date().toISOString();
        await env.EMAIL_DB.prepare("UPDATE email_cases SET status='awaiting_mcp_connection',updated_at=? WHERE id=?").bind(at, caseId).run();
        await audit(env, caseId, "email.response_held", { reason: "CEO_MCP restricted integration token is not yet configured" });
        message.ack();
        continue;
      }
      const mcp = await getMcpContext(env, departments, row.category);
      if (!mcp.connected) throw new Error("CEO_MCP is not connected; outbound reply held.");
      const response = responseText(row.category, "", mcp.contexts);
      const from = DEPARTMENT_SENDERS[row.category] || DEPARTMENT_SENDERS.general;
      const messageId = await smtpSend(env, row.sender, from, "Re: " + (row.subject || "Your message to Operava Global"), response);
      const at = new Date().toISOString();
      await env.EMAIL_DB.prepare("INSERT INTO email_delivery_attempts (id,case_id,idempotency_key,provider,status,attempted_at,provider_message_id) VALUES (?,?,?,?,?,?,?)")
        .bind(crypto.randomUUID(), caseId, "case:" + caseId, "aws-ses-smtp", "sent", at, messageId).run();
      await env.EMAIL_DB.prepare("UPDATE email_cases SET status='responded',updated_at=? WHERE id=?").bind(at, caseId).run();
      await audit(env, caseId, "email.response_sent", { provider: "aws-ses-smtp", from, delayPolicy: "random-8-to-18-minutes", mcpDepartments: departments });
      message.ack();
    } catch (error) {
      console.error("Delayed email response failed; message will be retried.", { caseId, error: String(error).slice(0, 300) });
      message.retry({ delaySeconds: 60 });
    }
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/healthz") return Response.json({ ok: true, worker: "CEO_DASHBOARD_EMAILHANDLERS_WORKER", mode: "test", mcpConfigured: Boolean(env.MCP_URL && env.MCP_TOKEN) });
    if (request.method === "GET" && url.pathname === "/readyz") {
      const [db, queue, smtp] = await Promise.all([
        env.EMAIL_DB.prepare("SELECT 1 AS ok").first().then(x => Boolean(x?.ok)),
        Promise.resolve(Boolean(env.EMAIL_QUEUE)),
        Promise.all([env.SES_SMTP_HOST.get(), env.SES_SMTP_PORT.get(), env.SES_SMTP_REGION.get(), env.SES_SMTP_USERNAME.get(), env.SES_SMTP_PASSWORD.get()]).then(x => x.every(Boolean))
      ]);
      return Response.json({ ok: db && queue && smtp, database: db, queue, smtp, mcpConfigured: Boolean(env.MCP_URL && env.MCP_TOKEN), otpForwardingConfigured: Boolean(env.OTP_FORWARD_TO), mode: "test" }, { status: db && queue && smtp ? 200 : 503 });
    }
    return new Response("Not found", { status: 404 });
  },
  async email(message, env) { await handleInbound(message, env); },
  async queue(batch, env) { await handleQueued(batch, env); }
};
