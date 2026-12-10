import { supabase } from './supabase';

export type AccountStatus = 'active' | 'deactivated' | 'suspended';

export type SuspensionCode = 'fraude' | 'incumplimiento' | 'spam' | 'otro' | 'denuncias';

export interface Dashboard {
  pending_verifications: number;
  open_reports: number;
  open_user_reports: number;
  pending_appeals: number;
  suspended_users: number;
  deactivated_users: number;
  total_users: number;
}

export interface EvidenceMessage { at: string; from: 'denunciante' | 'denunciado'; type: string; body: string }
export interface RucCheck {
  hint: string;
  razon_social: string;
  tipo: 'persona' | 'empresa';
  estado: string;
  condicion: string;
  direccion: string | null;
  owner_match: boolean;
  checked_at: string;
  other_accounts: number;
}

export interface VerificationDoc { id: string; type: string; name: string; path: string }
export interface Verification {
  id: string;
  kind: 'professional' | 'business';
  status: 'pending' | 'approved' | 'rejected';
  message: string | null;
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  user_id: string;
  display_name: string;
  username: string | null;
  email: string;
  identity_verified: boolean;
  ruc: RucCheck | null;
  documents: VerificationDoc[];
}

export interface ReportItem {
  reason: string;
  details: string | null;
  reporter: string;
  at: string;
  status: string;
  conversation_id?: string | null;
  evidence?: EvidenceMessage[] | null;
}
export interface Report {
  listing_id: string;
  title: string;
  type: string;
  listing_status: string;
  owner_id: string;
  owner_name: string;
  owner_username: string | null;
  reports: number;
  last_report: string;
  items: ReportItem[];
}

export interface UserReport {
  user_id: string;
  display_name: string;
  username: string | null;
  email: string;
  account_status: AccountStatus;
  suspension_code: SuspensionCode | null;
  is_admin: boolean;
  published_listings: number;
  reports: number;
  last_report: string;
  items: ReportItem[];
}

export interface Appeal {
  id: string;
  message: string;
  status: 'pending' | 'accepted' | 'rejected';
  response: string | null;
  created_at: string;
  reviewed_at: string | null;
  user_id: string;
  display_name: string;
  username: string | null;
  email: string;
  suspension_reason: string | null;
  suspension_code: SuspensionCode | null;
  suspended_at: string | null;
  total_reports: number;
}

export interface AdminUser {
  id: string;
  display_name: string;
  username: string | null;
  email: string;
  verified: boolean;
  professional_verified: boolean;
  business_verified: boolean;
  status: AccountStatus;
  status_reason: string | null;
  suspension_code: SuspensionCode | null;
  last_active_at: string | null;
  created_at: string;
  is_admin: boolean;
}

export interface AuditEntry {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  admin: string;
}

async function rpc<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const api = {
  isAdmin: () => rpc<boolean>('is_admin'),
  dashboard: () => rpc<Dashboard>('admin_dashboard'),
  verifications: (status: string | null) => rpc<Verification[]>('admin_list_verifications', { p_status: status }),
  reviewVerification: (id: string, approve: boolean, reason?: string) =>
    rpc<void>('admin_review_verification', { p_id: id, p_approve: approve, p_reason: reason ?? null }),
  reports: (status: string | null) => rpc<Report[]>('admin_list_reports', { p_status: status }),
  resolveReport: (listingId: string, action: 'dismiss' | 'restore' | 'pause', note?: string) =>
    rpc<void>('admin_resolve_report', { p_listing_id: listingId, p_action: action, p_note: note ?? null }),
  users: (search: string, status: string | null, offset = 0) =>
    rpc<AdminUser[]>('admin_list_users', { p_search: search || null, p_status: status, p_limit: 50, p_offset: offset }),
  setStatus: (userId: string, status: AccountStatus, reason?: string, code?: SuspensionCode) =>
    rpc<void>('admin_set_account_status', { p_user_id: userId, p_status: status, p_reason: reason ?? null, p_code: code ?? null }),
  // 'deleted' = la cuenta se borró; 'anonymized' = tenía tratos u otros registros que se conservan, así que quedó anonimizada.
  deleteUser: (userId: string, reason: string) =>
    rpc<{ result: 'deleted' | 'anonymized' }>('admin_delete_user', { p_user_id: userId, p_reason: reason }),
  userReports: (status: string | null) => rpc<UserReport[]>('admin_list_user_reports', { p_status: status }),
  resolveUserReport: (userId: string, action: 'dismiss' | 'suspend', code?: SuspensionCode, reason?: string) =>
    rpc<void>('admin_resolve_user_report', { p_user_id: userId, p_action: action, p_code: code ?? null, p_reason: reason ?? null }),
  appeals: (status: string | null) => rpc<Appeal[]>('admin_list_appeals', { p_status: status }),
  reviewAppeal: (id: string, accept: boolean, response: string) =>
    rpc<void>('admin_review_appeal', { p_id: id, p_accept: accept, p_response: response }),
  audit: () => rpc<AuditEntry[]>('admin_list_audit', { p_limit: 200 }),
  // Enlace firmado de 2 minutos: el documento nunca es público.
  signedUrl: async (path: string) => {
    const { data, error } = await supabase.storage.from('verification-docs').createSignedUrl(path, 120);
    if (error || !data) throw new Error(error?.message ?? 'No se pudo abrir el documento');
    return data.signedUrl;
  },
};
