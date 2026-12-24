export interface SecretBinding {
  get(): Promise<string>;
}

export interface Env {
  MCP_URL: SecretBinding;
  MCP_TOKEN: SecretBinding;
  EMAIL_REVIEW_PROXY_TOKEN: SecretBinding;
  ACCESS_TEAM_DOMAIN: string;
  ACCESS_AUD: string;
  ADMIN_EMAIL: SecretBinding;
  MCP_PROTOCOL?: string;
}

export interface AccessClaims {
  aud?: string[];
  exp?: number;
  nbf?: number;
  iss?: string;
  email?: string;
  email_verified?: boolean;
  sub?: string;
}

export interface McpEnvelope {
  jsonrpc: string;
  id?: number | string;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { code: number; message: string };
}

export interface ReportReviewRecord {
  decision?: string;
  reviewer_role?: string;
}

export interface ReportPayload {
  status?: string;
  reviews?: ReportReviewRecord[];
  [key: string]: unknown;
}
