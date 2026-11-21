import { connect } from "cloudflare:sockets";
import { tursoDb } from "./turso-db.js";
import { createUnsignedPdf } from "./pdf-document.js";
import { evaluateEmail, sha256Hex } from "./ai-review.js";
import { requireReviewer } from "./reviewer-auth.js";
import { renderOperavaEmail } from "./email-template.js";
import { readMcpBaseUrl } from "./mcp-config.js";
import { ticketNumber, replyDueAt, minimumReplyDueAt } from "./workflow-policy.js";

const encoder = new TextEncoder();
function emailDb(env) {
  if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) throw new Error("Dedicated Turso database credentials are not configured.");
  return tursoDb(env);
}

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
  finance: "finance@operavaglobal.com",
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
const PERSONAS = {
  recruitment:{nickname:"Joan",title:"Recruitment Assistant",alias:"talents@operavaglobal.com"},
  application_status:{nickname:"Joan",title:"Recruitment Assistant",alias:"talents@operavaglobal.com"},
  hr:{nickname:"Nicka",title:"Human Resource Specialist",alias:"hr@operavaglobal.com"},
  employment_verification:{nickname:"Andy",title:"Document Controller",alias:"hr@operavaglobal.com"},
  compliance:{nickname:"Marlon",title:"Compliance Officer",alias:"compliance@operavaglobal.com"},
  partnership:{nickname:"Kai",title:"Partnerships Coordinator",alias:"partnerships@operavaglobal.com"},
  service_offering:{nickname:"Kai",title:"Partnerships Coordinator",alias:"partnerships@operavaglobal.com"},
  service_enquiry:{nickname:"Lyn",title:"Customer Service Representative",alias:"cs@operavaglobal.com"},
  customer_service:{nickname:"Lyn",title:"Customer Service Representative",alias:"cs@operavaglobal.com"},
  technical_support:{nickname:"Theo",title:"Technical Support Specialist",alias:"cs@operavaglobal.com"},
  finance:{nickname:"Rian",title:"Finance Specialist",alias:"finance@operavaglobal.com"},
  general:{nickname:"Lyn",title:"Customer Service Representative",alias:"cs@operavaglobal.com"},
  vip:{nickname:"Andy",title:"Client Executive Support",alias:"client.vip@operavaglobal.com"}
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
const OTP_CODE_PATTERN = /\b(?:your\s+)?(?:login|verification|security|authentication|one[- ]time|sign[- ]in)?\s*(?:code|pin)\s*(?:is|:|-)?\s*\d{4,8}\b/i;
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
      const compact = content.replace(/\s+/g, "");
      return decoder.decode(Uint8Array.from(atob(compact), c => c.charCodeAt(0)));
    } catch { return ""; }
  }
  if (encoding === "quoted-printable") {
    const decoded = content.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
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
    const trimmed = part.replace(/^\r?\n/, "").replace(/\r?\n--?\s*$/, "");
    const split = trimmed.search(/\r?\n\r?\n/);
    const partHeadersText = split >= 0 ? trimmed.slice(0, split) : "";
    const payload = split >= 0 ? trimmed.slice(split).replace(/^\r?\n\r?\n/, "") : trimmed;
    const partHeaders = {};
    for (const line of partHeadersText.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) {
      const at = line.indexOf(":");
      if (at > 0) partHeaders[line.slice(0, at).trim().toLowerCase()] = line.slice(at + 1).trim();
    }
    const disposition = partHeaders["content-disposition"] || "";
    const type = (partHeaders["content-type"] || contentType || "text/plain").toLowerCase();
    if (/attachment/i.test(disposition) || /filename\s*=/i.test(disposition)) continue;
    if (!type.includes("text/plain") && !type.includes("text/html")) continue;
    let decoded = decodeMimePart(payload, partHeaders["content-transfer-encoding"] || mainHeaders["content-transfer-encoding"]);
    if (type.includes("text/html")) decoded = decoded.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " ");
    extracted.push(decoded);
  }
  return extracted.join(" ").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/\s+/g, " ").slice(0, 12000);
}
function categoryFor(to, subject, body, headers) {
  const text = (subject + " " + body).toLowerCase();
  if (OTP.test(subject + " " + body) || OTP_CODE_PATTERN.test(subject + " " + body) || /^(otp|security|authentication|auth|verify|verification)@/i.test(to) ||
      headers["x-operava-otp"] === "1" || headers["x-operava-security-message"] === "true" ||
      /^(otp|2fa|mfa|authentication|security-code)$/i.test(headers["x-operava-message-class"] || "")) return { category: "otp_security", disposition: "OTP_SECURITY_FORWARD", departments: [], priority: "critical", human: true };
  if (UNSUBSCRIBE.test(subject) || UNSUBSCRIBE.test(body)) return { category: "marketing", disposition: "UNSUBSCRIBE_SUPPRESS_AND_DELETE", departments: [], priority: "medium", human: false };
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
function base64Bytes(bytes) { let binary=""; for(const byte of bytes) binary+=String.fromCharCode(byte); return btoa(binary); }
function fromBase64(value) { const binary=atob(value); return Uint8Array.from(binary,char=>char.charCodeAt(0)); }
function maskEmail(value) {
  const email=String(value||"").trim().toLowerCase();
  const at=email.lastIndexOf("@");
  if(at<1) return "[redacted]";
  const local=email.slice(0,at);
  return (local.slice(0,1)+"***@"+email.slice(at+1)).slice(0,254);
}
async function encryptContactAddress(env,email) {
  const secret=await env.EMAIL_CONTACT_ENCRYPTION_KEY.get();
  const keyBytes=fromBase64(secret);
  if(keyBytes.byteLength!==32) throw new Error("Contact encryption key must be 256 bits.");
  const key=await crypto.subtle.importKey("raw",keyBytes,{name:"AES-GCM"},false,["encrypt"]);
  const nonce=crypto.getRandomValues(new Uint8Array(12));
  const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv:nonce},key,encoder.encode(email.toLowerCase().trim()));
  return {ciphertext:base64Bytes(new Uint8Array(ciphertext)),nonce:base64Bytes(nonce),keyVersion:"v1"};
}
async function decryptContactAddress(env,ciphertext,nonce) {
  if(!ciphertext||!nonce) throw new Error("Encrypted case recipient is unavailable.");
  const keyBytes=fromBase64(await env.EMAIL_CONTACT_ENCRYPTION_KEY.get());
  if(keyBytes.byteLength!==32) throw new Error("Contact encryption key must be 256 bits.");
  const key=await crypto.subtle.importKey("raw",keyBytes,{name:"AES-GCM"},false,["decrypt"]);
  const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:fromBase64(nonce)},key,fromBase64(ciphertext));
  const email=decoder.decode(clear);
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) throw new Error("Decrypted recipient address is invalid.");
  return email;
}
function displayNameFromHeader(value) {
  const match=String(value||"").match(/^\s*"?([^"<]+?)"?\s*<[^>]+>/);
  return clean(match?.[1]||"").slice(0,120);
}
function rootThreadKey(headers,providerId) {
  const references=String(headers.references||"").match(/<[^>]+>/g);
  if(references?.length) return references[0].slice(0,250);
  const reply=String(headers["in-reply-to"]||"").match(/<[^>]+>/);
  return reply?reply[0].slice(0,250):String(providerId).slice(0,250);
}
function memoryTerms(value) {
  return [...new Set(String(value||"").toLowerCase().replace(/[^a-z0-9 ]/g," ").split(/\s+/).filter(word=>word.length>3 && !["this","that","with","from","your","have","will","about","please","thank","hello","operava"].includes(word)))].slice(0,24);
}
function memoryText(value) {
  return String(value||"").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"[EMAIL]").replace(/\+?\d[\d ()-]{7,}\d/g,"[PHONE]").replace(/\b(?:otp|one[- ]time code|password|passcode|token|secret)\s*[:=]?\s*\S+/gi,"[REDACTED]").replace(/\b\d{4,8}\b/g,"[CODE]").replace(/[\r\n]+/g," ").slice(0,1000);
}
function contactTypeFor(category) {
  if(["recruitment","application_status"].includes(category)) return "career";
  if(["service_enquiry","service_offering","technical_support","customer_service"].includes(category)) return "services";
  if(category==="partnership") return "partnership";
  if(category==="vip") return "client";
  return "unknown";
}
async function upsertContactProfile(env,senderHash,senderEmail,displayName,category,at) {
  const type=contactTypeFor(category);
  if(type==="unknown") return;
  const encrypted=await encryptContactAddress(env,senderEmail);
  await emailDb(env).prepare("INSERT INTO email_contact_profiles (sender_hash,display_name,contact_type,first_seen_at,last_seen_at,consent_status,updated_at,email_ciphertext,email_nonce,encryption_key_version) VALUES (?,?,?,?,?,'unknown',?,?,?,?) ON CONFLICT(sender_hash) DO UPDATE SET display_name=CASE WHEN excluded.display_name<>'' THEN excluded.display_name ELSE email_contact_profiles.display_name END,contact_type=excluded.contact_type,last_seen_at=excluded.last_seen_at,updated_at=excluded.updated_at,email_ciphertext=excluded.email_ciphertext,email_nonce=excluded.email_nonce,encryption_key_version=excluded.encryption_key_version")
    .bind(senderHash,displayName||"",type,at,at,at,encrypted.ciphertext,encrypted.nonce,encrypted.keyVersion).run();
}
async function loadThreadMemory(env,row,subject,body) {
  const now=new Date().toISOString();
  const exact=await emailDb(env).prepare("SELECT category,safe_summary,safe_facts_json,last_seen_at FROM email_thread_memory WHERE sender_hash=? AND thread_key=? AND expires_at>?").bind(row.sender_hash,row.thread_key||row.provider_message_id,now).first();
  if(exact) return {matched:true,sameThread:true,summary:exact.safe_summary,facts:JSON.parse(exact.safe_facts_json||"[]"),lastSeenAt:exact.last_seen_at};
  const recent=await emailDb(env).prepare("SELECT subject_terms_json,safe_summary,safe_facts_json,last_seen_at FROM email_thread_memory WHERE sender_hash=? AND category=? AND expires_at>? ORDER BY last_seen_at DESC LIMIT 8").bind(row.sender_hash,row.category,now).all();
  const terms=memoryTerms(subject+" "+body);
  for(const item of recent.results||[]) {
    const previous=JSON.parse(item.subject_terms_json||"[]");
    const overlap=terms.filter(term=>previous.includes(term)).length/Math.max(1,Math.min(terms.length,previous.length));
    if(overlap>=0.35) return {matched:true,sameThread:false,relatedInquiry:true,summary:item.safe_summary,facts:JSON.parse(item.safe_facts_json||"[]"),lastSeenAt:item.last_seen_at};
  }
  return {matched:false,checked:true,merged:false};
}
async function rememberApprovedCase(env,row) {
  if(!row.sender_hash||!row.thread_key) return;
  const at=new Date().toISOString(),expiry=new Date(Date.now()+7*24*60*60*1000).toISOString();
  const summary=memoryText([row.ai_summary,row.ai_next_step].filter(Boolean).join(" Next step: "));
  const terms=JSON.stringify(memoryTerms(row.subject));
  const departments=JSON.parse(row.departments_json||"[]");
  await emailDb(env).prepare("INSERT INTO email_thread_memory (id,sender_hash,thread_key,case_id,category,department,subject_terms_json,safe_summary,safe_facts_json,interaction_count,last_seen_at,expires_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,1,?,?,?,?) ON CONFLICT(sender_hash,thread_key) DO UPDATE SET case_id=excluded.case_id,category=excluded.category,department=excluded.department,subject_terms_json=excluded.subject_terms_json,safe_summary=excluded.safe_summary,safe_facts_json=excluded.safe_facts_json,interaction_count=email_thread_memory.interaction_count+1,last_seen_at=excluded.last_seen_at,expires_at=excluded.expires_at,updated_at=excluded.updated_at")
    .bind(crypto.randomUUID(),row.sender_hash,row.thread_key,row.id,row.category,departments[0]||"support",terms,summary,"[]",at,expiry,at,at).run();
  await emailDb(env).prepare("DELETE FROM email_thread_memory WHERE expires_at<=?").bind(at).run();
}

async function sha256(value, env) {
  const normalized = encoder.encode(value.toLowerCase().trim());
  const pepper = await env?.EMAIL_HASH_PEPPER?.get?.().catch(() => "");
  const hash = pepper
    ? await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", encoder.encode(pepper), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]), normalized)
    : await crypto.subtle.digest("SHA-256", normalized);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function clean(value) { return String(value || "").replace(/[\r\n\x00-\x1f\x7f]/g, " ").trim().slice(0, 500); }
function validEmail(value) { return /^[A-Z0-9.!#$%&'*+/=?^_\`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i.test(String(value||"")) && String(value).length<=254; }
function cleanMessageId(value) {
  const raw=String(value||"").replace(/[\r\n\x00-\x20\x7f]/g,"").replace(/[<>]/g,"");
  return raw && raw.length<=250 && raw.includes("@") ? "<"+raw+">" : "";
}
async function audit(env, caseId, type, details = {}) {
  await emailDb(env).prepare("INSERT INTO email_case_events (id,case_id,event_type,actor_type,actor_id,event_at,details_json) VALUES (?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), caseId, type, "system", "CEO_DASHBOARD_EMAILHANDLERS_WORKER", new Date().toISOString(), JSON.stringify(details)).run();
}
async function getMcpContext(env, departments, category) {
  const [baseUrl, token] = await Promise.all([
    readMcpBaseUrl(env),
    env.MCP_TOKEN?.get?.()
  ]);
  if (!baseUrl || !token || token.startsWith("PENDING_")) return { connected: false, contexts: [] };
  const url = new URL("/v1/email/department-context", baseUrl);
  url.searchParams.set("departments", departments.join(","));
  url.searchParams.set("category", category);
  const response = await fetch(url, { headers: { authorization: "Bearer " + token, accept: "application/json" }, signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!response.ok) throw new Error("CEO_MCP department-context request failed: HTTP " + response.status);
  const data = await response.json();
  if (!Array.isArray(data.contexts)) throw new Error("CEO_MCP returned an invalid department-context response.");
  return { connected: true, contexts: data.contexts };
}
function ensureExternalFooter(draft,category) {
  const text=String(draft||"").trim();
  if(text.includes("Please reply to this email thread")) return text;
  const persona=PERSONAS[category]||PERSONAS.general;
  const body=text.replace(/\n{0,2}(?:kind regards|best regards|regards|sincerely)[, ]*[\s\S]{0,260}$/i,"").trim();
  return body+"\n\nKind regards,\n"+persona.nickname+"\n"+persona.title+"\nOperava Global\n"+persona.alias+"\nwww.operavaglobal.com\n\nPlease reply to this email thread if your message concerns the same request or information. If you have a different or unrelated issue, please start a new email so we can open a separate ticket and assist you more effectively.\n\nThis email and any attachments may contain confidential and privileged information intended solely for the named recipient. Unauthorized use, disclosure, copying, or distribution is prohibited. If you received this communication in error, please notify the sender and delete the message.\n© Operava Global. All Rights Reserved.";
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
  const persona = PERSONAS[category] || PERSONAS.general;
  return options[pick] + departmentNote + "\n\nKind regards,\n" + persona.nickname + "\n" + persona.title + "\nOperava Global\n" + persona.alias + "\nwww.operavaglobal.com\n\nPlease reply to this email thread if your message concerns the same request or information. If you have a different or unrelated issue, please start a new email so we can open a separate ticket and assist you more effectively.\n\nThis email and any attachments may contain confidential and privileged information intended solely for the named recipient. Unauthorized use, disclosure, copying, or distribution is prohibited. If you received this communication in error, please notify the sender and delete the message.\n© Operava Global. All Rights Reserved.";
}
async function sendAcknowledgement(caseId, env, receivedAt) {
  const row = await emailDb(env).prepare("SELECT * FROM email_cases WHERE id=?").bind(caseId).first();
  if (!row) return { status: "case_missing" };
  const idempotencyKey = "ack:" + caseId;
  const existing = await emailDb(env).prepare("SELECT id,status FROM email_delivery_attempts WHERE idempotency_key=?").bind(idempotencyKey).first();
  if (existing) return { status: existing.status === "sent" ? "sent" : "reconciliation_required" };

  const reference = ticketNumber(caseId, receivedAt);
  const persona = PERSONAS[row.category] || PERSONAS.general;
  const departmentNames = { hr:"Human Resources", compliance:"Compliance", legal:"Legal", sales:"Partnerships", operations:"Operations", support:"Customer Support", finance:"Finance", marketing:"Marketing", engineering:"Technical Support" };
  const departments = JSON.parse(row.departments_json || "[]").map(key => departmentNames[key] || key.replace(/_/g," ")).filter(Boolean);
  const team = departments.length ? departments.join(" and ") : TEAM[row.category] || "Customer Solutions";
  const body = [
    "Thank you for contacting Operava Global.",
    "",
    "We have received your inquiry and created a support ticket for it.",
    "Ticket number: " + reference,
    "Assigned team: " + team,
    "",
    "The relevant specialist team has been notified and will review your message. A specialist will reply to this email thread once the review is complete. If we need any additional information to investigate or provide an accurate response, we will contact you with specific questions.",
    "",
    "Please keep the ticket number above for your reference. If you have a different or unrelated issue, please start a new email.",
    "",
    "Kind regards,", persona.nickname, persona.title, "Operava Global", persona.alias, "www.operavaglobal.com"
  ].join("\n");
  const attemptId = crypto.randomUUID();
  const at = new Date().toISOString();
  await emailDb(env).prepare("INSERT INTO email_delivery_attempts (id,case_id,idempotency_key,provider,status,attempted_at) VALUES (?,?,?,?,?,?)")
    .bind(attemptId,caseId,idempotencyKey,"aws-ses-smtp","attempting",at).run();
  const from = DEPARTMENT_SENDERS[row.category] || DEPARTMENT_SENDERS.general;
  let messageId;
  try {
    const recipient = await decryptContactAddress(env,row.sender_ciphertext,row.sender_nonce);
    messageId = await smtpSend(env,recipient,from,"We received your inquiry — Ticket " + reference,body,{
      caseId:reference,fromName:persona.nickname.toUpperCase()+" FROM OPERAVA",
      preheader:"Your Operava inquiry has been received. Ticket "+reference+".",
      inReplyTo:row.provider_message_id,references:row.provider_message_id
    });
  } catch {
    await emailDb(env).prepare("UPDATE email_delivery_attempts SET status='outcome_unknown',error_code='acknowledgement_smtp_outcome_unknown' WHERE id=?").bind(attemptId).run().catch(()=>{});
    await audit(env,caseId,"email.acknowledgement_delivery_reconciliation_required",{errorCode:"acknowledgement_smtp_outcome_unknown",ticketNumber:reference}).catch(()=>{});
    await notifyOps(env,"acknowledgement","smtp_outcome_unknown",caseId);
    console.error("Acknowledgement delivery requires reconciliation.",{caseId,errorCode:"acknowledgement_smtp_outcome_unknown"});
    return {status:"outcome_unknown",ticketNumber:reference};
  }
  try {
    await emailDb(env).prepare("UPDATE email_delivery_attempts SET status='sent',provider_message_id=? WHERE id=?").bind(messageId,attemptId).run();
  } catch {
    await emailDb(env).prepare("UPDATE email_delivery_attempts SET status='outcome_unknown',error_code='acknowledgement_state_persist_failed' WHERE id=?").bind(attemptId).run().catch(()=>{});
    await audit(env,caseId,"email.acknowledgement_delivery_reconciliation_required",{errorCode:"acknowledgement_state_persist_failed",ticketNumber:reference}).catch(()=>{});
    await notifyOps(env,"acknowledgement","delivery_state_persist_failed",caseId);
    return {status:"outcome_unknown",ticketNumber:reference};
  }
  await audit(env,caseId,"email.acknowledgement_sent",{provider:"aws-ses-smtp",ticketNumber:reference,from}).catch(()=>{});
  return {status:"sent",ticketNumber:reference};
}
function htmlEscape(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function base64(s) { return btoa(unescape(encodeURIComponent(s))); }
async function smtpSend(env, to, from, subject, text, options = {}) {
  const allowedFrom = new Set([...Object.values(DEPARTMENT_SENDERS),"executive@operavaglobal.com"]);
  if (!validEmail(to) || !allowedFrom.has(String(from||"").toLowerCase())) throw new Error("SMTP address is not on the approved allowlist.");

  const [host, portRaw, region, username, password] = await Promise.all([
    env.SES_SMTP_HOST.get(), env.SES_SMTP_PORT.get(), env.SES_SMTP_REGION.get(),
    env.SES_SMTP_USERNAME.get(), env.SES_SMTP_PASSWORD.get()
  ]);
  const port = Number(portRaw);
  if (!host || ![465, 587].includes(port) || !region || !username || !password) throw new Error("SES SMTP configuration is incomplete or uses an unsupported port.");
  if (region !== "ap-southeast-2" || host !== "email-smtp.ap-southeast-2.amazonaws.com") throw new Error("SES SMTP endpoint and region do not match the approved Sydney configuration.");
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
    const html = renderOperavaEmail({bodyText:text,caseId:options.caseId||"",senderName:options.fromName||"OPERAVA GLOBAL",senderEmail:from,preheader:options.preheader||subject,assetBaseUrl:env.EMAIL_ASSET_BASE_URL||"https://media.operavaglobal.com"});
    const mime = [
      "From: =?UTF-8?B?" + base64(String(options.fromName||"OPERAVA GLOBAL").replace(/[\r\n]/g," ").slice(0,120)) + "?= <" + from + ">",
      "To: <" + to + ">",
      "Subject: =?UTF-8?B?" + base64(subject.replace(/[\r\n]/g, " ").slice(0, 180)) + "?=",
      "Date: " + new Date().toUTCString(),
      "Message-ID: " + messageId,
      ...(options.inReplyTo && cleanMessageId(options.inReplyTo) ? ["In-Reply-To: "+cleanMessageId(options.inReplyTo)] : []),
      ...(options.references ? ["References: "+String(options.references).split(/\s+/).map(cleanMessageId).filter(Boolean).slice(-20).join(" ")] : []),
      ...(options.listUnsubscribe ? ["List-Unsubscribe: <"+clean(options.listUnsubscribe)+">","List-Unsubscribe-Post: List-Unsubscribe=One-Click"] : []),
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
async function notifyOps(env, stage, errorCode, caseId = "") {
  const key = "email-handler-alert:" + String(stage).replace(/[^a-z0-9_-]/gi,"_") + ":" + String(errorCode).replace(/[^a-z0-9_-]/gi,"_");
  try {
    if (env.EMAIL_ALERTS) {
      if (await env.EMAIL_ALERTS.get(key)) return;
      await env.EMAIL_ALERTS.put(key, new Date().toISOString(), { expirationTtl: 1800 });
    }
    const target = await env.EMAIL_OPS_ALERT_TO?.get?.().catch(() => "");
    if (!validEmail(target)) {
      console.error("Email handler operational alert has no valid owner destination.", {stage,errorCode});
      return;
    }
    const from = env.OPS_ALERT_FROM || "executive@operavaglobal.com";
    const body = [
      "The Operava email handling service detected an operational issue.",
      "",
      "Worker: CEO_DASHBOARD_EMAILHANDLERS_WORKER",
      "Mode: test",
      "Stage: " + String(stage).slice(0,60),
      "Error code: " + String(errorCode).slice(0,100),
      caseId ? "Internal case reference: " + String(caseId).slice(0,80) : "",
      "Detected at (UTC): " + new Date().toISOString(),
      "",
      "No customer email body, OTP, attachment, password, token or personal contact details are included.",
      "Please review the Email Handling operational alerts and worker health in CEO Dashboard."
    ].filter(Boolean).join("\n");
    await smtpSend(env,target,from,"[Operava Email Handler] Operational attention required",body);
  } catch {
    console.error("Email handler alert delivery failed.", {stage,errorCode,alertDelivery:"unavailable"});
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
  const hasAttachment = /content-disposition:\s*attachment/i.test(raw) || /filename\s*=/i.test(raw);
  const securityAttachment = /filename\s*=\s*["']?[^;\r\n]*(?:otp|2fa|mfa|auth|security|passcode|verification)[^;\r\n]*/i.test(raw);
  const decision = categoryFor(to, subject, text, headers);
  const senderHash = await sha256(from,env);

  // OTP and authentication messages are forwarded before D1, R2, AI, MCP, logs or queue processing.
  if (decision.disposition === "OTP_SECURITY_FORWARD" || securityAttachment) {
    const otpForwardTo = typeof env.OTP_FORWARD_TO === "string" ? env.OTP_FORWARD_TO : await env.OTP_FORWARD_TO?.get?.();
    if (!otpForwardTo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(otpForwardTo)) {
      message.setReject("Secure OTP forwarding is not configured. Please retry later or contact the recipient by an approved channel.");
      console.error("OTP message rejected: secure forwarding destination is not configured.");
      await notifyOps(env,"otp-forwarding","restricted_destination_missing");
      return;
    }
    await message.forward(otpForwardTo);
    return;
  }

  if (decision.disposition === "UNSUBSCRIBE_SUPPRESS_AND_DELETE") {
    await emailDb(env).prepare("INSERT INTO email_suppressions (recipient_hash,scope,reason,source,created_at) VALUES (?,'marketing','unsubscribe','inbound-opt-out',?) ON CONFLICT(recipient_hash) DO UPDATE SET scope='marketing',reason='unsubscribe',source='inbound-opt-out'")
      .bind(senderHash,new Date().toISOString()).run();
    await emailDb(env).prepare("UPDATE email_contact_profiles SET consent_status='opted_out',email_ciphertext=NULL,email_nonce=NULL,updated_at=? WHERE sender_hash=?").bind(new Date().toISOString(),senderHash).run();
    message.setReject("Unsubscribe recorded. Message content was not retained.");
    return;
  }
  const existing = await emailDb(env).prepare("SELECT scope FROM email_suppressions WHERE recipient_hash=?").bind(senderHash).first();
  if (existing?.scope === "marketing" && decision.category === "marketing") {
    message.setReject("Suppressed sender. Marketing message content was discarded.");
    return;
  }
  if (decision.disposition === "DROP_SPAM" || decision.disposition === "DROP_IRRELEVANT_MARKETING") {
    message.setReject("Unsolicited or irrelevant marketing email rejected; content was not retained.");
    return;
  }

  const knownContact = await emailDb(env).prepare("SELECT status,expires_at FROM email_verified_contacts WHERE email_hash=?").bind(senderHash).first();
  const identityCheckStatus = knownContact?.status === "verified" && knownContact.expires_at > new Date().toISOString() ? "reused_verified_contact" : "required";
  const duplicate = await emailDb(env).prepare("SELECT id FROM email_cases WHERE provider_message_id=?").bind(providerId).first();
  if (duplicate?.id) return;
  const id = crypto.randomUUID();
  const receivedAt = new Date().toISOString();
  const delay = 5;
  const dueAt = minimumReplyDueAt(receivedAt);
  const rawKey = "quarantine/" + id + (hasAttachment ? ".txt" : ".eml");
  // Never persist unscanned attachment bytes. Keep only the text body and metadata for reviewer triage.
  const safeStoredBody = hasAttachment
    ? encoder.encode("From: "+from+"\r\nTo: "+to+"\r\nSubject: "+subject.slice(0,500)+"\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n"+text+"\n\n[Attachment omitted pending secure malware scanning.]")
    : rawBuffer;
  await env.EMAIL_RAW.put(rawKey,safeStoredBody,{
    httpMetadata:{contentType:hasAttachment?"text/plain":"message/rfc822"},
    customMetadata:{caseId:id,senderHash,category:decision.category,attachmentDetected:String(hasAttachment),attachmentStored:"false"}
  });
  try {
    const receipt = await emailDb(env).prepare("INSERT INTO email_ingress_receipts (provider_message_id,received_at,status,case_id) VALUES (?,?,'accepted',?) ON CONFLICT(provider_message_id) DO NOTHING RETURNING provider_message_id")
      .bind(providerId,receivedAt,id).first();
    if (!receipt?.provider_message_id) {
      await env.EMAIL_RAW.delete(rawKey);
      return;
    }
    await emailDb(env).prepare("INSERT INTO email_cases (id,provider_message_id,sender,recipient,subject,received_at,category,departments_json,priority,disposition,status,raw_object_key,response_due_at,sender_hash,requires_human_review,human_approval_status,created_at,updated_at,identity_check_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id,providerId,maskEmail(from),to,subject.slice(0,500),receivedAt,decision.category,JSON.stringify(decision.departments),decision.priority,decision.disposition,"queued",rawKey,dueAt,senderHash,1,"pending",receivedAt,receivedAt,identityCheckStatus).run();
    const encryptedSender = await encryptContactAddress(env,from);
    await emailDb(env).prepare("UPDATE email_cases SET sender_ciphertext=?,sender_nonce=?,sender_key_version=? WHERE id=?")
      .bind(encryptedSender.ciphertext,encryptedSender.nonce,encryptedSender.keyVersion,id).run();
    let threadKey = rootThreadKey(headers,providerId);
    const inReplyTo = headers["in-reply-to"] || null;
    if (inReplyTo && !headers.references) {
      const prior = await emailDb(env).prepare("SELECT thread_key FROM email_cases WHERE response_message_id=? OR provider_message_id=? ORDER BY received_at DESC LIMIT 1").bind(inReplyTo,inReplyTo).first();
      if (prior?.thread_key) threadKey = prior.thread_key;
    }
    const senderDisplayName = displayNameFromHeader(headers.from||"");
    await emailDb(env).prepare("UPDATE email_cases SET thread_key=?,in_reply_to=?,response_delay_minutes=?,sender_display_name=? WHERE id=?").bind(threadKey,inReplyTo,delay,senderDisplayName,id).run();
    await upsertContactProfile(env,senderHash,from,senderDisplayName,decision.category,receivedAt);
    await emailDb(env).prepare("UPDATE email_ingress_receipts SET status='persisted',case_id=? WHERE provider_message_id=?").bind(id,providerId).run();
    await audit(env,id,"email.accepted",{category:decision.category,departments:decision.departments,priority:decision.priority,responseDelayMinutes:delay,attachmentDetected:hasAttachment,attachmentContentStored:false,identityCheckStatus});
    for (const department of decision.departments) {
      await emailDb(env).prepare("INSERT INTO email_case_assignments (id,case_id,department,assignment_status,assigned_at) VALUES (?,?,?,'provisional',?)")
        .bind(crypto.randomUUID(),id,department,receivedAt).run();
    }
    await audit(env,id,"email.queued_for_ai_evaluation_and_human_approval",{reason:"immediate_department_routing_and_ai_review",minimumResponseMinutes:5,acknowledgement:"immediate"});
    try {
      await env.EMAIL_QUEUE.send({caseId:id,stage:"evaluate"});
    } catch {
      await audit(env,id,"email.initial_evaluation_enqueue_failed",{errorCode:"queue_enqueue_failed"});
      await notifyOps(env,"evaluation","queue_enqueue_failed",id);
    }
    await sendAcknowledgement(id,env,receivedAt);
  } catch (error) {
    await env.EMAIL_RAW.delete(rawKey).catch(()=>{});
    await emailDb(env).prepare("UPDATE email_ingress_receipts SET status='failed' WHERE provider_message_id=?").bind(providerId).run().catch(()=>{});
    await emailDb(env).prepare("INSERT INTO email_dead_letters (id,provider_message_id,failure_stage,error_code,attempts,first_failed_at,last_failed_at) VALUES (?,?,?,'ingress_processing_failed',1,?,?)")
      .bind(crypto.randomUUID(),providerId,"ingress",receivedAt,new Date().toISOString()).run().catch(()=>{});
    await notifyOps(env,"inbound","ingress_processing_failed",id);
    message.setReject("Operava email intake could not safely persist this message. Please retry later.");
    throw error;
  }
}

function requiredApprovalTypes(category) {
  const extra = {
    employment_verification: ["hr", "compliance"],
    application_status: ["hr"],
    recruitment: ["hr"],
    marketing: ["marketing"],
    compliance: ["compliance"],
    finance: ["finance"],
    partnership: [],
    service_offering: [],
    service_enquiry: [],
    technical_support: []
  }[category] || [];
  return [...extra, "gm"];
}
async function evaluateCase(caseId, env) {
  const row = await emailDb(env).prepare("SELECT * FROM email_cases WHERE id = ?").bind(caseId).first();
  if (!row || !["queued","awaiting_ai_review","awaiting_mcp_connection","awaiting_gm_approval"].includes(row.status)) return;
  const departments = JSON.parse(row.departments_json || "[]");
  if (!env.MCP_TOKEN) {
    const at = new Date().toISOString();
    await emailDb(env).prepare("UPDATE email_cases SET status='awaiting_mcp_connection',ai_status='pending',updated_at=? WHERE id=?").bind(at,caseId).run();
    await audit(env,caseId,"email.ai_review_held",{reason:"restricted_CEO_MCP_connection_unavailable"});
    return;
  }
  const mcp = await getMcpContext(env, departments, row.category);
  if (!mcp.connected) throw new Error("CEO_MCP unavailable; case held.");
  const rawObject = row.raw_object_key ? await env.EMAIL_RAW.get(row.raw_object_key) : null;
  const raw = rawObject ? await rawObject.text() : "";
  const parsed = parseHeaders(raw);
  const body = bodyText(parsed.body, parsed.headers);
  const memory = await loadThreadMemory(env,row,row.subject,body);
  const memoryContext = memory.matched ? [{role:memory.sameThread?"Recent messages in this exact email thread":"Relevant prior inquiry from this sender (separate case; context only)",summary:memory.summary,facts:memory.facts||[]}] : [];
  const fallbackDraft = responseText(row.category,"",mcp.contexts);
  const ai = await evaluateEmail(env,{
    category:row.category,priority:row.priority,departments,departmentContext:[...mcp.contexts,...memoryContext],conversationMemory:memory.matched?{sameThread:Boolean(memory.sameThread),relatedInquiry:Boolean(memory.relatedInquiry),summary:memory.summary}:null,
    subject:row.subject,bodyText:body,fallbackDraft,
    forceHumanReview:true
  });
  const evaluation = ai.evaluation;
  const at = new Date().toISOString();
  const finalDepartments = [...new Set([...departments,...(evaluation.suggested_departments||[])])].filter(x=>["finance","hr","sales","marketing","engineering","operations","support","analytics","legal","compliance"].includes(x));
  await emailDb(env).prepare("UPDATE email_cases SET departments_json=? WHERE id=?").bind(JSON.stringify(finalDepartments),caseId).run();
  await emailDb(env).prepare("UPDATE email_case_assignments SET assignment_status='pending' WHERE case_id=? AND assignment_status='provisional'").bind(caseId).run();
  for (const department of finalDepartments) {
    const exists = await emailDb(env).prepare("SELECT id FROM email_case_assignments WHERE case_id=? AND department=?").bind(caseId,department).first();
    if (!exists) await emailDb(env).prepare("INSERT INTO email_case_assignments (id,case_id,department,assignment_status,assigned_at) VALUES (?,?,?,'pending',?)").bind(crypto.randomUUID(),caseId,department,at).run();
  }
  const coordinated = await getMcpContext(env,finalDepartments,row.category);
  if (!coordinated.connected) throw new Error("CEO_MCP department coordination failed; draft held.");
  const draft = ensureExternalFooter(evaluation.draft_reply || responseText(row.category,"",coordinated.contexts),row.category);
  const draftHash = await sha256Hex(draft);
  await emailDb(env).prepare("INSERT INTO email_ai_evaluations (id,case_id,model,evaluation_status,summary,intent,risk,risk_flags_json,missing_verifications_json,suggested_departments_json,recommended_next_step,draft_reply,confidence,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(),caseId,"@cf/meta/llama-3.1-8b-instruct",ai.status,evaluation.summary,evaluation.intent,evaluation.risk,JSON.stringify(evaluation.risk_flags),JSON.stringify(evaluation.missing_verifications),JSON.stringify(evaluation.suggested_departments),evaluation.recommended_next_step,draft,evaluation.confidence,at).run();
  await emailDb(env).prepare("UPDATE email_cases SET status='awaiting_gm_approval',ai_status=?,ai_risk=?,ai_summary=?,ai_next_step=?,response_draft=?,response_subject=?,response_content_sha256=?,requires_human_review=1,human_approval_status='pending',updated_at=? WHERE id=?")
    .bind(ai.status,evaluation.risk,evaluation.summary,evaluation.recommended_next_step,draft,"Re: "+(row.subject||"Your message to Operava Global"),draftHash,at,caseId).run();
  await audit(env,caseId,"email.ai_evaluation_completed",{status:ai.status,risk:evaluation.risk,intent:evaluation.intent,confidence:evaluation.confidence,riskFlags:evaluation.risk_flags,missingVerifications:evaluation.missing_verifications,departmentContextCount:coordinated.contexts.length});
  await audit(env,caseId,"email.department_coordination_plan_created",{departments:finalDepartments,createdAfterAiEvaluation:true});
  await audit(env,caseId,"email.awaiting_executive_reviewer_approval",{reviewerGate:["gm","auditor"],requiredApprovals:requiredApprovalTypes(row.category)});
}
async function sendApprovedCase(caseId,env,message) {
  const row = await emailDb(env).prepare("SELECT * FROM email_cases WHERE id = ?").bind(caseId).first();
  if (!row || row.status !== "approved_pending_send") { message.ack(); return; }
  const configuredDueAt = row.response_due_at ? new Date(row.response_due_at).getTime() : 0;
  const minimumDueAt = new Date(minimumReplyDueAt(row.received_at)).getTime();
  const dueAt = Math.max(configuredDueAt,minimumDueAt);
  const remaining = Math.ceil((dueAt-Date.now())/1000);
  if (remaining > 0) { message.retry({delaySeconds:Math.min(remaining,900)}); return; }
  const currentHash = await sha256Hex(row.response_draft || "");
  if (!row.response_content_sha256 || currentHash !== row.response_content_sha256) {
    await emailDb(env).prepare("UPDATE email_cases SET status='awaiting_gm_approval',human_approval_status='pending',updated_at=? WHERE id=?").bind(new Date().toISOString(),caseId).run();
    await audit(env,caseId,"email.send_blocked",{reason:"approved_draft_hash_changed"});
    message.ack(); return;
  }
  const departments = JSON.parse(row.departments_json || "[]");
  const mcp = await getMcpContext(env,departments,row.category);
  if (!mcp.connected) throw new Error("CEO_MCP is not connected; send blocked.");
  const from = DEPARTMENT_SENDERS[row.category] || DEPARTMENT_SENDERS.general;
  const delivery = await emailDb(env).prepare("SELECT id,status FROM email_delivery_attempts WHERE idempotency_key=?").bind("case:"+caseId).first();
  if (delivery?.status === "sent") { message.ack(); return; }
  if (delivery?.status) {
    const at = new Date().toISOString();
    await emailDb(env).prepare("UPDATE email_cases SET status='delivery_reconciliation',last_error_code='smtp_outcome_requires_manual_reconciliation',updated_at=? WHERE id=?").bind(at,caseId).run();
    await audit(env,caseId,"email.delivery_held_for_manual_reconciliation",{previousAttemptStatus:delivery.status});
    message.ack(); return;
  }
  const at = new Date().toISOString();
  const attemptId = crypto.randomUUID();
  await emailDb(env).prepare("INSERT INTO email_delivery_attempts (id,case_id,idempotency_key,provider,status,attempted_at) VALUES (?,?,?,?,?,?)")
    .bind(attemptId,caseId,"case:"+caseId,"aws-ses-smtp","attempting",at).run();
  let messageId;
  try {
    const recipientAddress = await decryptContactAddress(env,row.sender_ciphertext,row.sender_nonce);
    const persona = PERSONAS[row.category] || PERSONAS.general;
    const inquiryDate = new Date(row.received_at || Date.now());
    const dateLabel = new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"long",year:"numeric",timeZone:"Asia/Manila"}).format(Number.isNaN(inquiryDate.getTime()) ? new Date() : inquiryDate);
    const caseReference = ticketNumber(caseId,row.received_at);
    const caseSubject = "CASE ID: " + caseReference + " - " + dateLabel;
    messageId = await smtpSend(env,recipientAddress,from,caseSubject,row.response_draft,{inReplyTo:row.in_reply_to||row.provider_message_id,references:row.in_reply_to||row.provider_message_id,caseId:caseReference,fromName:persona.nickname.toUpperCase()+" FROM OPERAVA",preheader:"An update regarding your Operava case "+caseReference+"."});
  } catch (error) {
    const failedAt = new Date().toISOString();
    await emailDb(env).prepare("UPDATE email_delivery_attempts SET status='outcome_unknown',error_code='smtp_outcome_unknown' WHERE id=?").bind(attemptId).run();
    await emailDb(env).prepare("UPDATE email_cases SET status='delivery_reconciliation',last_error_code='smtp_outcome_unknown',updated_at=? WHERE id=?").bind(failedAt,caseId).run();
    await audit(env,caseId,"email.delivery_outcome_unknown",{reason:"SMTP did not confirm a definitive result; automatic retry is disabled to prevent duplicate customer messages."});
    message.ack(); return;
  }
  await emailDb(env).prepare("UPDATE email_delivery_attempts SET status='sent',provider_message_id=? WHERE id=?").bind(messageId,attemptId).run();
  await emailDb(env).prepare("UPDATE email_cases SET status='responded',response_message_id=?,updated_at=? WHERE id=?").bind(messageId,new Date().toISOString(),caseId).run();
  await audit(env,caseId,"email.response_sent",{provider:"aws-ses-smtp",from,delayPolicy:"scheduled-at-max-of-five-minutes-after-intake-or-four-minutes-after-approval",approvedDraftHash:currentHash,departmentCount:departments.length});
  await rememberApprovedCase(env,{...row,id:caseId});
  message.ack();
}
async function handleQueued(batch, env) {
  for (const message of batch.messages) {
    const { caseId, stage } = message.body || {};
    try {
      if (stage === "send") { await sendApprovedCase(caseId,env,message); continue; }
      await evaluateCase(caseId,env);
      message.ack();
    } catch (error) {
      const at = new Date().toISOString();
      await emailDb(env).prepare("UPDATE email_cases SET last_error_code=?,updated_at=? WHERE id=?").bind(stage==="send"?"send_pipeline_retry":"evaluation_pipeline_retry",at,caseId).run().catch(()=>{});
      await audit(env,caseId,"email.queue_stage_failed",{stage,errorCode:stage==="send"?"send_pipeline_retry":"evaluation_pipeline_retry"});
      console.error("Email workflow stage failed; queued retry.",{caseId,stage,errorCode:"workflow_stage_failed"});
      await notifyOps(env,stage||"queue","workflow_stage_failed",caseId);
      message.retry({delaySeconds:60});
    }
  }
}
async function campaignSignalHash(env,department,category) {
  const result=await getMcpContext(env,[department],category);
  if(!result.connected||!Array.isArray(result.contexts)||!result.contexts.length) throw new Error("The department has not supplied an active CEO_MCP context signal.");
  return await sha256Hex(JSON.stringify(result.contexts));
}
async function campaignContentHash(env,campaign) {
  const template=await emailDb(env).prepare("SELECT subject_template,body_template,version FROM email_templates WHERE template_key=? AND active=1").bind(campaign.template_key).first();
  if(!template) throw new Error("Campaign template is missing or inactive.");
  return {template,hash:await sha256Hex(JSON.stringify({
    campaign_id:campaign.campaign_id,department:campaign.department,campaign_name:campaign.campaign_name,
    region_code:campaign.region_code,country_code:campaign.country_code,locale:campaign.locale,timezone:campaign.timezone,
    holiday_key:campaign.holiday_key,template_key:campaign.template_key,template_version:template.version,
    audience_segment:campaign.audience_segment,consent_snapshot_ref:campaign.consent_snapshot_ref,
    scheduled_at:campaign.scheduled_at,department_signal_hash:campaign.department_signal_hash
  }))};
}
async function campaignEvent(env,campaignId,eventType,actor,details={}) {
  await emailDb(env).prepare("INSERT INTO email_campaign_events (id,campaign_id,event_type,event_at,actor,details_json) VALUES (?,?,?,?,?,?)")
    .bind(crypto.randomUUID(),campaignId,eventType,new Date().toISOString(),actor,JSON.stringify(details)).run();
}
async function finishCampaignIfDone(env,campaignId) {
  const counts=await emailDb(env).prepare("SELECT SUM(CASE WHEN status='queued' THEN 1 ELSE 0 END) AS queued,SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed FROM email_campaign_recipients WHERE campaign_id=?").bind(campaignId).first();
  if(Number(counts?.queued||0)===0) {
    const status=Number(counts?.failed||0)>0?"blocked":"sent";
    await emailDb(env).prepare("UPDATE email_campaign_schedules SET status=?,updated_at=? WHERE campaign_id=? AND status='sending'").bind(status,new Date().toISOString(),campaignId).run();
    await campaignEvent(env,campaignId,status==="sent"?"campaign.sent":"campaign.completed_with_failures","system",{failedRecipients:Number(counts?.failed||0)});
  }
}
async function sendCampaignRecipient(campaignId,recipientId,env,message) {
  const campaign=await emailDb(env).prepare("SELECT * FROM email_campaign_schedules WHERE campaign_id=?").bind(campaignId).first();
  const recipient=await emailDb(env).prepare("SELECT * FROM email_campaign_recipients WHERE id=? AND campaign_id=?").bind(recipientId,campaignId).first();
  if(!campaign||campaign.status!=="sending"||!recipient||recipient.status!=="queued") { message.ack(); return; }
  const profile=await emailDb(env).prepare("SELECT display_name,contact_type,country_code,consent_status,marketing_consent_at,marketing_consent_evidence_ref FROM email_contact_profiles WHERE sender_hash=?").bind(recipient.recipient_hash).first();
  const suppressed=await emailDb(env).prepare("SELECT recipient_hash FROM email_suppressions WHERE recipient_hash=? AND scope IN ('marketing','all_non_transactional')").bind(recipient.recipient_hash).first();
  if(!profile||profile.consent_status!=="opted_in"||!profile.marketing_consent_at||!profile.marketing_consent_evidence_ref||suppressed) {
    await emailDb(env).prepare("UPDATE email_campaign_recipients SET status='suppressed' WHERE id=? AND status='queued'").bind(recipientId).run();
    await campaignEvent(env,campaignId,"campaign.recipient_suppressed","system",{recipientHash:recipient.recipient_hash,reason:"consent_or_suppression_check"});
    await finishCampaignIfDone(env,campaignId);
    message.ack(); return;
  }
  const claim=await emailDb(env).prepare("UPDATE email_campaign_recipients SET status='failed' WHERE id=? AND status='queued'").bind(recipientId).run();
  if(Number(claim?.meta?.changes||0)!==1) { message.ack(); return; }
  const base=String(env.EMAIL_PUBLIC_BASE_URL||"").replace(/\/+$/,"");
  if(!base||!base.startsWith("https://")) {
    await campaignEvent(env,campaignId,"campaign.delivery_blocked","system",{reason:"unsubscribe_public_base_missing"});
    await finishCampaignIfDone(env,campaignId);
    message.ack(); return;
  }
  try {
    const email=await decryptContactAddress(env,recipient.recipient_ciphertext,recipient.recipient_nonce);
    const tokenBytes=crypto.getRandomValues(new Uint8Array(32));
    const token=base64Bytes(tokenBytes).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
    const tokenHash=await sha256Hex(token);
    const at=new Date().toISOString();
    await emailDb(env).prepare("INSERT INTO email_unsubscribe_tokens (token_hash,sender_hash,campaign_id,created_at,expires_at,status) VALUES (?,?,?,?,?,'active')")
      .bind(tokenHash,recipient.recipient_hash,campaignId,at,new Date(Date.now()+365*86400000).toISOString()).run();
    const unsubscribeUrl=base+"/unsubscribe/"+token;
    const template=await emailDb(env).prepare("SELECT subject_template,body_template FROM email_templates WHERE template_key=? AND active=1").bind(campaign.template_key).first();
    if(!template) throw new Error("Campaign template is unavailable.");
    const personas={
      hr:{name:"Joan",title:"Recruitment Assistant",alias:"talents@operavaglobal.com"},
      sales:{name:"Kai",title:"Partnerships Coordinator",alias:"partnerships@operavaglobal.com"},
      marketing:{name:"Mira",title:"Marketing Coordinator",alias:"partnerships@operavaglobal.com"},
      support:{name:"Lyn",title:"Customer Service Representative",alias:"cs@operavaglobal.com"}
    };
    const persona=personas[campaign.department]||personas.marketing;
    const replace=(value)=>String(value||"")
      .replace(/\{\{recipient_name\}\}/g,clean(profile.display_name||"there"))
      .replace(/\{\{holiday_name\}\}/g,clean(campaign.holiday_key||"the holiday season"))
      .replace(/\{\{persona_name\}\}/g,persona.name)
      .replace(/\{\{persona_title\}\}/g,persona.title)
      .replace(/\{\{department_alias\}\}/g,persona.alias)
      .replace(/\{\{unsubscribe_link\}\}/g,unsubscribeUrl);
    const from=persona.alias;
    const messageId=await smtpSend(env,email,from,replace(template.subject_template),replace(template.body_template),{listUnsubscribe:unsubscribeUrl,fromName:persona.name.toUpperCase()+" FROM OPERAVA",preheader:"An update from Operava Global."});
    await emailDb(env).prepare("UPDATE email_campaign_recipients SET status='sent',provider_message_id=?,sent_at=? WHERE id=?").bind(messageId,new Date().toISOString(),recipientId).run();
    await campaignEvent(env,campaignId,"campaign.recipient_sent","system",{recipientHash:recipient.recipient_hash,providerMessageId:messageId});
  } catch {
    await campaignEvent(env,campaignId,"campaign.recipient_failed","system",{recipientHash:recipient.recipient_hash,reason:"delivery_or_render_failure; manual review required"});
  }
  await finishCampaignIfDone(env,campaignId);
  message.ack();
}
async function processDueCampaigns(env) {
  const now=new Date().toISOString();
  const due=await emailDb(env).prepare("SELECT * FROM email_campaign_schedules WHERE status='scheduled' AND scheduled_at<=? ORDER BY scheduled_at LIMIT 20").bind(now).all();
  for(const campaign of due.results||[]) {
    let signal;
    try { signal=await campaignSignalHash(env,campaign.department,campaign.category); }
    catch {
      await emailDb(env).prepare("UPDATE email_campaign_schedules SET status='blocked',updated_at=? WHERE campaign_id=? AND status='scheduled'").bind(now,campaign.campaign_id).run();
      await campaignEvent(env,campaign.campaign_id,"campaign.blocked","system",{reason:"department_signal_unavailable"});
      continue;
    }
    if(signal!==campaign.department_signal_hash) {
      await emailDb(env).prepare("UPDATE email_campaign_schedules SET status='blocked',updated_at=? WHERE campaign_id=? AND status='scheduled'").bind(now,campaign.campaign_id).run();
      await campaignEvent(env,campaign.campaign_id,"campaign.blocked","system",{reason:"department_signal_changed_since_approval"});
      continue;
    }
    await emailDb(env).prepare("UPDATE email_campaign_schedules SET status='sending',updated_at=? WHERE campaign_id=? AND status='scheduled'").bind(now,campaign.campaign_id).run();
    await campaignEvent(env,campaign.campaign_id,"campaign.send_started","system",{scheduledAt:campaign.scheduled_at});
  }
  const active=await emailDb(env).prepare("SELECT campaign_id FROM email_campaign_schedules WHERE status='sending' LIMIT 20").all();
  for(const campaign of active.results||[]) {
    const queued=await emailDb(env).prepare("SELECT id FROM email_campaign_recipients WHERE campaign_id=? AND status='queued' LIMIT 100").bind(campaign.campaign_id).all();
    for(const recipient of queued.results||[]) {
      await env.EMAIL_QUEUE.send({stage:"campaign_send",campaignId:campaign.campaign_id,recipientId:recipient.id});
    }
  }
}
async function unsubscribeEndpoint(request,env,url) {
  const token=url.pathname.split("/").pop()||"";
  if(!/^[A-Za-z0-9_-]{30,80}$/.test(token)) return new Response("Invalid unsubscribe link.",{status:404});
  const tokenHash=await sha256Hex(token);
  const record=await emailDb(env).prepare("SELECT sender_hash,campaign_id,status,expires_at FROM email_unsubscribe_tokens WHERE token_hash=?").bind(tokenHash).first();
  if(!record||record.status!=="active"||(record.expires_at&&record.expires_at<new Date().toISOString())) return new Response("This unsubscribe link is invalid or has expired.",{status:404});
  if(request.method==="GET") {
    return new Response("<!doctype html><html><meta charset='utf-8'><title>Unsubscribe</title><body style='font:16px Arial;max-width:560px;margin:48px auto;padding:20px'><h2>Unsubscribe from Operava Global marketing emails</h2><p>Confirm below to stop future marketing emails to this address.</p><form method='post'><button style='padding:10px 18px'>Confirm unsubscribe</button></form></body></html>",{headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
  }
  if(request.method!=="POST") return new Response("Method not allowed.",{status:405});
  const at=new Date().toISOString();
  await emailDb(env).prepare("INSERT INTO email_suppressions (recipient_hash,scope,reason,source,created_at) VALUES (?,'marketing','unsubscribe','one-click-campaign',?) ON CONFLICT(recipient_hash) DO UPDATE SET scope='marketing',reason='unsubscribe',source='one-click-campaign',created_at=excluded.created_at")
    .bind(record.sender_hash,at).run();
  await emailDb(env).prepare("UPDATE email_contact_profiles SET consent_status='opted_out',email_ciphertext=NULL,email_nonce=NULL,marketing_consent_at=NULL,marketing_consent_evidence_ref=NULL,updated_at=? WHERE sender_hash=?").bind(at,record.sender_hash).run();
  await emailDb(env).prepare("UPDATE email_campaign_recipients SET status='suppressed' WHERE recipient_hash=? AND status='queued'").bind(record.sender_hash).run();
  await emailDb(env).prepare("UPDATE email_unsubscribe_tokens SET status='used',used_at=? WHERE token_hash=?").bind(at,tokenHash).run();
  if(record.campaign_id) await campaignEvent(env,record.campaign_id,"campaign.unsubscribe_confirmed","external",{senderHash:record.sender_hash});
  return new Response("You have been unsubscribed from Operava Global marketing emails.",{headers:{"content-type":"text/plain; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
}
async function reviewApi(request,env,url) {
  // Require a private server-to-server credential in addition to the Access JWT.
  // This prevents a dashboard Access assertion from being replayed directly against the public Worker URL.
  const expectedProxyToken = await env.EMAIL_REVIEW_PROXY_TOKEN?.get?.().catch(() => "");
  const suppliedProxyToken = request.headers.get("x-operava-email-proxy-token") || "";
  if (!expectedProxyToken || expectedProxyToken.length < 32 || suppliedProxyToken.length < 32 || suppliedProxyToken.length > 256) {
    return Response.json({error:"Email review proxy authentication is unavailable."},{status:503});
  }
  const [expectedDigest, suppliedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(expectedProxyToken)),
    crypto.subtle.digest("SHA-256", encoder.encode(suppliedProxyToken))
  ]);
  const expectedBytes = new Uint8Array(expectedDigest);
  const suppliedBytes = new Uint8Array(suppliedDigest);
  let proxyMismatch = expectedProxyToken.length === suppliedProxyToken.length ? 0 : 1;
  for (let i=0;i<expectedBytes.length;i++) proxyMismatch |= expectedBytes[i] ^ suppliedBytes[i];
  if (proxyMismatch !== 0) return Response.json({error:"Email review proxy authentication failed."},{status:401});

  const path = url.pathname;
  const isQueue = path === "/api/review-queue";
  const caseMatch = path.match(/^\/api\/cases\/([a-f0-9-]+)(?:\/(approve|gm-unavailable|ai-evaluate|draft|verify-contact|verify-evidence|document))?$/i);
  const allowed = ["gm","auditor","ceo","hr","compliance","finance","sales","support","marketing","operations","engineering","legal","analytics"];
  const auth = await requireReviewer(request,env,allowed);
  if (!auth.ok) return Response.json({error:auth.error},{status:auth.status});
  const actor = auth.identity.email;
  const roles = auth.roles;
  const documentDownload = path.match(/^\/api\/documents\/(OPV-[A-Z0-9-]+)\.pdf$/);
  if (request.method === "GET" && documentDownload) {
    if (!roles.some(role=>["hr","compliance","gm","ceo"].includes(role))) return Response.json({error:"Document access is restricted."},{status:403});
    const record = await emailDb(env).prepare("SELECT object_key,reference_number FROM email_generated_documents WHERE reference_number=? AND status='valid'").bind(documentDownload[1]).first();
    if (!record) return Response.json({error:"Document not found."},{status:404});
    const object = await env.EMAIL_DOCUMENTS.get(record.object_key);
    if (!object) return Response.json({error:"Document content is unavailable."},{status:404});
    return new Response(object.body,{headers:{"content-type":"application/pdf","content-disposition":"attachment; filename=\""+record.reference_number+".pdf\"","cache-control":"private, no-store","x-content-type-options":"nosniff"}});
  }
  if (request.method === "POST" && path === "/api/smtp-test") {
    if (!roles.includes("gm") && !roles.includes("ceo")) return Response.json({error:"GM or CEO role required."},{status:403});
    const payload = await request.json().catch(()=>({}));
    const recipient = String(payload.to || "").trim().toLowerCase();
    if (!validEmail(recipient)) return Response.json({error:"A valid test recipient address is required."},{status:400});
    const testId = "SMTP-" + crypto.randomUUID().replace(/-/g,"").slice(0,10).toUpperCase();
    const subject = "OPERAVA SMTP TEMPLATE TEST - " + testId;
    const body = [
      "Hello,",
      "",
      "This is an authorized SMTP connectivity test from the OPERAVA CEO Dashboard Email Handler Worker.",
      "It verifies the Cloudflare Secrets Store SES SMTP bindings, SMTP authentication, verified sender identity, and mandatory branded HTML rendering.",
      "",
      "Test reference: " + testId,
      "No customer action is required.",
      "",
      "Kind regards,",
      "LYN FROM OPERAVA"
    ].join("\n");
    try {
      const messageId = await smtpSend(env,recipient,"cs@operavaglobal.com",subject,body,{
        caseId:testId,
        fromName:"LYN FROM OPERAVA",
        preheader:"Authorized OPERAVA SES SMTP connectivity and branding test."
      });
      return Response.json({ok:true,provider:"aws-ses-smtp",recipient,from:"cs@operavaglobal.com",testId,messageId,template:"mandatory-operava-general",status:"smtp_accepted"},{headers:{"cache-control":"no-store"}});
    } catch (error) {
      console.error("Authorized SMTP test failed.",{errorCode:String(error?.message||"smtp_test_failed").slice(0,160)});
      return Response.json({ok:false,provider:"aws-ses-smtp",testId,error:"SMTP test failed. Check Worker secrets, SES SMTP credentials, region, sender verification, and SES sandbox recipient restrictions."},{status:502,headers:{"cache-control":"no-store"}});
    }
  }
  if (request.method === "GET" && isQueue) {
    const statuses = url.searchParams.get("status") === "all" ? "1=1" : "status IN ('queued','awaiting_gm_approval','awaiting_ceo_approval','awaiting_mcp_connection','awaiting_ai_review','approved_pending_send','delivery_reconciliation')";
    const roleDepartment = {hr:"hr",compliance:"compliance",finance:"finance",sales:"sales",support:"support",marketing:"marketing",operations:"operations",engineering:"engineering",legal:"legal",analytics:"analytics"};
    const visible = roles.includes("gm") || roles.includes("auditor") || roles.includes("ceo") ? "1=1" : roles.filter(role=>roleDepartment[role]).map(role=>"%"+JSON.stringify(roleDepartment[role])+"%").map(pattern=>"departments_json LIKE '"+pattern+"'").join(" OR ") || "0=1";
    const rows = await emailDb(env).prepare("SELECT id,sender,recipient,subject,received_at,category,departments_json,priority,status,ai_status,ai_risk,ai_summary,ai_next_step,response_due_at,escalation_reason FROM email_cases WHERE ("+statuses+") AND ("+visible+") ORDER BY CASE priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,received_at LIMIT 100").all();
    return Response.json({cases:rows.results||[],count:(rows.results||[]).length});
  }
  if (request.method === "POST" && path === "/api/ai-playground/evaluate") {
    if (!roles.includes("gm") && !roles.includes("ceo")) return Response.json({error:"GM or CEO role required."},{status:403});
    const payload = await request.json().catch(()=>({}));
    const subject = String(payload.subject||"").slice(0,500);
    const bodyTextValue = String(payload.bodyText||"").slice(0,6000);
    const category = String(payload.category||"general");
    const priority = String(payload.priority||"medium");
    if (!subject && !bodyTextValue) return Response.json({error:"Provide a subject or message body for evaluation."},{status:400});
    const allowedCategories = ["recruitment","application_status","employment_verification","service_enquiry","service_offering","partnership","compliance","finance","technical_support","marketing","general","vip"];
    if (!allowedCategories.includes(category) || !["critical","high","medium","low"].includes(priority)) return Response.json({error:"Unsupported category or priority."},{status:400});
    const ai = await evaluateEmail(env,{category,priority,departments:[],subject,bodyText:bodyTextValue,fallbackDraft:"Thank you for contacting Operava Global. Your message has been received and will be reviewed by the appropriate team.",forceHumanReview:true});
    return Response.json({status:ai.status,mode:"evaluation-only",evaluation:ai.evaluation,automatedActionsPermitted:false});
  }
  if (request.method === "GET" && path === "/api/dead-letters") {
    if (!roles.includes("gm") && !roles.includes("ceo")) return Response.json({error:"GM or CEO role required."},{status:403});
    const rows = await emailDb(env).prepare("SELECT id,provider_message_id,failure_stage,error_code,attempts,first_failed_at,last_failed_at,resolved_at FROM email_dead_letters WHERE resolved_at IS NULL ORDER BY last_failed_at DESC LIMIT 100").all();
    return Response.json({items:rows.results||[],count:(rows.results||[]).length});
  }
  if (request.method === "GET" && path === "/api/ai-playground") {
    return Response.json({
      configured:Boolean(env.AI),
      model:"@cf/meta/llama-3.1-8b-instruct",
      mode:"evaluation-and-draft-only",
      guardrails:["External email is treated as untrusted input","Sensitive identifiers are redacted before model evaluation","AI cannot call tools, update records, approve cases or send messages","A General Manager or Auditor approval is required for ordinary business replies","HR and Compliance approvals remain mandatory for employment verification","GM-unavailable or overdue cases escalate to CEO review"],
      sequence:["classify_and_create_ticket","send_branded_acknowledgement_immediately","queue_department_routing_and_AI_evaluation","retrieve_department_context_from_CEO_MCP","redact_minimum_necessary_content","AI_evaluate_and_create_draft","GM_or_Auditor_and_required_sensitive_department_approvals","wait_until_max_of_receipt_plus_5_minutes_or_approval_plus_4_minutes","SES_delivery"]
    });
  }
  if (!caseMatch) return Response.json({error:"Not found."},{status:404});
  const [,caseId,action] = caseMatch;
  const row = await emailDb(env).prepare("SELECT * FROM email_cases WHERE id=?").bind(caseId).first();
  if (!row) return Response.json({error:"Case not found."},{status:404});
  const roleDepartment = {hr:"hr",compliance:"compliance",finance:"finance",sales:"sales",support:"support"};
  const isExecutiveReviewer = roles.includes("gm") || roles.includes("auditor") || roles.includes("ceo");
  const departments = JSON.parse(row.departments_json || "[]");
  const canSeeDepartment = roles.some(role => roleDepartment[role] && departments.includes(roleDepartment[role]));
  if (!isExecutiveReviewer && !canSeeDepartment) return Response.json({error:"This case is outside your department authorization."},{status:403});
  if (request.method === "GET" && !action) {
    const latest = await emailDb(env).prepare("SELECT * FROM email_ai_evaluations WHERE case_id=? ORDER BY created_at DESC LIMIT 1").bind(caseId).first();
    const approvals = await emailDb(env).prepare("SELECT approval_type,decision,approver_email,decision_at,content_sha256 FROM email_approvals WHERE case_id=? ORDER BY decision_at").bind(caseId).all();
    const evidence = await emailDb(env).prepare("SELECT evidence_type,verification_status,evidence_reference,verified_by,verified_at,expires_at,notes FROM email_verification_evidence WHERE case_id=? ORDER BY verified_at").bind(caseId).all();
    const rawObject = row.raw_object_key ? await env.EMAIL_RAW.get(row.raw_object_key) : null;
    const parsed = rawObject ? parseHeaders(await rawObject.text()) : {headers:{},body:""};
    return Response.json({case:{id:row.id,ticketNumber:ticketNumber(row.id,row.received_at),sender:row.sender,recipient:row.recipient,subject:row.subject,receivedAt:row.received_at,category:row.category,departments:JSON.parse(row.departments_json||"[]"),priority:row.priority,status:row.status,aiStatus:row.ai_status,aiRisk:row.ai_risk,aiSummary:row.ai_summary,aiNextStep:row.ai_next_step,draft:row.response_draft,draftHash:row.response_content_sha256,requiredApprovals:requiredApprovalTypes(row.category),reviewerGate:["gm","auditor"],escalationReason:row.escalation_reason,identityCheckStatus:row.identity_check_status,bodyPreview:bodyText(parsed.body,parsed.headers).slice(0,6000)},aiEvaluation:latest,approvals:approvals.results||[],verificationEvidence:evidence.results||[]});
  }
  if (request.method !== "POST") return Response.json({error:"Method not allowed."},{status:405});
  const payload = await request.json().catch(()=>({}));
  if (action === "document") {
    if (!roles.some(role=>["hr","compliance","gm","ceo"].includes(role))) return Response.json({error:"HR, Compliance, GM or CEO role required."},{status:403});
    if (row.status !== "responded") return Response.json({error:"A document can be generated only after the case response and required approvals are complete."},{status:409});
    const approvalRows = await emailDb(env).prepare("SELECT approval_type,decision,content_sha256 FROM email_approvals WHERE case_id=? AND content_sha256=?").bind(caseId,row.response_content_sha256||"").all();
    const approved = new Set((approvalRows.results||[]).filter(x=>x.decision==="approved").map(x=>x.approval_type));
    const required = requiredApprovalTypes(row.category).filter(type=>type!=="gm");
    const reviewerGate = approved.has("gm") || approved.has("auditor") || approved.has("ceo");
    if (!required.every(type=>approved.has(type)) || !reviewerGate) return Response.json({error:"A GM or Auditor approval and any mandatory HR/Compliance/department approvals for the exact response version are required."},{status:409});
    const title = String(payload.title||"Operava Global Correspondence").slice(0,120);
    const body = String(payload.body||"").trim().slice(0,12000);
    if (!body || /\b(?:otp|one[- ]time code|password|passcode|banking password|card security code)\b/i.test(body)) return Response.json({error:"Provide document text without credentials or authentication secrets."},{status:400});
    const at = new Date().toISOString();
    const referenceNumber = "OPV-"+at.slice(0,10).replace(/-/g,"")+"-"+crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase().slice(0,6).padStart(6,"0");
    const tokenBytes = crypto.getRandomValues(new Uint8Array(24));
    const token = base64Bytes(tokenBytes).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
    const verifyUrl = new URL("/verify/"+token,request.url).toString();
    const expiresAt = payload.expiresInDays ? new Date(Date.now()+Math.min(365,Math.max(1,Number(payload.expiresInDays)))*86400000).toISOString() : null;
    const pdf = createUnsignedPdf({title,referenceNumber,issuedAt:at,body,verifyUrl});
    const digest = await crypto.subtle.digest("SHA-256",pdf);
    const contentHash = [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
    const objectKey = "documents/"+referenceNumber+".pdf";
    await env.EMAIL_DOCUMENTS.put(objectKey,pdf,{httpMetadata:{contentType:"application/pdf",cacheControl:"private, no-store"},customMetadata:{referenceNumber,contentHash,signatureStatus:"unsigned"}});
    await emailDb(env).prepare("INSERT INTO email_generated_documents (document_id,reference_number,document_type,subject_hash,content_sha256,object_key,verification_token_hash,issued_at,expires_at,created_by,signature_status,status) VALUES (?,?,?,?,?,?,?,?,?,?,'unsigned','valid')")
      .bind(crypto.randomUUID(),referenceNumber,String(payload.documentType||row.category).slice(0,80),row.sender_hash,contentHash,objectKey,await sha256Hex(token),at,expiresAt,actor).run();
    await audit(env,caseId,"email.unsigned_pdf_document_created",{referenceNumber,documentType:String(payload.documentType||row.category).slice(0,80),contentHash,signatureStatus:"unsigned"});
    return Response.json({ok:true,referenceNumber,contentHash,signatureStatus:"unsigned",verificationUrl:verifyUrl,downloadUrl:"/api/documents/"+referenceNumber+".pdf"});
  }
  if (action === "gm-unavailable") {
    if (!roles.includes("gm") && !roles.includes("ceo")) return Response.json({error:"GM or CEO role required."},{status:403});
    const reason = String(payload.reason||"General Manager is unable to handle this case.").slice(0,500);
    const at = new Date().toISOString();
    await emailDb(env).prepare("UPDATE email_cases SET status='awaiting_ceo_approval',escalation_reason=?,updated_at=? WHERE id=?").bind(reason,at,caseId).run();
    await emailDb(env).prepare("INSERT INTO email_review_escalations (id,case_id,from_role,to_role,reason,status,created_at) VALUES (?,?,?,'ceo',?,'open',?)").bind(crypto.randomUUID(),caseId,roles.includes("gm")?"gm":"system",reason,at).run();
    await audit(env,caseId,"email.escalated_to_ceo",{reason,initiatedBy:actor});
    return Response.json({ok:true,status:"awaiting_ceo_approval"});
  }
  if (action === "draft") {
    if (!roles.includes("gm") && !roles.includes("auditor") && !roles.includes("ceo")) return Response.json({error:"GM, Auditor or CEO role required to edit the response draft."},{status:403});
    const draft = String(payload.draft||"").trim().slice(0,6000);
    if (!draft) return Response.json({error:"Draft cannot be empty."},{status:400});
    const hash = await sha256Hex(draft);
    const at = new Date().toISOString();
    await emailDb(env).prepare("UPDATE email_cases SET response_draft=?,response_content_sha256=?,human_approval_status='pending',status='awaiting_gm_approval',updated_at=? WHERE id=?").bind(draft,hash,at,caseId).run();
    await audit(env,caseId,"email.draft_updated",{updatedBy:actor,contentHash:hash,previousApprovalsInvalidated:true});
    return Response.json({ok:true,contentHash:hash,approvalReset:true});
  }
  if (action === "verify-contact") {
    if (!roles.some(role=>["gm","ceo","hr","compliance","sales","support"].includes(role))) return Response.json({error:"Authorized reviewer role required."},{status:403});
    if (["employment_verification","application_status"].includes(row.category) && !roles.some(role=>["gm","ceo","hr","compliance"].includes(role))) return Response.json({error:"HR, Compliance, GM or CEO role required for applicant or employment identity checks."},{status:403});
    const level = String(payload.level||"email_identity");
    if (!["email_identity","authorized_contact"].includes(level)) return Response.json({error:"Unsupported verification level."},{status:400});
    if (level==="authorized_contact" && !roles.some(role=>["hr","compliance","gm","ceo"].includes(role))) return Response.json({error:"HR, Compliance, GM or CEO role required for authorized-contact verification."},{status:403});
    const days = Math.max(1,Math.min(90,Number(payload.validDays)||30));
    const at = new Date().toISOString();
    const expiry = new Date(Date.now()+days*86400000).toISOString();
    await emailDb(env).prepare("INSERT INTO email_verified_contacts (email_hash,verification_level,verified_at,expires_at,verified_by,source_case_id,status) VALUES (?,?,?,?,?,?,'verified') ON CONFLICT(email_hash) DO UPDATE SET verification_level=excluded.verification_level,verified_at=excluded.verified_at,expires_at=excluded.expires_at,verified_by=excluded.verified_by,source_case_id=excluded.source_case_id,status='verified'")
      .bind(row.sender_hash,level,at,expiry,actor,caseId).run();
    await emailDb(env).prepare("UPDATE email_cases SET identity_check_status='verified_by_reviewer',updated_at=? WHERE id=?").bind(at,caseId).run();
    await audit(env,caseId,"email.sender_identity_verified",{level,validDays:days,verifiedBy:actor});
    return Response.json({ok:true,level,expiresAt:expiry,note:"This verifies the sender email identity only; legal authority, employee consent and sensitive disclosure approvals remain separate."});
  }
  if (action === "verify-evidence") {
    if (!roles.some(role=>["hr","compliance","gm","ceo"].includes(role))) return Response.json({error:"HR, Compliance, GM or CEO role required."},{status:403});
    const evidenceType = String(payload.evidenceType||"");
    const verificationStatus = String(payload.verificationStatus||"");
    const evidenceReference = String(payload.evidenceReference||"").trim().slice(0,160);
    const allowedTypes = ["requester_authority","purpose","employee_consent","legal_basis","document_authenticity","document_integrity"];
    if (row.category!=="employment_verification" || !allowedTypes.includes(evidenceType) || !["verified","not_applicable","rejected"].includes(verificationStatus) || !evidenceReference) return Response.json({error:"Invalid employment verification evidence record."},{status:400});
    if (["employee_consent","legal_basis","requester_authority","purpose","document_authenticity","document_integrity"].includes(evidenceType) && !roles.some(role=>["hr","compliance"].includes(role))) return Response.json({error:"HR or Compliance must record verification evidence."},{status:403});
    if (evidenceType==="legal_basis" && !roles.includes("compliance")) return Response.json({error:"Only Compliance may validate a legal basis."},{status:403});
    const at = new Date().toISOString();
    const expiresAt = payload.expiresAt ? new Date(payload.expiresAt).toISOString() : null;
    await emailDb(env).prepare("INSERT INTO email_verification_evidence (id,case_id,evidence_type,verification_status,evidence_reference,verified_by,verified_at,expires_at,notes) VALUES (?,?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),caseId,evidenceType,verificationStatus,evidenceReference,actor,at,expiresAt,String(payload.notes||"").slice(0,500)).run();
    await audit(env,caseId,"email.verification_evidence_recorded",{evidenceType,verificationStatus,recordedBy:actor});
    return Response.json({ok:true,evidenceType,verificationStatus,note:"Only evidence reference and review outcome are stored; document contents and sensitive personal data are not copied into this record."});
  }
  if (action === "ai-evaluate") {
    if (!roles.includes("gm") && !roles.includes("ceo")) return Response.json({error:"GM or CEO role required."},{status:403});
    await env.EMAIL_QUEUE.send({caseId,stage:"evaluate"});
    return Response.json({ok:true,status:"evaluation_queued"});
  }
  if (action === "approve") {
    const type = String(payload.approvalType||"gm").toLowerCase();
    const decision = String(payload.decision||"approved").toLowerCase();
    const permitted = {gm:"gm",auditor:"auditor",ceo:"ceo",hr:"hr",compliance:"compliance",finance:"finance",sales:"sales",support:"support",marketing:"marketing"};
    if (!permitted[type] || !["approved","rejected","needs_changes"].includes(decision)) return Response.json({error:"Invalid approval type or decision."},{status:400});
    if (!roles.includes(type)) return Response.json({error:"Reviewer role does not match approval type."},{status:403});
    if (type==="ceo" && row.status!=="awaiting_ceo_approval") return Response.json({error:"CEO approval is only available for escalated cases."},{status:409});
    const draftHash = await sha256Hex(row.response_draft||"");
    if (!row.response_draft || draftHash!==row.response_content_sha256) return Response.json({error:"Draft integrity check failed. Re-evaluate or edit the draft before approval."},{status:409});
    const at = new Date().toISOString();
    await emailDb(env).prepare("INSERT INTO email_approvals (id,case_id,approval_type,approver_email,decision,content_sha256,decision_at,notes) VALUES (?,?,?,?,?,?,?,?)")
      .bind(crypto.randomUUID(),caseId,type,actor,decision,draftHash,at,String(payload.notes||"").slice(0,1000)).run();
    await audit(env,caseId,"email.approval_recorded",{approvalType:type,decision,approver:actor,contentHash:draftHash});
    if (decision==="rejected" || decision==="needs_changes") {
      await emailDb(env).prepare("UPDATE email_cases SET status=?,human_approval_status=?,updated_at=? WHERE id=?").bind(decision==="rejected"?"rejected":"awaiting_gm_approval",decision,at,caseId).run();
      return Response.json({ok:true,status:decision});
    }
    const required = requiredApprovalTypes(row.category);
    const approvals = await emailDb(env).prepare("SELECT approval_type,decision,content_sha256 FROM email_approvals WHERE case_id=? AND content_sha256=?").bind(caseId,draftHash).all();
    const approvedTypes = new Set((approvals.results||[]).filter(x=>x.decision==="approved").map(x=>x.approval_type));
    const departmentDone = required.filter(x=>x!=="gm").every(x=>approvedTypes.has(x));
    const gmDone = approvedTypes.has("gm") || approvedTypes.has("auditor") || (approvedTypes.has("ceo") && row.status==="awaiting_ceo_approval");
    if (departmentDone && gmDone) {
      if (row.category==="application_status" && !["verified_by_reviewer","reused_verified_contact"].includes(row.identity_check_status)) {
        return Response.json({error:"Applicant sender identity must be verified before sharing application-specific status.",missingEvidence:["verified_sender_identity"]},{status:409});
      }
      if (row.category==="employment_verification") {
        const evidenceRows = await emailDb(env).prepare("SELECT evidence_type,verification_status FROM email_verification_evidence WHERE case_id=?").bind(caseId).all();
        const evidence = evidenceRows.results||[];
        const verified = type => evidence.some(item=>item.evidence_type===type && item.verification_status==="verified");
        const documentChecked = type => evidence.some(item=>item.evidence_type===type && ["verified","not_applicable"].includes(item.verification_status));
        const consentOrLegal = verified("employee_consent") || verified("legal_basis");
        const missing = [];
        if(!verified("requester_authority")) missing.push("requester_authority");
        if(!verified("purpose")) missing.push("verified_purpose");
        if(!consentOrLegal) missing.push("employee_consent_or_legal_basis");
        if(!documentChecked("document_authenticity")) missing.push("document_authenticity_or_not_applicable");
        if(!documentChecked("document_integrity")) missing.push("document_integrity_or_not_applicable");
        if(missing.length) return Response.json({error:"Employment verification cannot be released until all mandatory verification evidence is recorded.",missingEvidence:missing},{status:409});
      }
      const scheduledAt = replyDueAt(row.received_at,at);
      const due = new Date(scheduledAt).getTime();
      const delay = Math.max(0,Math.ceil((due-Date.now())/1000));
      await emailDb(env).prepare("UPDATE email_cases SET status='approved_pending_send',human_approval_status='approved',response_due_at=?,updated_at=? WHERE id=?").bind(scheduledAt,at,caseId).run();
      await env.EMAIL_QUEUE.send({caseId,stage:"send"},{delaySeconds:Math.min(delay,900)});
      await audit(env,caseId,"email.approval_complete_send_queued",{requiredApprovals:required,approvedTypes:[...approvedTypes],remainingDelaySeconds:delay});
      return Response.json({ok:true,status:"approved_pending_send",requiredApprovals:required,approvedTypes:[...approvedTypes]});
    }
    await emailDb(env).prepare("UPDATE email_cases SET status=?,human_approval_status='pending',updated_at=? WHERE id=?").bind(row.status==="awaiting_ceo_approval"?"awaiting_ceo_approval":"awaiting_gm_approval",at,caseId).run();
    return Response.json({ok:true,status:"awaiting_additional_approvals",requiredApprovals:required,approvedTypes:[...approvedTypes]});
  }
  return Response.json({error:"Not found."},{status:404});
}
async function requeueStalledEvaluations(env) {
  const cutoff = new Date(Date.now()-5*60*1000).toISOString();
  const stale = await emailDb(env).prepare("SELECT id,status,updated_at FROM email_cases WHERE status IN ('queued','awaiting_mcp_connection','awaiting_ai_review') AND updated_at<? ORDER BY updated_at LIMIT 50").bind(cutoff).all();
  for (const row of stale.results||[]) {
    const at = new Date().toISOString();
    const claim = await emailDb(env).prepare("UPDATE email_cases SET status='awaiting_ai_review',updated_at=? WHERE id=? AND status=? AND updated_at=?").bind(at,row.id,row.status,row.updated_at).run();
    if (Number(claim?.meta?.changes||0)!==1) continue;
    try {
      await env.EMAIL_QUEUE.send({caseId:row.id,stage:"evaluate"});
      await audit(env,row.id,"email.stalled_evaluation_requeued",{previousStatus:row.status,stalledSince:row.updated_at});
    } catch {
      await audit(env,row.id,"email.stalled_evaluation_requeue_failed",{errorCode:"queue_enqueue_failed"});
      await notifyOps(env,"evaluation-requeue","queue_enqueue_failed",row.id);
    }
  }
}

async function requeueStalledApprovedSends(env) {
  const cutoff = new Date(Date.now()-5*60*1000).toISOString();
  const stale = await emailDb(env).prepare("SELECT c.id,c.updated_at FROM email_cases c WHERE c.status='approved_pending_send' AND c.updated_at<? AND NOT EXISTS (SELECT 1 FROM email_delivery_attempts d WHERE d.idempotency_key='case:'||c.id) AND NOT EXISTS (SELECT 1 FROM email_case_events e WHERE e.case_id=c.id AND e.event_type='email.approved_send_requeued' AND e.event_at>?) ORDER BY c.updated_at LIMIT 50").bind(cutoff,cutoff).all();
  for (const row of stale.results||[]) {
    const at = new Date().toISOString();
    const claim = await emailDb(env).prepare("UPDATE email_cases SET updated_at=? WHERE id=? AND status='approved_pending_send' AND updated_at=?").bind(at,row.id,row.updated_at).run();
    if (Number(claim?.meta?.changes||0)!==1) continue;
    try {
      await env.EMAIL_QUEUE.send({caseId:row.id,stage:"send"});
      await audit(env,row.id,"email.approved_send_requeued",{reason:"stalled_send_queue_recovery"});
    } catch {
      await emailDb(env).prepare("UPDATE email_cases SET last_error_code='send_requeue_failed' WHERE id=? AND status='approved_pending_send'").bind(row.id).run().catch(()=>{});
      await notifyOps(env,"send-requeue","queue_enqueue_failed",row.id);
    }
  }
}

async function escalateStaleReviews(env) {
  const slaMinutes = Math.max(5,Math.min(120,Number(env.GM_REVIEW_SLA_MINUTES)||30));
  const cutoff = new Date(Date.now()-slaMinutes*60000).toISOString();
  const stale = await emailDb(env).prepare("SELECT id,response_content_sha256 FROM email_cases WHERE status='awaiting_gm_approval' AND updated_at < ? LIMIT 50").bind(cutoff).all();
  for (const row of stale.results||[]) {
    const approved = await emailDb(env).prepare("SELECT id FROM email_approvals WHERE case_id=? AND approval_type IN ('gm','auditor') AND decision='approved' AND content_sha256=? LIMIT 1").bind(row.id,row.response_content_sha256||"").first();
    if (approved?.id) continue;
    const at = new Date().toISOString();
    await emailDb(env).prepare("UPDATE email_cases SET status='awaiting_ceo_approval',escalation_reason='General Manager review SLA elapsed; escalated for CEO Dashboard decision.',updated_at=? WHERE id=? AND status='awaiting_gm_approval'").bind(at,row.id).run();
    await emailDb(env).prepare("INSERT INTO email_review_escalations (id,case_id,from_role,to_role,reason,status,created_at) VALUES (?,?, 'system','ceo','General Manager review SLA elapsed.','open',?)").bind(crypto.randomUUID(),row.id,at).run();
    await audit(env,row.id,"email.gm_review_timeout_escalated_to_ceo",{slaMinutes});
  }
}

async function readiness(env) {
  const [db, queue, smtp, reviewerMap, otpForwardTo, hashPepper, contactEncryptionKey, mcpToken, mcpUrl, opsAlertTo] = await Promise.all([
    emailDb(env).prepare("SELECT 1 AS ok").first().then(x => Boolean(x?.ok)).catch(() => false),
    Promise.resolve(Boolean(env.EMAIL_QUEUE)),
    Promise.all([env.SES_SMTP_HOST.get(),env.SES_SMTP_PORT.get(),env.SES_SMTP_REGION.get(),env.SES_SMTP_USERNAME.get(),env.SES_SMTP_PASSWORD.get()]).then(x => x.every(Boolean)).catch(() => false),
    env.EMAIL_REVIEWER_MAP?.get?.().then(value => { try { return Object.keys(JSON.parse(value||"{}")).length > 0; } catch { return false; } }).catch(() => false) || Promise.resolve(false),
    env.OTP_FORWARD_TO?.get?.().catch(() => "") || Promise.resolve(""),
    env.EMAIL_HASH_PEPPER?.get?.().then(value => Boolean(value && value.length>=32 && !value.startsWith("PENDING_"))).catch(() => false) || Promise.resolve(false),
    env.EMAIL_CONTACT_ENCRYPTION_KEY?.get?.().then(value => { try { return atob(value).length===32; } catch { return false; } }).catch(() => false) || Promise.resolve(false),
    env.MCP_TOKEN?.get?.().catch(() => "") || Promise.resolve(""),
    readMcpBaseUrl(env).catch(() => null),
    env.EMAIL_OPS_ALERT_TO?.get?.().catch(() => "") || Promise.resolve("")
  ]);
  const mcpConfigured = Boolean(mcpUrl && mcpToken && !mcpToken.startsWith("PENDING_"));
  const aiConfigured = Boolean(env.AI && typeof env.AI.run==="function");
  const reviewerAuthConfigured = Boolean(env.ACCESS_TEAM_DOMAIN && env.ACCESS_AUD && reviewerMap);
  const otpForwardingConfigured = Boolean(otpForwardTo && !otpForwardTo.startsWith("PENDING_") && validEmail(otpForwardTo));
  const opsAlertConfigured = validEmail(opsAlertTo) && Boolean(env.EMAIL_ALERTS);
  const ready = db && queue && smtp && mcpConfigured && aiConfigured && reviewerAuthConfigured && otpForwardingConfigured && hashPepper && contactEncryptionKey && opsAlertConfigured;
  return {ok:ready,database:db,databaseProvider:"turso",queue,smtp,mcpConfigured,aiConfigured,reviewerAuthConfigured,otpForwardingConfigured,hashPepperConfigured:hashPepper,contactEncryptionConfigured:contactEncryptionKey,opsAlertConfigured,mode:"test"};
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname.startsWith("/brand/")) {
      if (!env.ASSETS) return new Response("Brand assets unavailable", { status: 503 });
      const asset = await env.ASSETS.fetch(request);
      if (!asset.ok) return asset;
      const headers = new Headers(asset.headers);
      // The source files have a .webp filename but their bytes are JPEG; send the correct MIME type.
      headers.set("content-type", "image/jpeg");
      headers.set("cache-control", "public, max-age=86400, immutable");
      headers.set("x-content-type-options", "nosniff");
      return new Response(asset.body, { status: asset.status, headers });
    }
    if (request.method === "GET" && /^\/verify\/[A-Za-z0-9_-]{20,80}$/.test(url.pathname)) {
      try {
        const token=url.pathname.split("/").pop();
        const tokenHash=await sha256Hex(token);
        const record=await emailDb(env).prepare("SELECT reference_number,document_type,issued_at,expires_at,status,signature_status FROM email_generated_documents WHERE verification_token_hash=?").bind(tokenHash).first();
        if(!record) return Response.json({valid:false,status:"not_found"},{status:404,headers:{"cache-control":"no-store"}});
        const expired=record.expires_at && new Date(record.expires_at).getTime()<Date.now();
        return Response.json({valid:record.status==="valid"&&!expired,referenceNumber:record.reference_number,documentType:record.document_type,issuedAt:record.issued_at,signatureStatus:"unsigned",status:expired?"expired":record.status},{headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
      } catch { return Response.json({valid:false,status:"verification_unavailable"},{status:503}); }
    }
    if (request.method === "GET" && url.pathname === "/healthz") return Response.json({ ok: true, worker: "CEO_DASHBOARD_EMAILHANDLERS_WORKER", mode: "test" }, {headers:{"cache-control":"no-store","x-content-type-options":"nosniff"}});
    if (request.method === "GET" && url.pathname === "/readyz") {
      const status = await readiness(env);
      return Response.json(status, { status: status.ok ? 200 : 503, headers: {"cache-control":"no-store"} });
    }
    if (url.pathname === "/api/review-queue" || url.pathname === "/api/dead-letters" || url.pathname === "/api/ai-playground" || url.pathname === "/api/ai-playground/evaluate" || url.pathname === "/api/smtp-test" || /^\/api\/cases\//.test(url.pathname)) return reviewApi(request,env,url);
    return new Response("Not found", { status: 404 });
  },
  async email(message, env) { await handleInbound(message, env); },
  async queue(batch, env) { await handleQueued(batch, env); },
  async scheduled(controller,env,ctx) {
    ctx.waitUntil((async()=>{
      const status=await readiness(env).catch(()=>({ok:false}));
      if(!status.ok) await notifyOps(env,"readiness","required_dependency_not_ready");
      const results=await Promise.allSettled([
        escalateStaleReviews(env),
        requeueStalledEvaluations(env),
        requeueStalledApprovedSends(env),
        emailDb(env).prepare("DELETE FROM email_thread_memory WHERE expires_at<=?").bind(new Date().toISOString()).run()
      ]);
      for(let i=0;i<results.length;i++) if(results[i].status==="rejected") await notifyOps(env,["escalation","evaluation_requeue","send_requeue","memory_cleanup"][i],"scheduled_task_failed");
    })());
  }
};
