export type McpDepartment =
  | "finance" | "hr" | "sales" | "marketing" | "engineering"
  | "operations" | "support" | "analytics" | "legal" | "compliance";

export type EmailDisposition =
  | "OTP_SECURITY_FORWARD"
  | "UNSUBSCRIBE_SUPPRESS_AND_DELETE"
  | "DROP_IRRELEVANT_MARKETING"
  | "DROP_SPAM"
  | "QUEUE_DEPARTMENT_REVIEW";

export type EmailCategory =
  | "otp_security" | "recruitment" | "application_status" | "employment_verification"
  | "service_enquiry" | "service_offering" | "partnership" | "compliance"
  | "finance" | "technical_support" | "customer_service" | "marketing" | "general" | "vip";

export interface EmailRoutingInput {
  to: string;
  from: string;
  subject: string;
  bodyText?: string;
  headers?: Record<string, string | undefined>;
  senderIsSuppressed?: boolean;
}

export interface EmailRoutingDecision {
  disposition: EmailDisposition;
  category: EmailCategory;
  departments: McpDepartment[];
  priority: "critical" | "high" | "medium" | "low";
  requiresHumanReview: boolean;
  reason: string;
}

const OTP_HEADER = /^(otp|one[- ]time[- ]password|2fa|mfa|authentication|security[- ]code)$/i;
const OTP_SUBJECT = /\b(otp|one[- ]time (?:password|passcode)|verification code|security code|two[- ]factor|2fa|mfa|sign[- ]in code|login code|password reset|account recovery|magic link)\b/i;
const OTP_ALIAS = /^(otp|security|authentication|auth|verify|verification)@/i;
const AUTOMATED_SENDER = /(^|[<\s])(?:no-?reply|do-?not-?reply|mailer-daemon|postmaster)@/i;
const UNSUBSCRIBE = /\b(unsubscribe|remove me|stop (?:sending|emailing)|opt[- ]out|do not contact me)\b/i;
const IRRELEVANT_MARKETING = /\b(seo backlinks?|guest post(?:ing)?|casino|crypto signals?|forex signals?|bulk leads?|email list for sale|link building package|sponsored article|adult traffic|web traffic package)\b/i;
const SPAM = /\b(you have won|claim your prize|urgent wire transfer|inheritance fund|advance fee|click here to claim)\b/i;
const HIGH_RISK = /\b(lawsuit|legal notice|court|regulator|regulatory|data breach|personal data|privacy complaint|fraud|forgery|forged|tampered|employment verification|salary certificate|bank details|contract dispute|termination|harassment|discrimination)\b/i;
const CRITICAL = /\b(data breach|security incident|court order|subpoena|regulator|regulatory deadline|fraud in progress|urgent legal notice)\b/i;

function normalizedHeaders(headers: Record<string, string | undefined> = {}): Record<string, string> {
  return Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v || "")]));
}

export function isOtpMessage(input: Pick<EmailRoutingInput, "to" | "subject" | "headers"> & Partial<Pick<EmailRoutingInput, "bodyText">>): boolean {
  const headers = normalizedHeaders(input.headers);
  const declared = headers["x-operava-message-class"] || headers["x-email-category"] || "";
  return OTP_HEADER.test(declared) ||
    OTP_ALIAS.test(input.to.trim().toLowerCase()) ||
    OTP_SUBJECT.test(input.subject + " " + (input.bodyText || "")) ||
    headers["x-operava-otp"] === "1" ||
    headers["x-operava-security-message"] === "true";
}

export function isUnsubscribeRequest(input: Pick<EmailRoutingInput, "subject" | "bodyText" | "headers">): boolean {
  const headers = normalizedHeaders(input.headers);
  return Boolean(headers["list-unsubscribe"] || headers["list-unsubscribe-post"]) ||
    UNSUBSCRIBE.test(input.subject) ||
    UNSUBSCRIBE.test((input.bodyText || "").slice(0, 8000));
}

export function chooseResponseDelayMinutes(randomValue = Math.random()): number {
  const safe = Math.max(0, Math.min(0.999999, randomValue));
  return 8 + Math.floor(safe * 11);
}

export function classifyAndRouteEmail(input: EmailRoutingInput): EmailRoutingDecision {
  const subject = input.subject || "";
  const body = (input.bodyText || "").slice(0, 12000);
  const text = (subject + "\n" + body).toLowerCase();
  const sender = input.from.trim().toLowerCase();

  if (isOtpMessage(input)) {
    return {
      disposition: "OTP_SECURITY_FORWARD", category: "otp_security", departments: [],
      priority: "critical", requiresHumanReview: true,
      reason: "Security/OTP message: forward directly to the restricted security mailbox; do not analyze, summarize, store, or reply."
    };
  }

  if (input.senderIsSuppressed && /\b(newsletter|promotion|special offer|marketing|campaign|product update)\b/i.test(text)) {
    return {
      disposition: "UNSUBSCRIBE_SUPPRESS_AND_DELETE", category: "marketing", departments: [],
      priority: "low", requiresHumanReview: false,
      reason: "Recipient is on the marketing suppression list; do not send, process, or retain campaign content."
    };
  }

  if (isUnsubscribeRequest(input)) {
    return {
      disposition: "UNSUBSCRIBE_SUPPRESS_AND_DELETE", category: "marketing", departments: [],
      priority: "medium", requiresHumanReview: false,
      reason: "Opt-out detected; suppress future marketing and delete the message content."
    };
  }

  if (AUTOMATED_SENDER.test(sender) && SPAM.test(text)) {
    return {
      disposition: "DROP_SPAM", category: "marketing", departments: [],
      priority: "low", requiresHumanReview: false,
      reason: "Automated sender and high-confidence spam indicators; discard without response."
    };
  }

  if (IRRELEVANT_MARKETING.test(text) ||
      (/\b(guest post|seo service|backlink|crypto promotion|forex|casino|bulk mailing|lead database)\b/i.test(text) &&
       !/\b(we need|we are looking for|please quote|our requirement|partnership|vendor onboarding)\b/i.test(text))) {
    return {
      disposition: "DROP_IRRELEVANT_MARKETING", category: "marketing", departments: [],
      priority: "low", requiresHumanReview: false,
      reason: "Unsolicited marketing is unrelated to Operava's services; discard and delete content."
    };
  }

  if (SPAM.test(text)) {
    return {
      disposition: "DROP_SPAM", category: "marketing", departments: [],
      priority: "low", requiresHumanReview: false,
      reason: "High-confidence spam indicators; discard without response."
    };
  }

  if (input.to.trim().toLowerCase() === "client.vip@operavaglobal.com") {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "vip",
      departments: ["sales", "operations", "support"], priority: "high", requiresHumanReview: false,
      reason: "VIP client correspondence routed to Sales, Operations and Customer Support for coordinated priority handling."
    };
  }

  if (/\b(job application|apply for (?:a )?job|resume|curriculum vitae|\bcv\b|candidate|applicant|recruitment|vacancy|job opening|interview)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "recruitment",
      departments: ["hr", "operations"], priority: "medium", requiresHumanReview: true,
      reason: "Recruitment/application matter routed to HR, with Operations coordination when needed."
    };
  }

  if (/\b(application status|my application|applicant status|interview status|assessment status|screening status|follow[- ]?up on (?:my )?application)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "application_status",
      departments: ["hr"], priority: "medium", requiresHumanReview: true,
      reason: "Application-status inquiry routed to HR; disclose only to the verified applicant."
    };
  }

  if (/\b(employment verification|proof of employment|verify employment|employment certificate|certificate of employment|reference check|background check)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "employment_verification",
      departments: ["hr", "compliance", "legal"], priority: "high", requiresHumanReview: true,
      reason: "Employment verification requires identity, purpose, consent/legal-basis, authenticity and integrity checks plus HR and Compliance approval."
    };
  }

  if (/\b(complaint|compliance|data protection|privacy|regulator|regulatory|legal|court|contract dispute|breach|investigation|policy violation)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "compliance",
      departments: ["compliance", "legal", "operations"], priority: CRITICAL.test(text) ? "critical" : "high",
      requiresHumanReview: true,
      reason: "Compliance/legal issue requires controlled review and escalation; no automated admission or legal position."
    };
  }

  if (/\b(partnership|partner with|strategic alliance|reseller|referral partner|channel partner|vendor partnership|collaboration)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "partnership",
      departments: ["sales", "operations", "legal"], priority: "medium",
      requiresHumanReview: /\\b(contract|agreement|terms|commission|pricing|legal)\\b/i.test(text),
      reason: "Partnership inquiry routed to Sales, with Operations feasibility and Legal review for terms."
    };
  }

  if (/\b(offer(?:ing)? (?:our )?services|we provide|we offer|vendor proposal|outsourcing provider|supplier proposal|service provider)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "service_offering",
      departments: ["sales", "operations"], priority: "low", requiresHumanReview: false,
      reason: "Inbound vendor/service offer routed to Sales and Operations for relevance and fit assessment."
    };
  }

  if (/\b(price|pricing|quotation|quote|proposal|business process outsourcing|\bbpo\b|automation|cloud computing|managed it|help desk|technical support|customer service|virtual assistant|data processing|it services|outsourcing)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "service_enquiry",
      departments: ["sales", "operations", "finance", "support"], priority: HIGH_RISK.test(text) ? "high" : "medium",
      requiresHumanReview: /\b(price|pricing|quotation|quote|proposal|contract|discount|sla|service level)\b/i.test(text),
      reason: "Customer service enquiry routed to Sales; Operations validates feasibility, Finance validates pricing, and Support provides technical input."
    };
  }

  if (/\b(invoice|payment|billing|refund|remittance|purchase order|tax invoice|bank transfer)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "finance",
      departments: ["finance", "operations"], priority: "medium", requiresHumanReview: true,
      reason: "Financial matter routed to Finance with Operations context; no payment details or bank changes are actioned automatically."
    };
  }

  if (/\b(error|bug|technical issue|not working|server|website|login issue|api|integration|system outage|access issue)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "technical_support",
      departments: ["support", "engineering", "operations"], priority: HIGH_RISK.test(text) ? "high" : "medium",
      requiresHumanReview: false,
      reason: "Technical issue routed to Support, Engineering and Operations according to impact."
    };
  }

  if (/\b(newsletter|promotion|special offer|campaign|marketing services|advertising|sponsorship)\b/i.test(text)) {
    return {
      disposition: "QUEUE_DEPARTMENT_REVIEW", category: "marketing",
      departments: ["marketing", "sales"], priority: "low", requiresHumanReview: false,
      reason: "Potentially relevant marketing or media inquiry; Marketing checks fit and Sales checks commercial relevance."
    };
  }

  return {
    disposition: "QUEUE_DEPARTMENT_REVIEW", category: "general",
    departments: ["support", "operations"], priority: "low", requiresHumanReview: false,
    reason: "Unclassified business correspondence is retained for manual triage rather than silently discarded."
  };
}
