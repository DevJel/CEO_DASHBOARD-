import test from "node:test";
import assert from "node:assert/strict";
import { renderOperavaEmail } from "../workers/CEO_DASHBOARD_EMAILHANDLERS_WORKER/src/email-template.js";

test("department email uses the shared Operava purple email shell", () => {
  const html = renderOperavaEmail({
    bodyText: "Hello <Customer>\n\nYour case is being reviewed.",
    caseId: "A1B2C3D4",
    senderName: "KAI FROM OPERAVA",
    preheader: "Case update"
  });
  assert.match(html, /#070710/);
  assert.match(html, /#6b258f/);
  assert.match(html, /#bc9af4/);
  assert.match(html, /OPERAVA/);
  assert.match(html, /A1B2C3D4/);
  assert.match(html, /KAI FROM OPERAVA/);
  assert.match(html, /&lt;Customer&gt;/);
  assert.match(html, /www\.operavaglobal\.com/);
});

test("email template escapes untrusted body and header values", () => {
  const html = renderOperavaEmail({
    bodyText: '<img src=x onerror="alert(1)">',
    caseId: '<script>',
    senderName: 'A&B "Team"',
    preheader: '<unsafe>'
  });
  assert.doesNotMatch(html, /<img src=x/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /A&amp;B &quot;Team&quot;/);
  assert.match(html, /&lt;unsafe&gt;/);
});
