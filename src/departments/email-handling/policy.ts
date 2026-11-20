export const EMAIL_HANDLING_POLICY_VERSION = "1.0.0";

export const DEPARTMENT_ALIASES = {
  human_resources: { name: "Human Resources Department", alias: "hr@operavaglobal.com" },
  customer_experience: { name: "Customer Experience Department", alias: "cs@operavaglobal.com" },
  talent_acquisition: { name: "Talent Acquisition Department", alias: "talents@operavaglobal.com" },
  vip_client_services: { name: "VIP Client Services", alias: "client.vip@operavaglobal.com" },
  finance: { name: "Finance Department", alias: "finance@operavaglobal.com" },
  business_development: { name: "Business Development Department", alias: "partnerships@operavaglobal.com" },
  compliance: { name: "Compliance Department", alias: "compliance@operavaglobal.com" },
  operations: { name: "Operations Department", alias: "operations@operavaglobal.com" },
  executive_office: { name: "Executive Office", alias: "executive@operavaglobal.com" }
} as const;

export const SLA_MINUTES = { critical: 15, high: 60, medium: 240, low: 1440 } as const;
export const EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS = ["employee_name", "employment_start_date", "employment_status"] as const;
export const EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS = [
  "salary", "compensation", "benefits", "bonuses", "tax_information", "banking_information",
  "home_address", "personal_contact_information", "performance_evaluations", "disciplinary_records",
  "medical_information", "manager_feedback", "internal_investigation_records", "employment_file_contents",
  "confidential_business_information"
] as const;

export type Priority = keyof typeof SLA_MINUTES;
export type DepartmentKey = keyof typeof DEPARTMENT_ALIASES;
export type Authenticity = "verified" | "uncertain" | "failed";
export type Integrity = "clear" | "suspicious" | "failed";

export interface EmploymentVerificationInput {
  requesterIdentityVerified: boolean;
  purposeVerified: boolean;
  employeeConsentValid: boolean;
  legallyRequired: boolean;
  authenticity: Authenticity;
  integrity: Integrity;
  hrApproval: boolean;
  complianceApproval: boolean;
  requestedFields: string[];
}

export type VerificationDecision =
  | { status: "APPROVED"; allowedFields: string[]; prohibitedFieldsRequested: string[]; reason: "All mandatory controls satisfied." }
  | { status: "REJECTED"; allowedFields: []; reason: string }
  | { status: "MANUAL_REVIEW"; allowedFields: []; reason: string };

export function evaluateEmploymentVerification(input: EmploymentVerificationInput): VerificationDecision {
  if (!input.requesterIdentityVerified) return { status: "REJECTED", allowedFields: [], reason: "Requester identity could not be verified." };
  if (!input.purposeVerified) return { status: "REJECTED", allowedFields: [], reason: "The verification purpose could not be validated." };
  if (!input.employeeConsentValid && !input.legallyRequired) return { status: "REJECTED", allowedFields: [], reason: "Authorization requirements not satisfied." };
  if (input.integrity === "failed") return { status: "REJECTED", allowedFields: [], reason: "Document integrity verification failed." };
  if (input.integrity === "suspicious") return { status: "MANUAL_REVIEW", allowedFields: [], reason: "Document integrity indicators require manual review." };
  if (input.authenticity === "failed") return { status: "REJECTED", allowedFields: [], reason: "Document authenticity requirements were not met." };
  if (input.authenticity === "uncertain") return { status: "MANUAL_REVIEW", allowedFields: [], reason: "Document authenticity could not be reasonably established." };
  const requested = [...new Set(input.requestedFields)];
  const knownFields = new Set<string>([...EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS, ...EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS]);
  if (requested.length === 0 || requested.some(field => !knownFields.has(field))) {
    return { status: "REJECTED", allowedFields: [], reason: "The requested information scope is empty or not recognized by the policy." };
  }
  const prohibitedFieldsRequested = requested.filter(field => (EMPLOYMENT_VERIFICATION_PROHIBITED_FIELDS as readonly string[]).includes(field));
  if (prohibitedFieldsRequested.length > 0) {
    return { status: "REJECTED", allowedFields: [], reason: "The request includes information prohibited from standard employment verification." };
  }
  if (!input.hrApproval || !input.complianceApproval) return { status: "MANUAL_REVIEW", allowedFields: [], reason: "HR and Compliance approval are required before disclosure." };
  const allowed = new Set<string>(EMPLOYMENT_VERIFICATION_ALLOWED_FIELDS);
  return { status: "APPROVED", allowedFields: requested.filter(field => allowed.has(field)), prohibitedFieldsRequested: [], reason: "All mandatory controls satisfied." };
}

export interface InboundAssessment {
  department: DepartmentKey;
  priority: Priority;
  legalThreat?: boolean;
  regulatoryConcern?: boolean;
  privacyRisk?: boolean;
  reputationalRisk?: boolean;
  executiveInvolvement?: boolean;
  fraudIndicator?: boolean;
  authenticityConcern?: boolean;
}

export function assessInboundEmail(input: InboundAssessment) {
  const escalationReasons = [
    input.legalThreat && "legal_threat",
    input.regulatoryConcern && "regulatory_concern",
    input.privacyRisk && "data_privacy_risk",
    input.reputationalRisk && "reputational_risk",
    input.executiveInvolvement && "executive_involvement",
    input.fraudIndicator && "fraud_indicator",
    input.authenticityConcern && "document_authenticity_concern"
  ].filter((value): value is string => Boolean(value));
  return {
    department: input.department,
    externalIdentity: DEPARTMENT_ALIASES[input.department],
    priority: input.priority,
    firstResponseTargetMinutes: SLA_MINUTES[input.priority],
    escalated: escalationReasons.length > 0,
    escalationReasons
  };
}

export const STANDARD_SIGNATURE = (employeeName: string, department: string, alias: string) =>
  `${employeeName}\n${department}\nOperava Global\nEmail: ${alias}\nWebsite: www.operavaglobal.com`;

export const CONFIDENTIALITY_FOOTER =
  "This email and any attachments may contain confidential and privileged information intended solely for the named recipient. Unauthorized use, disclosure, copying, or distribution is prohibited. If you have received this communication in error, please notify the sender immediately and delete the message. © Operava Global. All Rights Reserved.";

export const COMMUNICATION_TEMPLATES = {
  acknowledgement: {
    subject: "Thank you for contacting Operava Global",
    body: "Thank you for reaching out. We have reviewed your request and are coordinating with the appropriate department. We will keep you informed throughout the process."
  },
  salesEnquiry: {
    subject: "Thank you for your interest in Operava Global",
    body: "Thank you for contacting Operava Global and for sharing your requirements. Our Business Development team will review the information and coordinate with the appropriate service specialists so we can provide a relevant and accurate response. If further details are needed, we will contact you directly."
  },
  employmentVerificationApproved: {
    subject: "Employment Verification Response",
    body: "Dear [Recipient Name],\n\nThank you for contacting Operava Global.\n\nFollowing verification of the authorization provided and completion of our validation process, we confirm the following employment information:\n\nEmployee Name: [Employee Name]\nEmployment Start Date: [Employment Start Date]\nEmployment Status: [Active Employee / Former Employee]\n\nIn accordance with our privacy and data protection obligations, no further employment information can be disclosed.\n\nShould you require further assistance, please contact our Human Resources Department.\n\nKind regards,\nMiles Villanueva\nHuman Resources Department\nOperava Global\nhr@operavaglobal.com\nwww.operavaglobal.com"
  },
  employmentVerificationConsentRequired: {
    subject: "Authorization Required for Employment Verification",
    body: "Dear [Recipient Name],\n\nThank you for your inquiry.\n\nAt this time, we are unable to process the employment verification request because the required authorization could not be validated.\n\nTo protect employee privacy and comply with our data protection responsibilities, valid consent must be provided before any employment information can be disclosed.\n\nOnce the necessary authorization has been received and verified, we will be pleased to review the request.\n\nKind regards,\nMiles Villanueva\nHuman Resources Department\nOperava Global\nhr@operavaglobal.com\nwww.operavaglobal.com"
  }
} as const;
