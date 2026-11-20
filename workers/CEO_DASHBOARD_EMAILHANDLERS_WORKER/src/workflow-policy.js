const MINIMUM_REPLY_AFTER_RECEIPT_MS = 5 * 60 * 1000;
const APPROVAL_COOLDOWN_MS = 4 * 60 * 1000;

export function ticketNumber(caseId, receivedAt) {
  const date = new Date(receivedAt);
  if (Number.isNaN(date.getTime())) throw new Error("A valid receipt timestamp is required.");
  const datePart = date.toISOString().slice(2,10).replace(/-/g,"");
  const idPart = String(caseId || "").replace(/[^a-z0-9]/gi,"").slice(0,12).toUpperCase();
  if (idPart.length !== 12) throw new Error("A valid case identifier is required.");
  return "OPV-" + datePart + "-" + idPart;
}

export function minimumReplyDueAt(receivedAt) {
  const received = new Date(receivedAt).getTime();
  if (!Number.isFinite(received)) throw new Error("A valid receipt timestamp is required.");
  return new Date(received + MINIMUM_REPLY_AFTER_RECEIPT_MS).toISOString();
}

export function replyDueAt(receivedAt, approvedAt) {
  const received = new Date(receivedAt).getTime();
  const approved = new Date(approvedAt).getTime();
  if (!Number.isFinite(received) || !Number.isFinite(approved)) throw new Error("Valid receipt and approval timestamps are required.");
  return new Date(Math.max(received + MINIMUM_REPLY_AFTER_RECEIPT_MS, approved + APPROVAL_COOLDOWN_MS)).toISOString();
}
