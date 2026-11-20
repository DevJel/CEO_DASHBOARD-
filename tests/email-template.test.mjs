import test from "node:test";
import assert from "node:assert/strict";
import { renderOperavaEmail } from "../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/email-template.js";

test("SES email uses the mandatory Operava general template with department identity", () => {
  const html = renderOperavaEmail({
    bodyText: "Hello <Customer>\n\nYour case is being reviewed.",
    caseId: "A1B2C3D4",
    senderName: "NICKA FROM OPERAVA",
    senderEmail: "hr@operavaglobal.com",
    preheader: "Case update"
  });
  assert.match(html, /#F1EBFF/);
  assert.match(html, /#E9DEFF/);
  assert.match(html, /#7C3AED/);
  assert.match(html, /#1B1B21/);
  assert.match(html, /HR Coordination/);
  assert.match(html, /A1B2C3D4/);
  assert.match(html, /NICKA FROM OPERAVA/);
  assert.match(html, /src="https:\/\/ceo-dashboard-emailhandlers-worker\.jelvan-business-operava\.workers\.dev\/brand\/HR%20SPECIALIST%20-%20Nicka\.webp"/);
  assert.match(html, /hr@operavaglobal\.com/);
  assert.match(html, /mailto:hello@operavaglobal\.com/);
  assert.match(html, /&lt;Customer&gt;/);
  assert.match(html, /www\.operavaglobal\.com/);
  assert.match(html, /Operate, Automate, Accelerate\./);
});

test("department-specific identity is resolved for Technical Support", () => {
  const html = renderOperavaEmail({
    bodyText: "A technical update.",
    caseId: "TECH0001",
    senderName: "THEO FROM OPERAVA",
    senderEmail: "cs@operavaglobal.com"
  });
  assert.match(html, /Technical Support/);
  assert.match(html, /THEO FROM OPERAVA/);
  assert.match(html, /Technical%20Support%20-%20Theo\.webp/);
});

test("email template escapes untrusted body and header values", () => {
  const html = renderOperavaEmail({
    bodyText: '<img src=x onerror="alert(1)">',
    caseId: "<script>",
    senderName: 'A&B "Team"',
    senderEmail: "hello@operavaglobal.com",
    preheader: "<unsafe>"
  });
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /A&amp;B &quot;Team&quot;/);
  assert.match(html, /&lt;unsafe&gt;/);
});

test("department signature is rendered before the fixed company footer", () => {
  const html = renderOperavaEmail({
    bodyText: "A marketing update.",
    senderName: "MIRA FROM OPERAVA",
    senderEmail: "partnerships@operavaglobal.com"
  });
  const signature = html.indexOf("MIRA FROM OPERAVA");
  const footer = html.indexOf("Operate, Automate, Accelerate.");
  assert.ok(signature >= 0 && footer > signature);
  assert.match(html, /Mira%20-%20Marketing\.webp/);
  assert.match(html, /partnerships@operavaglobal\.com/);
  assert.match(html, /mailto:hello@operavaglobal\.com/);
});
