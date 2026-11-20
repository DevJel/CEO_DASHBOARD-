# Implementation and Release Status

## Implemented and deployed for the isolated test

- Versioned email policy, department aliases, SLAs and employment-verification guardrails.
- Deterministic routing for recruitment, application status, employment verification, service enquiries, service offers, partnerships, compliance/legal, finance, technical support, marketing, spam, VIP and general correspondence.
- MIME-aware text extraction for classification, including base64 and quoted-printable text parts.
- Dedicated Cloudflare Worker logical service `CEO_DASHBOARD_EMAILHANDLERS_WORKER` (Cloudflare slug: `ceo-dashboard-emailhandlers-worker`).
- Exact inbound route for `hello@testing.operavaglobal.com`; the existing root-domain catch-all is unchanged.
- Test D1 database, R2 quarantine bucket, delayed response queue and dead-letter queue.
- Idempotent provider Message-ID handling, case records, department assignments, append-only events, suppression hashes and delivery-attempt schema.
- Independent per-message response delay of 8–18 minutes for eligible routine messages.
- Existing Operava SES SMTP host, port, region, username and password bound from the Operava Secrets Store; no credential values are in source.
- Department-specific From mapping: `talents@`, `hr@`, `compliance@`, `partnerships@`, `cs@` and VIP `client.vip@` on the verified Operava domain.
- OTP/security messages bypass MCP, AI and ordinary case storage; unsubscribe and irrelevant marketing content is discarded; attachments and high-risk categories are held for review.
- Restricted CEO_MCP department-context endpoint deployed. It returns department playbooks and coordination guardrails without exposing CEO private memory.
- GitHub Actions typecheck and email-routing policy tests have passed on the latest validated routing change.

## Activation gates still open

- Create the same new high-entropy `EMAIL_HANDLER_TOKEN` in the CEO_MCP account Secrets Store and `CEO_MCP_EMAIL_HANDLER_TOKEN` in the Operava account Secrets Store; bind the respective Worker secrets. Cross-account Secrets Store values cannot be shared directly.
- Configure the approved restricted OTP forwarding mailbox as `OTP_FORWARD_TO`. Until configured, OTP/security mail is rejected without being stored or processed.
- Complete an end-to-end external email test and verify SES SMTP delivery; the Worker has the existing SES secrets bound, but no live SMTP send has yet been confirmed.
- Complete department reviewer identity, case approval and dashboard inbox/action APIs. Human-review cases remain held and cannot auto-release.
- Add malware scanning for attachments before any attachment is made available to a reviewer or department.
- Configure bounce/complaint processing, provider delivery reconciliation, retention/deletion jobs and legal-hold support.
- Add operational SLA escalation and retry/replay tooling for cases held during MCP unavailability.

## Current test behavior

A normal, non-sensitive message sent to `hello@testing.operavaglobal.com` is routed to the Worker, classified, persisted to the isolated test D1/R2 resources and assigned to relevant departments. Eligible routine replies receive a random 8–18 minute queue delay. Until the restricted CEO_MCP token is bound, the Worker marks those cases `awaiting_mcp_connection` and does not send an uncoordinated reply. High-risk, applicant-status, employment-verification, finance and attachment-bearing cases are held for human review.

Do not send OTPs, passwords, authentication codes or password-reset messages to the test address until the restricted OTP forwarding mailbox has been configured.

## Release gate

This is an isolated test deployment, not a production-ready email service. Do not enable broad production aliases or describe substantive automated response handling as active until all activation gates above pass.
