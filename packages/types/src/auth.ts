export interface AuthSession {
  userId: string;
  tenantId: string;
  role: 'admin' | 'author' | 'reviewer' | 'viewer' | 'expert';
  expiresAt: string;
}

export interface ZdrStatus {
  tenantId: string;
  agreed: boolean;
  agreedAt: string | null;
}

export interface ApiError {
  error: string;
  message: string;
  details?: Record<string, string[]>;
  timestamp: string;
}

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'ZDR_NOT_CONFIGURED'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'TENANT_SUSPENDED'
  | 'ASSUMPTION_EXPIRED'
  | 'SPEC_DEPENDENCY_UNCONFIRMED'
  | 'INTERNAL_ERROR';
