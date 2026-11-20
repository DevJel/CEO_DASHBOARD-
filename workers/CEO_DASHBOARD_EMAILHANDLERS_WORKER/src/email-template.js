/**
 * Mandatory OPERAVA transactional email renderer.
 * Canonical markup is sourced from:
 * Email Template Mandatory for Branding/General/operava-general.html
 * Department HTML variants use the same approved shell and differ only in
 * department label, persona, and contact identity.
 */
const TEMPLATE = "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <meta name=\"x-apple-disable-message-reformatting\">\n  <title>{{EMAIL_TITLE}}</title>\n  <style type=\"text/css\">\n    body, table, td, p, a { -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }\n    table, td { mso-table-lspace:0pt; mso-table-rspace:0pt; }\n    img { -ms-interpolation-mode:bicubic; border:0; outline:none; text-decoration:none; }\n    @media only screen and (max-width:620px) {\n      .email-shell { width:100% !important; }\n      .email-pad { padding-left:22px !important; padding-right:22px !important; }\n      .hero-title { font-size:30px !important; line-height:34px !important; }\n      .footer-pad { padding:26px 24px !important; }\n    }\n  </style>\n</head>\n<body style=\"margin:0; padding:0; background-color:#F1EBFF;\">\n  <div style=\"display:none; max-height:0; overflow:hidden; opacity:0; color:transparent;\">{{PREHEADER}}</div>\n  <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" bgcolor=\"#F1EBFF\" style=\"width:100%; background-color:#F1EBFF;\">\n    <tr>\n      <td align=\"center\" style=\"padding:36px 12px;\">\n        <table role=\"presentation\" class=\"email-shell\" width=\"600\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"width:100%; max-width:600px;\">\n          <tr>\n            <td style=\"padding:0 8px 22px 8px;\">\n              <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n                <tr>\n                  <td style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:26px; font-weight:900; letter-spacing:-0.5px; color:#1B1B21;\">\n                    <a href=\"https://www.operavaglobal.com\" style=\"color:#1B1B21; text-decoration:none;\">OPERAVA</a>\n                  </td>\n                  <td align=\"right\" style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:11px; font-weight:700; letter-spacing:2px; color:#7C3AED; text-transform:uppercase;\">\n                    General Communications\n                  </td>\n                </tr>\n              </table>\n            </td>\n          </tr>\n          <tr>\n            <td bgcolor=\"#FFFFFF\" style=\"background-color:#FFFFFF; border:1px solid #DCCBFF; border-radius:22px;\">\n              <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n                <tr>\n                  <td bgcolor=\"#E9DEFF\" style=\"background-color:#E9DEFF; border-radius:22px 22px 0 0; padding:38px 40px 34px 40px;\" class=\"email-pad\">\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:12px; font-weight:700; letter-spacing:2px; color:#7C3AED; text-transform:uppercase;\">OPERAVA · OFFICIAL COMMUNICATION</div>\n                    <div class=\"hero-title\" style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:36px; line-height:39px; font-weight:900; letter-spacing:-0.8px; color:#1B1B21; text-transform:uppercase; padding-top:12px;\">A clear message.<br><span style=\"color:#7C3AED;\">The OPERAVA standard.</span></div>\n                    <table role=\"presentation\" width=\"46\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin-top:20px;\">\n                      <tr><td bgcolor=\"#F6CF1A\" width=\"46\" height=\"4\" style=\"height:4px; font-size:0; line-height:0; border-radius:2px;\">&nbsp;</td></tr>\n                    </table>\n                  </td>\n                </tr>\n                <tr>\n                  <td class=\"email-pad\" style=\"padding:38px 48px 12px 48px;\">\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:25px; line-height:33px; font-weight:800; color:#1B1B21;\">{{GREETING}}</div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:15px; line-height:25px; color:#46405A; padding-top:18px;\">{{BODY_HTML}}</div>\n                  </td>\n                </tr>\n                <tr>\n                  <td class=\"email-pad\" style=\"padding:22px 48px 8px 48px;\">\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:12px; font-weight:700; letter-spacing:2px; color:#7C3AED; text-transform:uppercase; padding-bottom:10px;\">Message reference</div>\n                    <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n                      <tr>\n                        <td bgcolor=\"#FAF7FF\" style=\"background-color:#FAF7FF; padding:8px 20px; border:1px solid #E4D8FF; border-radius:16px;\">\n                          <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n                            <tr>\n                              <td width=\"125\" style=\"padding:13px 0; border-bottom:1px solid #E4D8FF; font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:11px; font-weight:700; letter-spacing:1.2px; text-transform:uppercase; color:#8C84A6;\">Case ID</td>\n                              <td style=\"padding:13px 0; border-bottom:1px solid #E4D8FF; font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:14px; font-weight:700; color:#1B1B21;\">{{CASE_ID}}</td>\n                            </tr>\n                            <tr>\n                              <td width=\"125\" style=\"padding:13px 0; font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:11px; font-weight:700; letter-spacing:1.2px; text-transform:uppercase; color:#8C84A6;\">Date</td>\n                              <td style=\"padding:13px 0; font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:14px; font-weight:600; color:#1B1B21;\">{{DATE}}</td>\n                            </tr>\n                          </table>\n                        </td>\n                      </tr>\n                    </table>\n                  </td>\n                </tr>\n                <tr>\n                  <td class=\"email-pad\" style=\"padding:28px 48px 38px 48px;\">\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:15px; line-height:24px; color:#46405A;\">{{CLOSING_MESSAGE}}</div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:15px; line-height:23px; color:#1B1B21; padding-top:20px; font-weight:700;\">{{SIGN_OFF}}</div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:14px; line-height:22px; color:#7C3AED; padding-top:4px; font-weight:700;\">OPERAVA TEAM</div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:13px; line-height:21px; color:#6E6884; padding-top:2px;\"><a href=\"mailto:hello@operavaglobal.com\" style=\"color:#7C3AED; text-decoration:none;\">hello@operavaglobal.com</a></div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:12px; line-height:19px; color:#8C84A6; padding-top:2px;\">OPERAVA Global Solutions</div>\n                  </td>\n                </tr>\n              </table>\n            </td>\n          </tr>\n          <tr>\n            <td style=\"padding-top:22px;\">\n              <table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\">\n                <tr>\n                  <td bgcolor=\"#1B1B21\" class=\"footer-pad\" style=\"background-color:#1B1B21; padding:30px 40px; border-radius:22px;\">\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:22px; font-weight:900; letter-spacing:-0.5px; color:#FFFFFF;\"><a href=\"https://www.operavaglobal.com\" style=\"color:#FFFFFF; text-decoration:none;\">OPERAVA</a></div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:13px; font-weight:800; letter-spacing:1.5px; color:#C7B0FF; padding-top:14px; text-transform:uppercase;\">Operate, Automate, Accelerate.</div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:12px; line-height:20px; color:#B5B0C4; padding-top:6px;\">\n                      IT Services · Business Process Outsourcing · Automation · Cloud Computing<br>\n                      <a href=\"https://www.operavaglobal.com\" style=\"color:#FFFFFF; text-decoration:none;\">www.operavaglobal.com</a>\n                      &nbsp;·&nbsp;<a href=\"mailto:hello@operavaglobal.com\" style=\"color:#FFFFFF; text-decoration:none;\">hello@operavaglobal.com</a>\n                    </div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:12px; line-height:20px; padding-top:12px;\">\n                      <a href=\"https://www.linkedin.com/company/operavaglobal/\" style=\"color:#C7B0FF; text-decoration:none;\">LinkedIn</a> &nbsp;·&nbsp;\n                      <a href=\"https://www.facebook.com/operavaglobal\" style=\"color:#C7B0FF; text-decoration:none;\">Facebook</a> &nbsp;·&nbsp;\n                      <a href=\"https://www.instagram.com/operavaglobal/\" style=\"color:#C7B0FF; text-decoration:none;\">Instagram</a> &nbsp;·&nbsp;\n                      <a href=\"https://x.com/operavaglobal\" style=\"color:#C7B0FF; text-decoration:none;\">X</a> &nbsp;·&nbsp;\n                      <a href=\"https://www.tiktok.com/@operavaglobal\" style=\"color:#C7B0FF; text-decoration:none;\">TikTok</a>\n                    </div>\n                    <div style=\"font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:11px; line-height:17px; color:#857F96; padding-top:14px;\">{{FOOTER_NOTICE}}</div>\n                  </td>\n                </tr>\n              </table>\n            </td>\n          </tr>\n          <tr><td align=\"center\" style=\"padding:18px 10px 0 10px; font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif; font-size:10px; line-height:16px; color:#8C84A6;\">© 2026 OPERAVA Global Solutions. All Rights Reserved.</td></tr>\n        </table>\n      </td>\n    </tr>\n  </table>\n</body>\n</html>\n";

const DEPARTMENTS = {
  "hr@operavaglobal.com": { name: "HR Coordination", persona: "NICKA", email: "hr@operavaglobal.com" },
  "compliance@operavaglobal.com": { name: "Compliance", persona: "MARLON", email: "compliance@operavaglobal.com" },
  "cs@operavaglobal.com": { name: "Customer Service", persona: "LYN", email: "cs@operavaglobal.com" },
  "partnerships@operavaglobal.com": { name: "Partnerships", persona: "KAI", email: "partnerships@operavaglobal.com" },
  "talents@operavaglobal.com": { name: "Recruitment", persona: "JOAN", email: "talents@operavaglobal.com" },
  "client.vip@operavaglobal.com": { name: "VIP Client Support", persona: "ANDY", email: "client.vip@operavaglobal.com" },
  "finance@operavaglobal.com": { name: "Finance", persona: "RIAN", email: "finance@operavaglobal.com" }
};

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);

function safeBody(text) {
  return String(text ?? "").trim().split(/\n\s*\n/).filter(Boolean).map(paragraph =>
    '<p style="margin:0 0 18px;">' + paragraph.split(/\r?\n/).map(escapeHtml).join("<br>") + "</p>"
  ).join("");
}

function resolveDepartment(senderEmail, senderName) {
  const email = String(senderEmail || "").trim().toLowerCase();
  const display = String(senderName || "").toUpperCase();
  if (display.includes("THEO")) return { name: "Technical Support", persona: "THEO", email: email || "cs@operavaglobal.com" };
  if (display.includes("ANDY") && email === "hr@operavaglobal.com") return { name: "Document Control", persona: "ANDY", email };
  if (display.includes("MIRA")) return { name: "Marketing", persona: "MIRA", email: email || "partnerships@operavaglobal.com" };
  return DEPARTMENTS[email] || { name: "General Communications", persona: "OPERAVA TEAM", email: "hello@operavaglobal.com" };
}

export function renderOperavaEmail({
  bodyText,
  caseId = "",
  senderName = "OPERAVA GLOBAL",
  senderEmail = "",
  preheader = "An update from Operava Global.",
  greeting = "Hello,",
  closingMessage = "Thank you for contacting Operava Global. Please reply to this email if you need further assistance.",
  signOff = "Kind regards,",
  date = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Manila" }).format(new Date()),
  footerNotice = "This message may contain information intended only for its recipient."
} = {}) {
  const department = resolveDepartment(senderEmail, senderName);
  const replacements = {
    "{{EMAIL_TITLE}}": "OPERAVA " + department.name + " — Official Correspondence",
    "{{PREHEADER}}": preheader,
    "{{GREETING}}": greeting,
    "{{BODY_HTML}}": safeBody(bodyText),
    "{{CASE_ID}}": caseId || "N/A",
    "{{DATE}}": date,
    "{{CLOSING_MESSAGE}}": closingMessage,
    "{{SIGN_OFF}}": signOff,
    "{{FOOTER_NOTICE}}": footerNotice
  };
  let html = TEMPLATE;
  for (const [token, value] of Object.entries(replacements)) html = html.split(token).join(value);
  html = html
    .replace("General Communications", escapeHtml(department.name))
    .replace("OPERAVA · OFFICIAL COMMUNICATION", escapeHtml(department.name.toUpperCase() + " · OFFICIAL COMMUNICATION"))
    .replace("A clear message.<br><span style=\"color:#7C3AED;\">The OPERAVA standard.</span>",
      escapeHtml(department.name) + '<br><span style="color:#7C3AED;">Here to assist.</span>')
    .replace("OPERAVA TEAM", escapeHtml(String(senderName || (department.persona + " FROM OPERAVA")).toUpperCase()))
    .split("hello@operavaglobal.com").join(escapeHtml(department.email));
  return html;
}
