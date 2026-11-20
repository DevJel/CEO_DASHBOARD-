/**
 * OPERAVA shared transactional email shell.
 * Visual reference: Operava-Global/Operava-Website-V2/email/templates/operava-otp.html
 * This is a Worker-local adaptation; the source website repository is read-only.
 */
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function renderBody(text) {
  return String(text ?? "").trim().split(/\n\s*\n/).map(paragraph => {
    const lines = paragraph.split(/\r?\n/).map(escapeHtml).join("<br>");
    return '<p style="margin:0 0 18px;color:#f4f0fa;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:26px;text-align:left;">' + lines + '</p>';
  }).join("");
}

export function renderOperavaEmail({ bodyText, caseId = "", senderName = "OPERAVA GLOBAL", preheader = "An update from Operava Global." } = {}) {
  const safeCaseId = escapeHtml(caseId || "OPERAVA");
  const safeSender = escapeHtml(senderName || "OPERAVA GLOBAL");
  const content = renderBody(bodyText);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <title>Operava Global — Case Update</title>
  <style>
    html,body{width:100%!important;margin:0!important;padding:0!important;background:#070710}
    table{border-spacing:0;border-collapse:collapse}
    a{text-decoration:none}
    .email-card{max-width:640px;overflow:hidden;border-radius:16px;border-collapse:separate!important}
    @media only screen and (max-width:640px){
      .outer-pad{padding:0!important}
      .email-card{width:100%!important}
      .hero-height{height:210px!important}
      .hero-wordmark{font-size:37px!important;letter-spacing:6px!important}
      .main-pad{padding:38px 25px 34px!important}
      .case-panel{padding:20px 12px!important}
    }
  </style>
  <!--[if mso]><style>.hero{background:#000000!important}.footer{background:#36105b!important}</style><![endif]-->
</head>
<body style="margin:0;padding:0;background:#070710;color:#ffffff;font-family:Arial,Helvetica,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#070710;font-size:1px;line-height:1px;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#070710">
    <tr><td class="outer-pad" align="center" style="padding:34px 12px 45px;">
      <table role="presentation" class="email-card" width="640" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b0915" style="width:100%;max-width:640px;background:#0b0915;overflow:hidden;border-radius:16px;border-collapse:separate;">
        <tr><td class="hero hero-height" height="235" valign="middle" align="center" bgcolor="#000000" style="height:235px;text-align:center;border-radius:16px 16px 0 0;background-color:#000000;background-image:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.10) 34%,rgba(0,0,0,.55) 67%,#000000 100%),linear-gradient(90deg,#000000 0%,#34104f 16%,#6b258f 39%,#6b258f 61%,#34104f 84%,#000000 100%);">
          <span class="hero-wordmark" style="display:block;padding:0 18px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:49px;line-height:1.2;letter-spacing:9px;font-weight:800;text-align:center;">OPERAVA</span>
        </td></tr>
        <tr><td class="main-pad" align="left" bgcolor="#000000" style="padding:48px 56px 42px;background:#000000;text-align:left;">
          <p style="margin:0 0 22px;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:20px;letter-spacing:3px;font-weight:700;text-align:center;">OPERAVA GLOBAL — OFFICIAL CORRESPONDENCE</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:separate;background:#000000;">
            <tr><td class="case-panel" align="center" bgcolor="#000000" style="padding:22px 14px;background:#000000;">
              <p style="margin:0 0 8px;color:#bcb1d1;font-size:11px;line-height:18px;letter-spacing:2px;font-weight:700;">CASE REFERENCE</p>
              <p style="margin:0;color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:22px;line-height:30px;font-weight:700;overflow-wrap:anywhere;">${safeCaseId}</p>
            </td></tr>
          </table>
          <div style="padding-top:28px;">${content}</div>
          <p style="margin:24px 0 0;color:#bcb1d1;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:20px;text-align:left;">Sent by ${safeSender} on behalf of Operava Global Solutions.</p>
        </td></tr>
        <tr><td class="footer" align="center" bgcolor="#210a3a" style="padding:38px 18px 48px;border-radius:0 0 16px 16px;background-color:#210a3a;background-image:linear-gradient(180deg,#000000 0%,#190b30 31%,#5e1cb0 70%,#bc9af4 100%);">
          <p style="margin:0 0 11px;font-size:12px;line-height:21px;letter-spacing:2.5px;font-weight:600;"><a href="https://www.operavaglobal.com/" target="_blank" style="color:#ffffff;text-decoration:none;">www.operavaglobal.com</a></p>
          <p style="margin:0;color:#ede3f7;font-size:11px;line-height:18px;">&copy; OPERAVA Global Solutions</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
