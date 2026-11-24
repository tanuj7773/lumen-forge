import apiClient from './client';
import type {
  SiteSettings,
  Service,
  Template,
  PortfolioProject,
  PricingPackage,
  ClientLogo,
  Enquiry,
  MediaItem,
  BroadcastSession,
  AdminStats,
  AuthResponse,
  User,
  UserSessionItem,
  PlayerHistoryResponse,
  PaginatedResponse,
  GmailStatus,
  EmailLog,
  KnowledgeItem,
  KnowledgeDocument,
  LumenAiConfig,
  UserRoleProfile,
  Organization,
  OrganizationMember,
  NotificationRecipient,
  Tournament,
  TournamentListItem,
  TournamentDetail,
  SquadListItem,
  SquadDetail,
  SquadCreateInput,
  SquadInvitation,
  SquadInvitationInspection,
  TournamentRosterPlayerInput,
  TournamentRosterSnapshotResponse,
  ExecutiveIntelligenceData,
  UserAnalyticsData,
  PlayerAnalyticsData,
  OrganizationAnalyticsData,
  TournamentAnalyticsData,
  FinancialIntelligenceData,
  GeographicIntelligenceData,
  GrowthEngagementData,
} from '../types';

// ─── Public API ───────────────────────────────────────────────

export const getSettings = () =>
  apiClient.get<SiteSettings>('/api/settings').then((r) => r.data);

export const getServices = () =>
  apiClient.get<Service[]>('/api/services').then((r) => r.data);

export const getTemplates = (params?: {
  search?: string;
  game?: string;
  featured?: boolean;
  page?: number;
  limit?: number;
}) =>
  apiClient
    .get<PaginatedResponse<Template>>('/api/templates', { params })
    .then((r) => r.data);

export const getTemplate = (slug: string) =>
  apiClient.get<Template>(`/api/templates/${slug}`).then((r) => r.data);

export const getPortfolio = (params?: {
  category?: string;
  search?: string;
  featured?: boolean;
  page?: number;
  limit?: number;
}) =>
  apiClient
    .get<PaginatedResponse<PortfolioProject>>('/api/portfolio', { params })
    .then((r) => r.data);

export const getProject = (slug: string) =>
  apiClient.get<PortfolioProject>(`/api/portfolio/${slug}`).then((r) => r.data);

export const getPricing = () =>
  apiClient.get<PricingPackage[]>('/api/pricing').then((r) => r.data);

export const getClients = () =>
  apiClient.get<ClientLogo[]>('/api/clients').then((r) => r.data);

export const submitEnquiry = (data: {
  name: string;
  email: string;
  organization?: string;
  service_required?: string;
  project_type?: string;
  estimated_budget?: string;
  message: string;
  preferred_contact?: string;
}) => apiClient.post('/api/enquiries', data).then((r) => r.data);

// ─── Auth ─────────────────────────────────────────────────────

export const login = (email: string, password: string) =>
  apiClient.post<AuthResponse>('/api/auth/login', { email, password }).then((r) => r.data);

export const registerUser = (data: { name: string; email: string; password: string; phone?: string }) =>
  apiClient.post<AuthResponse>('/api/auth/register', data).then((r) => r.data);

export const loginWithGoogle = (credential: string) =>
  apiClient.post<AuthResponse>('/api/auth/google', { credential }).then((r) => r.data);

export const forgotPassword = (email: string) =>
  apiClient.post<{ message: string }>('/api/auth/forgot-password', { email }).then((r) => r.data);

export const resetPassword = (token: string, password: string) =>
  apiClient.post<{ message: string }>('/api/auth/reset-password', { token, password }).then((r) => r.data);

export const verifyEmail = (token: string) =>
  apiClient.get<{ message: string }>(`/api/auth/verify-email?token=${encodeURIComponent(token)}`).then((r) => r.data);

export const resendVerification = () =>
  apiClient.post<{ message: string }>('/api/auth/resend-verification').then((r) => r.data);

export const getMe = () =>
  apiClient.get<User>('/api/auth/me').then((r) => r.data);

export const updateProfile = (data: Partial<User>) =>
  apiClient.put<User>('/api/auth/me', data).then((r) => r.data);

export const uploadAvatar = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return apiClient.post<{ status: string; avatar_url: string; user: User }>('/api/auth/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then((r) => r.data);
};

export const changePassword = (data: { current_password: string; new_password: string }) =>
  apiClient.post<{ message: string }>('/api/auth/change-password', data).then((r) => r.data);

export const requestAccountDeletion = () =>
  apiClient.post<{ message: string }>('/api/auth/request-account-deletion').then((r) => r.data);

export const getActiveSessions = () =>
  apiClient.get<{ current_session: any; sessions: UserSessionItem[] }>('/api/auth/sessions').then((r) => r.data);

export const revokeAllSessions = () =>
  apiClient.post<{ message: string }>('/api/auth/revoke-sessions').then((r) => r.data);

export const getPlayerHistory = () =>
  apiClient.get<PlayerHistoryResponse>('/api/auth/me/player-history').then((r) => r.data);

// ─── Admin API ────────────────────────────────────────────────

export const adminGetSettings = () =>
  apiClient.get<SiteSettings>('/api/admin/settings').then((r) => r.data);

export const adminUpdateSettings = (data: Partial<SiteSettings>) =>
  apiClient.put<SiteSettings>('/api/admin/settings', data).then((r) => r.data);

export const adminGetStats = () =>
  apiClient.get<AdminStats>('/api/admin/stats').then((r) => r.data);

// Templates
export const adminGetTemplates = (params?: { search?: string; game?: string; status?: string }) =>
  apiClient.get<Template[]>('/api/admin/templates', { params }).then((r) => r.data);

export const adminCreateTemplate = (data: Partial<Template>) =>
  apiClient.post<Template>('/api/admin/templates', data).then((r) => r.data);

export const adminUpdateTemplate = (id: number, data: Partial<Template>) =>
  apiClient.put<Template>(`/api/admin/templates/${id}`, data).then((r) => r.data);

export const adminUpdateTemplateStatus = (id: number, status: string) =>
  apiClient.patch<Template>(`/api/admin/templates/${id}/status?status=${status}`).then((r) => r.data);

export const adminToggleTemplateFeatured = (id: number, featured: boolean) =>
  apiClient.patch<Template>(`/api/admin/templates/${id}/featured?featured=${featured}`).then((r) => r.data);

export const adminDeleteTemplate = (id: number) =>
  apiClient.delete(`/api/admin/templates/${id}`).then((r) => r.data);

// Portfolio
export const adminGetPortfolio = (params?: { search?: string; category?: string }) =>
  apiClient.get<PortfolioProject[]>('/api/admin/portfolio', { params }).then((r) => r.data);

export const adminCreatePortfolio = (data: Partial<PortfolioProject>) =>
  apiClient.post<PortfolioProject>('/api/admin/portfolio', data).then((r) => r.data);

export const adminUpdatePortfolio = (id: number, data: Partial<PortfolioProject>) =>
  apiClient.put<PortfolioProject>(`/api/admin/portfolio/${id}`, data).then((r) => r.data);

export const adminDeletePortfolio = (id: number) =>
  apiClient.delete(`/api/admin/portfolio/${id}`).then((r) => r.data);

// Pricing
export const adminGetPricing = () =>
  apiClient.get<PricingPackage[]>('/api/admin/pricing').then((r) => r.data);

export const adminCreatePricing = (data: Partial<PricingPackage>) =>
  apiClient.post<PricingPackage>('/api/admin/pricing', data).then((r) => r.data);

export const adminUpdatePricing = (id: number, data: Partial<PricingPackage>) =>
  apiClient.put<PricingPackage>(`/api/admin/pricing/${id}`, data).then((r) => r.data);

export const adminDeletePricing = (id: number) =>
  apiClient.delete(`/api/admin/pricing/${id}`).then((r) => r.data);

// Clients
export const adminGetClients = () =>
  apiClient.get<ClientLogo[]>('/api/admin/clients').then((r) => r.data);

export const adminCreateClient = (data: Partial<ClientLogo>) =>
  apiClient.post<ClientLogo>('/api/admin/clients', data).then((r) => r.data);

export const adminUpdateClient = (id: number, data: Partial<ClientLogo>) =>
  apiClient.put<ClientLogo>(`/api/admin/clients/${id}`, data).then((r) => r.data);

export const adminDeleteClient = (id: number) =>
  apiClient.delete(`/api/admin/clients/${id}`).then((r) => r.data);

// Services
export const adminGetServices = () =>
  apiClient.get<Service[]>('/api/admin/services').then((r) => r.data);

export const adminCreateService = (data: Partial<Service>) =>
  apiClient.post<Service>('/api/admin/services', data).then((r) => r.data);

export const adminUpdateService = (id: number, data: Partial<Service>) =>
  apiClient.put<Service>(`/api/admin/services/${id}`, data).then((r) => r.data);

export const adminDeleteService = (id: number) =>
  apiClient.delete(`/api/admin/services/${id}`).then((r) => r.data);

// Enquiries
export const adminGetEnquiries = (params?: { status?: string; search?: string }) =>
  apiClient.get<Enquiry[]>('/api/admin/enquiries', { params }).then((r) => r.data);

export const adminGetEnquiry = (id: number) =>
  apiClient.get<Enquiry>(`/api/admin/enquiries/${id}`).then((r) => r.data);

export const adminPatchEnquiry = (id: number, data: Partial<Enquiry>) =>
  apiClient.patch<Enquiry>(`/api/admin/enquiries/${id}`, data).then((r) => r.data);

export const adminDeleteEnquiry = (id: number) =>
  apiClient.delete(`/api/admin/enquiries/${id}`).then((r) => r.data);

// Media
export const adminGetMedia = (mimeType?: string) =>
  apiClient.get<MediaItem[]>('/api/admin/media', { params: { mime_type: mimeType } }).then((r) => r.data);

export const adminUploadMedia = (file: File, altText?: string) => {
  const fd = new FormData();
  fd.append('file', file);
  if (altText) fd.append('alt_text', altText);
  return apiClient
    .post<MediaItem>('/api/admin/media/upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data);
};

export const adminDeleteMedia = (id: number) =>
  apiClient.delete(`/api/admin/media/${id}`).then((r) => r.data);

// Users
export const adminGetUsers = () =>
  apiClient.get<User[]>('/api/admin/users').then((r) => r.data);

export const adminCreateUser = (data: {
  name: string;
  email: string;
  password: string;
  role: string;
  status?: string;
}) => apiClient.post<User>('/api/admin/users', data).then((r) => r.data);

export const adminUpdateUser = (id: number, data: Partial<User & { password?: string }>) =>
  apiClient.put<User>(`/api/admin/users/${id}`, data).then((r) => r.data);

export const adminDeleteUser = (id: number) =>
  apiClient.delete(`/api/admin/users/${id}`).then((r) => r.data);

// Gmail Integration
export const adminGetGmailStatus = () =>
  apiClient.get<GmailStatus>('/api/admin/gmail/status').then((r) => r.data);

export const adminConnectGmail = (authorization_code: string, redirect_uri: string) =>
  apiClient.post<{ message: string }>('/api/admin/gmail/connect', { authorization_code, redirect_uri }).then((r) => r.data);

export const adminSetGmailToken = (refresh_token: string, studio_email: string) =>
  apiClient.post<{ message: string }>('/api/admin/gmail/set-token', { refresh_token, studio_email }).then((r) => r.data);

export const adminDisconnectGmail = () =>
  apiClient.delete<{ message: string }>('/api/admin/gmail/disconnect').then((r) => r.data);

export const adminSendTestEmail = (to_email: string) =>
  apiClient.post<{ message: string }>('/api/admin/gmail/test', { to_email }).then((r) => r.data);

export const adminGetEmailLogs = (limit = 50) =>
  apiClient.get<EmailLog[]>('/api/admin/gmail/logs', { params: { limit } }).then((r) => r.data);

export const adminGetGmailAuthUrl = (redirect_uri: string) =>
  apiClient.get<{ auth_url: string }>('/api/admin/gmail/auth-url', { params: { redirect_uri } }).then((r) => r.data);

// ─── Lumen AI Assistant & Knowledge Base ──────────────────────

export const lumenAiChat = (message: string, conversation_id?: string, user_name?: string) =>
  apiClient
    .post<{ conversation_id: string; reply: string; sources: any[]; model_used: string }>(
      '/api/lumen-ai/chat',
      { message, conversation_id, user_name }
    )
    .then((r) => r.data);

export const lumenAiGetConversation = (conversation_id: string) =>
  apiClient.get<{ id: string; title: string; messages: any[] }>(`/api/lumen-ai/conversations/${conversation_id}`).then((r) => r.data);

export const lumenAiDeleteConversation = (conversation_id: string) =>
  apiClient.delete(`/api/lumen-ai/conversations/${conversation_id}`).then((r) => r.data);

export const lumenAiSubmitEnquiry = (data: {
  name: string;
  email: string;
  organization?: string;
  service_required?: string;
  project_type?: string;
  estimated_budget?: string;
  message: string;
  conversation_id?: string;
}) => apiClient.post<{ enquiry_id: number; message: string }>('/api/lumen-ai/enquiry', data).then((r) => r.data);

// Admin Knowledge Manager
export const adminGetKnowledge = (params?: { category?: string; status?: string; search?: string; document_id?: number }) =>
  apiClient.get<KnowledgeItem[]>('/api/admin/knowledge', { params }).then((r) => r.data);

export const adminGetKnowledgeDocuments = () =>
  apiClient.get<KnowledgeDocument[]>('/api/admin/knowledge/documents').then((r) => r.data);

export const adminReprocessKnowledgeDoc = (id: number) =>
  apiClient.post<{ message: string; status: string; chunk_count: number }>(`/api/admin/knowledge/documents/${id}/reprocess`).then((r) => r.data);

export const adminDeleteKnowledgeDoc = (id: number) =>
  apiClient.delete<{ message: string }>(`/api/admin/knowledge/documents/${id}`).then((r) => r.data);

export const adminCreateKnowledge = (data: Partial<KnowledgeItem>) =>
  apiClient.post<{ message: string; id: number }>('/api/admin/knowledge', data).then((r) => r.data);

export const adminGetKnowledgeItem = (id: number) =>
  apiClient.get<KnowledgeItem>(`/api/admin/knowledge/${id}`).then((r) => r.data);

export const adminUpdateKnowledge = (id: number, data: Partial<KnowledgeItem>) =>
  apiClient.put<{ message: string }>(`/api/admin/knowledge/${id}`, data).then((r) => r.data);

export const adminDeleteKnowledge = (id: number) =>
  apiClient.delete(`/api/admin/knowledge/${id}`).then((r) => r.data);

export const adminSeedKnowledge = () =>
  apiClient.post<{ message: string }>('/api/admin/knowledge/seed').then((r) => r.data);

export const adminUploadKnowledgeDoc = (file: File, category: string, title?: string) => {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('category', category);
  if (title) fd.append('title', title);
  return apiClient.post<{ message: string; id: number }>('/api/admin/knowledge/upload-doc', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then((r) => r.data);
};

export const adminGetLumenAiConfig = () =>
  apiClient.get<LumenAiConfig>('/api/admin/lumen-ai/config').then((r) => r.data);

export const adminUpdateLumenAiConfig = (data: Partial<LumenAiConfig> & { gemini_api_key?: string }) =>
  apiClient.put<{ message: string }>('/api/admin/lumen-ai/config', data).then((r) => r.data);

export const adminTestPreviewLumenAi = (prompt: string, user_name?: string) =>
  apiClient.post<{ reply: string; sources: any[]; model_used: string }>('/api/admin/lumen-ai/test-preview', { prompt, user_name }).then((r) => r.data);

// ─── TMS & Multi-Role Endpoints ─────────────────────────────────

export const getMyRoleProfile = () =>
  apiClient.get<UserRoleProfile>('/api/tms/roles/me').then((r) => r.data);

export const getOrganizations = () =>
  apiClient.get<Organization[]>('/api/tms/organizations').then((r) => r.data);

export const createOrganization = (data: Partial<Organization>) =>
  apiClient.post<Organization>('/api/tms/organizations', data).then((r) => r.data);

export const getOrganization = (idOrSlug: string) =>
  apiClient.get<Organization>(`/api/tms/organizations/${idOrSlug}`).then((r) => r.data);

export const updateOrganization = (id: number, data: Partial<Organization>) =>
  apiClient.put<Organization>(`/api/tms/organizations/${id}`, data).then((r) => r.data);

export const getOrganizationMembers = (id: number) =>
  apiClient.get<OrganizationMember[]>(`/api/tms/organizations/${id}/members`).then((r) => r.data);

export const addOrganizationMember = (id: number, data: { email: string; role: string }) =>
  apiClient.post<{ message: string; membership_id: number }>(`/api/tms/organizations/${id}/members`, data).then((r) => r.data);

export const getOrganizationStats = (id: number) =>
  apiClient.get(`/api/tms/organizations/${id}/stats`).then((r) => r.data);

export const getTournamentAuditLogs = (tourneyId: number) =>
  apiClient.get<any[]>(`/api/tms/tournaments/${tourneyId}/audit-logs`).then((r) => r.data);

// ─── Lumen Notify Endpoints ─────────────────────────────────────

export const getMyNotifications = (limit = 25) =>
  apiClient
    .get<{ notifications: NotificationRecipient[]; unread_count: number }>('/api/notifications', {
      params: { limit },
    })
    .then((r) => r.data);

export const markNotificationRead = (id: number) =>
  apiClient.put<{ status: string; message: string }>(`/api/notifications/${id}/read`).then((r) => r.data);

export const markAllNotificationsRead = () =>
  apiClient.put<{ status: string; marked_read_count: number }>('/api/notifications/read-all').then((r) => r.data);

export const sendTestNotification = (title?: string, body?: string) =>
  apiClient
    .post<{ status: string; job_id: number; message: string }>('/api/notifications/test', {
      title: title || 'Tournament Alert',
      body: body || 'Test notification from Lumen Notify engine.',
    })
    .then((r) => r.data);

// ─── Tournament Endpoints ───────────────────────────────────────

export const getTournaments = (params?: {
  game?: string;
  status?: string;
  search?: string;
  org_id?: number;
}) =>
  apiClient.get<TournamentListItem[]>('/api/tms/tournaments', { params }).then((r) => r.data);

export const getTournamentDetail = (idOrSlug: string) =>
  apiClient.get<TournamentDetail>(`/api/tms/tournaments/${idOrSlug}`).then((r) => r.data);

export const createTournament = (data: Partial<Tournament> & { org_id: number }) =>
  apiClient.post<Tournament>('/api/tms/tournaments', data).then((r) => r.data);

export const updateTournament = (id: number, data: Partial<Tournament>) =>
  apiClient.put<Tournament>(`/api/tms/tournaments/${id}`, data).then((r) => r.data);

export const addTournamentStage = (tourneyId: number, data: { name: string; order_index?: number; stage_type?: string }) =>
  apiClient.post(`/api/tms/tournaments/${tourneyId}/stages`, data).then((r) => r.data);

export const addTournamentGroup = (tourneyId: number, stageId: number, data: { name: string }) =>
  apiClient.post(`/api/tms/tournaments/${tourneyId}/stages/${stageId}/groups`, data).then((r) => r.data);

// ─── Phase 4 — Registration Endpoints ──────────────────────────

import type { RegistrationDetail, MyRegistration, PlayerEntry, Match, TournamentStandings } from '../types';

export const registerTeam = (
  tourneyId: number,
  data: { team_name: string; tag?: string; logo_url?: string; players: PlayerEntry[] }
) =>
  apiClient
    .post<{ message: string; registration_id: number; team_id: number; slot_number: number; status: string; tournament_slug: string }>(
      `/api/tms/tournaments/${tourneyId}/register`,
      data
    )
    .then((r) => r.data);

export const getTournamentRegistrations = (tourneyId: number, status?: string) =>
  apiClient
    .get<RegistrationDetail[]>(`/api/tms/tournaments/${tourneyId}/registrations`, { params: status ? { status } : {} })
    .then((r) => r.data);

export const updateRegistrationStatus = (
  regId: number,
  data: { status: string; notes?: string; group_id?: number }
) =>
  apiClient
    .put<{ message: string; registration_id: number }>(`/api/tms/registrations/${regId}/status`, data)
    .then((r) => r.data);

export const getMyRegistrations = () =>
  apiClient.get<MyRegistration[]>('/api/tms/my-registrations').then((r) => r.data);

export const verifyRosterPlayer = (regId: number, rosterId: number) =>
  apiClient.put<{ message: string }>(`/api/tms/registrations/${regId}/roster/${rosterId}/verify`).then((r) => r.data);

// ─── Phase 5 — Match & Standings Endpoints ──────────────────────

export const getTournamentMatches = (tourneyId: number, stageId?: number) =>
  apiClient
    .get<Match[]>(`/api/tms/tournaments/${tourneyId}/matches`, { params: stageId ? { stage_id: stageId } : {} })
    .then((r) => r.data);

export const createMatch = (
  tourneyId: number,
  data: {
    stage_id?: number;
    group_id?: number;
    match_number: number;
    map_name?: string;
    custom_room_id?: string;
    custom_room_password?: string;
    start_time?: string;
  }
) => apiClient.post<Match>(`/api/tms/tournaments/${tourneyId}/matches`, data).then((r) => r.data);

export const submitMatchScores = (
  matchId: number,
  scores: { team_id: number; placement: number; kill_points: number; wwcd: boolean; penalties: number }[]
) =>
  apiClient
    .post<{ message: string; match_id: number; scores_count: number; preset_used: string }>(
      `/api/tms/matches/${matchId}/scores`,
      { scores }
    )
    .then((r) => r.data);

export const getTournamentStandings = (tourneyId: number, stageId?: number) =>
  apiClient
    .get<TournamentStandings>(`/api/tms/tournaments/${tourneyId}/standings`, {
      params: stageId ? { stage_id: stageId } : {},
    })
    .then((r) => r.data);

export const getMatchDetail = (matchId: number) =>
  apiClient.get<Match>(`/api/tms/matches/${matchId}`).then((r) => r.data);

// ─── Chunk 3 — Squad Management & Tournament Roster Endpoints ────────────────

export const createSquad = (data: SquadCreateInput) =>
  apiClient.post<{ message: string; squad: any; invite_code: string }>('/api/tms/squads', data).then((r) => r.data);

export const getMySquads = () =>
  apiClient.get<SquadListItem[]>('/api/tms/squads/my').then((r) => r.data);

export const getSquadDetail = (teamId: number) =>
  apiClient.get<SquadDetail>(`/api/tms/squads/${teamId}`).then((r) => r.data);

export const updateSquad = (teamId: number, data: Partial<SquadCreateInput>) =>
  apiClient.put<{ message: string; squad: any }>(`/api/tms/squads/${teamId}`, data).then((r) => r.data);

export const deleteSquad = (teamId: number) =>
  apiClient.delete<{ message: string }>(`/api/tms/squads/${teamId}`).then((r) => r.data);

export const createSquadInvitation = (teamId: number, data?: { expires_days?: number; max_uses?: number }) =>
  apiClient.post<{ message: string; invitation: SquadInvitation }>(`/api/tms/squads/${teamId}/invitations`, data || {}).then((r) => r.data);

export const inspectSquadInvitation = (code: string) =>
  apiClient.get<SquadInvitationInspection>(`/api/tms/squads/invitations/inspect/${code}`).then((r) => r.data);

export const respondSquadInvitation = (data: { invite_code: string; action: 'accept' | 'decline' }) =>
  apiClient.post<{ message: string; squad_id?: number; squad_name?: string }>('/api/tms/squads/invitations/respond', data).then((r) => r.data);

export const revokeSquadInvitation = (teamId: number, invId: number) =>
  apiClient.post<{ message: string }>(`/api/tms/squads/${teamId}/invitations/${invId}/revoke`).then((r) => r.data);

export const submitSquadJoinRequest = (teamId: number, message?: string) =>
  apiClient.post<{ message: string }>(`/api/tms/squads/${teamId}/join-requests`, { message }).then((r) => r.data);

export const respondSquadJoinRequest = (teamId: number, reqId: number, action: 'approve' | 'reject') =>
  apiClient.post<{ message: string }>(`/api/tms/squads/${teamId}/join-requests/${reqId}/respond`, { action }).then((r) => r.data);

export const transferSquadCaptaincy = (teamId: number, new_captain_user_id: number) =>
  apiClient.post<{ message: string }>(`/api/tms/squads/${teamId}/transfer-captaincy`, { new_captain_user_id }).then((r) => r.data);

export const removeSquadMember = (teamId: number, rosterId: number) =>
  apiClient.delete<{ message: string }>(`/api/tms/squads/${teamId}/members/${rosterId}`).then((r) => r.data);

export const leaveSquad = (teamId: number) =>
  apiClient.post<{ message: string }>(`/api/tms/squads/${teamId}/leave`).then((r) => r.data);

export const updateSquadMemberRole = (
  teamId: number,
  rosterId: number,
  data: { role?: 'starter' | 'substitute'; tactical_role?: string; action?: string }
) =>
  apiClient.put<{ message: string }>(`/api/tms/squads/${teamId}/members/${rosterId}`, data).then((r) => r.data);

export const submitTournamentRoster = (
  tourneyId: number,
  data: { team_id: number; players: TournamentRosterPlayerInput[]; notes?: string }
) =>
  apiClient.post<{
    message: string;
    registration_id: number;
    team_id: number;
    slot_number: number;
    status: string;
    starters_count: number;
    substitutes_count: number;
    total_players: number;
    roster: any[];
  }>(`/api/tms/tournaments/${tourneyId}/roster`, data).then((r) => r.data);

export const getTournamentRoster = (tourneyId: number, regId: number) =>
  apiClient.get<TournamentRosterSnapshotResponse>(`/api/tms/tournaments/${tourneyId}/registrations/${regId}/roster`).then((r) => r.data);

export const confirmTournamentRosterParticipation = (
  tourneyId: number,
  rosterMemberId: number,
  action: 'confirm' | 'decline'
) =>
  apiClient.post<{ message: string }>(`/api/tms/tournaments/${tourneyId}/roster/${rosterMemberId}/confirm`, { action }).then((r) => r.data);

// ─── Chunk 4 — Lumen Intelligence Endpoints ─────────────────────────────────

export const getExecutiveIntelligence = (params?: {
  preset?: string;
  start_date?: string;
  end_date?: string;
  game?: string;
  org_id?: number;
}) =>
  apiClient.get<ExecutiveIntelligenceData>('/api/tms/intelligence/executive', { params }).then((r) => r.data);

export const getUserAnalytics = (params?: {
  preset?: string;
  start_date?: string;
  end_date?: string;
  role?: string;
  status?: string;
}) =>
  apiClient.get<UserAnalyticsData>('/api/tms/intelligence/users', { params }).then((r) => r.data);

export const getPlayerAnalytics = (params?: {
  preset?: string;
  start_date?: string;
  end_date?: string;
  game?: string;
  org_id?: number;
  tourney_id?: number;
}) =>
  apiClient.get<PlayerAnalyticsData>('/api/tms/intelligence/players', { params }).then((r) => r.data);

export const getOrganizationAnalytics = (params?: {
  preset?: string;
  start_date?: string;
  end_date?: string;
}) =>
  apiClient.get<OrganizationAnalyticsData>('/api/tms/intelligence/organizations', { params }).then((r) => r.data);

export const getOrganizationDetailAnalytics = (orgId: number) =>
  apiClient.get<any>(`/api/tms/intelligence/organizations/${orgId}`).then((r) => r.data);

export const getTournamentAnalytics = (params?: {
  preset?: string;
  start_date?: string;
  end_date?: string;
  game?: string;
  org_id?: number;
  status?: string;
}) =>
  apiClient.get<TournamentAnalyticsData>('/api/tms/intelligence/tournaments', { params }).then((r) => r.data);

export const getFinancialIntelligence = (params?: {
  preset?: string;
  start_date?: string;
  end_date?: string;
}) =>
  apiClient.get<FinancialIntelligenceData>('/api/tms/intelligence/financial', { params }).then((r) => r.data);

export const getGeographicIntelligence = (params?: {
  preset?: string;
  country?: string;
  state?: string;
  game?: string;
}) =>
  apiClient.get<GeographicIntelligenceData>('/api/tms/intelligence/geographic', { params }).then((r) => r.data);

export const getGeographicPlayers = (params?: {
  country?: string;
  state?: string;
  city?: string;
  game?: string;
  search?: string;
  page?: number;
  page_size?: number;
}) =>
  apiClient
    .get<GeographicPlayersResponse>('/api/tms/intelligence/geographic/players', { params })
    .then((r) => r.data);

export const getGrowthEngagement = (params?: {
  preset?: string;
  start_date?: string;
  end_date?: string;
}) =>
  apiClient.get<GrowthEngagementData>('/api/tms/intelligence/growth', { params }).then((r) => r.data);

export const getIntelligenceExportUrl = (params: {
  report_type: string;
  format: 'csv' | 'json' | 'html';
  preset?: string;
  start_date?: string;
  end_date?: string;
  game?: string;
  org_id?: number;
}) => {
  const query = new URLSearchParams(params as any).toString();
  return `${apiClient.defaults.baseURL || ''}/api/tms/intelligence/export?${query}`;
};

// ─── Chunk 5 — Tournament Operations & Bracket Endpoints ────────────────────

export const updateTournamentLifecycle = (tourneyId: number, data: { status: string; reason?: string }) =>
  apiClient.put<{ message: string; tournament_id: number; old_status: string; new_status: string }>(
    `/api/tms/tournaments/${tourneyId}/lifecycle`,
    data
  ).then((r) => r.data);

export const updateRegistrationStatusControlled = (
  tourneyId: number,
  regId: number,
  data: { status: string; rejection_reason?: string; notes?: string }
) =>
  apiClient.put<{ message: string; registration_id: number; status: string; rejection_reason?: string }>(
    `/api/tms/tournaments/${tourneyId}/registrations/${regId}/status`,
    data
  ).then((r) => r.data);

export const withdrawRegistration = (tourneyId: number, regId: number) =>
  apiClient.post<{ message: string; registration_id: number }>(
    `/api/tms/tournaments/${tourneyId}/registrations/${regId}/withdraw`
  ).then((r) => r.data);

export const replaceRosterPlayer = (
  tourneyId: number,
  regId: number,
  data: {
    old_in_game_id: string;
    new_player_name: string;
    new_in_game_id: string;
    new_role?: string;
    new_tactical_role?: string;
  }
) =>
  apiClient.post<{ message: string; registration_id: number; new_player_name: string }>(
    `/api/tms/tournaments/${tourneyId}/registrations/${regId}/replace-player`,
    data
  ).then((r) => r.data);

export const teamCheckIn = (tourneyId: number) =>
  apiClient.post<{ message: string; tournament_id: number; registration_id: number }>(
    `/api/tms/tournaments/${tourneyId}/check-in`
  ).then((r) => r.data);

export const listTournamentCheckIns = (tourneyId: number) =>
  apiClient.get<{
    total_eligible_teams: number;
    checked_in_count: number;
    pending_count: number;
    attendance_rate_pct: number;
    checked_in_teams: any[];
    pending_check_in_teams: any[];
  }>(`/api/tms/tournaments/${tourneyId}/check-ins`).then((r) => r.data);

export const generateTournamentBracket = (
  tourneyId: number,
  data: { stage_id?: number; format: string; seed_type?: string; force?: boolean }
) =>
  apiClient.post<{ message: string; tournament_id: number; format: string; matches_count: number }>(
    `/api/tms/tournaments/${tourneyId}/bracket/generate`,
    data
  ).then((r) => r.data);

export const getTournamentBracket = (tourneyId: number, stage_id?: number) =>
  apiClient.get<{
    tournament_id: number;
    total_matches: number;
    total_rounds: number;
    rounds: { round_number: number; round_name: string; matches: any[] }[];
  }>(`/api/tms/tournaments/${tourneyId}/bracket`, { params: { stage_id } }).then((r) => r.data);

export const updateMatchSchedule = (
  matchId: number,
  data: {
    start_time?: string;
    map_name?: string;
    custom_room_id?: string;
    custom_room_password?: string;
    reason?: string;
  }
) =>
  apiClient.put<{ message: string; match_id: number }>(`/api/tms/matches/${matchId}/schedule`, data).then((r) => r.data);

export const submitValorantMatchResult = (
  matchId: number,
  data: {
    team_a_score: number;
    team_b_score: number;
    winner_team_id: number;
    map_scores?: { map_name: string; team_a_rounds: number; team_b_rounds: number }[];
    notes?: string;
  }
) =>
  apiClient.post<{ message: string; match_id: number; winner_id: number }>(
    `/api/tms/matches/${matchId}/valorant-result`,
    data
  ).then((r) => r.data);

export const verifyOfficialMatchResult = (
  matchId: number,
  data: { action: 'verify' | 'reject'; reason?: string }
) =>
  apiClient.post<{ message: string; match_id: number; status: string }>(
    `/api/tms/matches/${matchId}/verify-result`,
    data
  ).then((r) => r.data);

export const getPulsecastOverlayFeed = (tourneyId: number, stageId?: number) =>
  apiClient.get<any>(`/api/tms/broadcast/${tourneyId}/overlay-data`, { params: { stage_id: stageId } }).then((r) => r.data);

// ─── Chunk 7: CRM & Commercial Operations ───────────────────

export const getCrmOverview = () =>
  apiClient.get<any>('/api/crm/overview').then((r) => r.data);

export const listCrmClients = (params?: { status?: string; search?: string; include_archived?: boolean }) =>
  apiClient.get<any>('/api/crm/clients', { params }).then((r) => r.data);

export const createCrmClient = (data: any, forceDuplicate = false) =>
  apiClient.post<any>('/api/crm/clients', data, { params: { force_duplicate: forceDuplicate } }).then((r) => r.data);

export const getCrmClientDetail = (clientId: number) =>
  apiClient.get<any>(`/api/crm/clients/${clientId}`).then((r) => r.data);

export const updateCrmClient = (clientId: number, data: any) =>
  apiClient.put<any>(`/api/crm/clients/${clientId}`, data).then((r) => r.data);

export const archiveCrmClient = (clientId: number) =>
  apiClient.post<any>(`/api/crm/clients/${clientId}/archive`).then((r) => r.data);

export const restoreCrmClient = (clientId: number) =>
  apiClient.post<any>(`/api/crm/clients/${clientId}/restore`).then((r) => r.data);

export const listCrmLeads = (params?: { status?: string; source?: string; priority?: string }) =>
  apiClient.get<any>('/api/crm/leads', { params }).then((r) => r.data);

export const createCrmLead = (data: any) =>
  apiClient.post<any>('/api/crm/leads', data).then((r) => r.data);

export const updateCrmLead = (leadId: number, params: { status?: string; priority?: string; lost_reason?: string }) =>
  apiClient.put<any>(`/api/crm/leads/${leadId}`, null, { params }).then((r) => r.data);

export const convertCrmLead = (leadId: number) =>
  apiClient.post<any>(`/api/crm/leads/${leadId}/convert`).then((r) => r.data);

export const listCrmQuotations = (params?: { client_id?: number; status?: string }) =>
  apiClient.get<any>('/api/crm/quotations', { params }).then((r) => r.data);

export const createCrmQuotation = (data: any) =>
  apiClient.post<any>('/api/crm/quotations', data).then((r) => r.data);

export const getCrmQuotationDetail = (quotationId: number) =>
  apiClient.get<any>(`/api/crm/quotations/${quotationId}`).then((r) => r.data);

export const updateCrmQuotationStatus = (quotationId: number, statusVal: string) =>
  apiClient.put<any>(`/api/crm/quotations/${quotationId}/status`, null, { params: { status: statusVal } }).then((r) => r.data);

export const convertQuotationToProject = (quotationId: number) =>
  apiClient.post<any>(`/api/crm/quotations/${quotationId}/convert-to-project`).then((r) => r.data);

export const listCrmProjects = (params?: { client_id?: number; status?: string }) =>
  apiClient.get<any>('/api/crm/projects', { params }).then((r) => r.data);

export const createCrmProject = (data: any) =>
  apiClient.post<any>('/api/crm/projects', data).then((r) => r.data);

export const getCrmProjectDetail = (projectId: number) =>
  apiClient.get<any>(`/api/crm/projects/${projectId}`).then((r) => r.data);

export const addProjectMilestone = (projectId: number, data: any) =>
  apiClient.post<any>(`/api/crm/projects/${projectId}/milestones`, data).then((r) => r.data);

export const updateProjectMilestone = (projectId: number, milestoneId: number, statusVal: string) =>
  apiClient.put<any>(`/api/crm/projects/${projectId}/milestones/${milestoneId}`, null, { params: { status: statusVal } }).then((r) => r.data);

// ─── Chunk 7: Finance & Invoicing Operations ─────────────────

export const getFinanceOverview = () =>
  apiClient.get<any>('/api/finance/overview').then((r) => r.data);

export const listFinanceInvoices = (params?: { client_id?: number; status?: string }) =>
  apiClient.get<any>('/api/finance/invoices', { params }).then((r) => r.data);

export const createFinanceInvoice = (data: any) =>
  apiClient.post<any>('/api/finance/invoices', data).then((r) => r.data);

export const getFinanceInvoiceDetail = (invoiceId: number) =>
  apiClient.get<any>(`/api/finance/invoices/${invoiceId}`).then((r) => r.data);

export const listFinancePayments = (params?: { invoice_id?: number; tournament_id?: number; verification_status?: string }) =>
  apiClient.get<any>('/api/finance/payments', { params }).then((r) => r.data);

export const recordFinancePayment = (data: any) =>
  apiClient.post<any>('/api/finance/payments', data).then((r) => r.data);

export const verifyFinancePayment = (paymentId: number, verified: boolean, notes?: string) =>
  apiClient.post<any>(`/api/finance/payments/${paymentId}/verify`, null, { params: { verified, notes } }).then((r) => r.data);

export const listFinanceExpenses = (params?: { category?: string; approval_status?: string }) =>
  apiClient.get<any>('/api/finance/expenses', { params }).then((r) => r.data);

export const recordFinanceExpense = (data: any) =>
  apiClient.post<any>('/api/finance/expenses', data).then((r) => r.data);

export const approveFinanceExpense = (expenseId: number, approved: boolean) =>
  apiClient.post<any>(`/api/finance/expenses/${expenseId}/approve`, null, { params: { approved } }).then((r) => r.data);

export const payFinanceExpense = (expenseId: number) =>
  apiClient.post<any>(`/api/finance/expenses/${expenseId}/pay`).then((r) => r.data);

export const initiateFinanceRefund = (data: any) =>
  apiClient.post<any>('/api/finance/refunds', data).then((r) => r.data);

export const processFinanceRefund = (refundId: number, approve: boolean) =>
  apiClient.post<any>(`/api/finance/refunds/${refundId}/process`, null, { params: { approve } }).then((r) => r.data);

export const getFinanceAuditLogs = (entityType?: string) =>
  apiClient.get<any>('/api/finance/audit-logs', { params: { entity_type: entityType } }).then((r) => r.data);

export const getFinanceReconciliation = () =>
  apiClient.get<any>('/api/finance/reconciliation').then((r) => r.data);

// ─── Chunk 8: System Health, Backups & Media Uploads ─────────

export const getSystemHealth = () =>
  apiClient.get<any>('/api/system/health/detailed').then((r) => r.data);

export const getSystemBackupStatus = () =>
  apiClient.get<any>('/api/system/backup/status').then((r) => r.data);

export const createSystemBackup = () =>
  apiClient.post<any>('/api/system/backup/create').then((r) => r.data);

export const listSystemBackups = () =>
  apiClient.get<any>('/api/system/backup/list').then((r) => r.data);

export const getSecurityAudit = () =>
  apiClient.get<any>('/api/system/security/audit').then((r) => r.data);

export const getSheetsStatus = () =>
  apiClient.get<any>('/api/system/integrations/sheets/status').then((r) => r.data);

export const listMediaAssets = (params?: { entity_type?: string; entity_id?: number; asset_type?: string }) =>
  apiClient.get<any>('/api/uploads/assets', { params }).then((r) => r.data);

// ─── Chunk 9: Event-Day Operations, Check-In, Match Rooms & Disputes ───

export const getCheckinConfig = (tourneyId: number) =>
  apiClient.get<any>(`/api/tms/tournaments/${tourneyId}/checkin-config`).then((r) => r.data);

export const updateCheckinConfig = (tourneyId: number, data: any) =>
  apiClient.put<any>(`/api/tms/tournaments/${tourneyId}/checkin-config`, data).then((r) => r.data);

export const generateCheckinToken = (tourneyId: number, params?: { registration_id?: number; roster_member_id?: number; token_type?: string }) =>
  apiClient.post<any>(`/api/tms/tournaments/${tourneyId}/checkin/qr-token`, null, { params }).then((r) => r.data);

export const scanCheckinToken = (data: { token: string; scanner_notes?: string }) =>
  apiClient.post<any>('/api/tms/checkin/scan', data).then((r) => r.data);

export const overrideCheckin = (tourneyId: number, data: { registration_id: number; roster_member_id?: number; new_status: string; exception_type: string; reason: string }) =>
  apiClient.post<any>(`/api/tms/tournaments/${tourneyId}/checkin/override`, data).then((r) => r.data);

export const getTournamentAttendance = (tourneyId: number) =>
  apiClient.get<any>(`/api/tms/tournaments/${tourneyId}/attendance`).then((r) => r.data);

export const exportAttendanceCsv = (tourneyId: number) =>
  apiClient.get<Blob>(`/api/tms/tournaments/${tourneyId}/attendance/export`, { responseType: 'blob' as any }).then((r) => r.data);

export const checkTeamEligibility = (tourneyId: number, teamId: number) =>
  apiClient.get<any>(`/api/tms/tournaments/${tourneyId}/teams/${teamId}/eligibility`).then((r) => r.data);

export const listTournamentMatchRooms = (tourneyId: number) =>
  apiClient.get<any>(`/api/tms/tournaments/${tourneyId}/match-rooms`).then((r) => r.data);

export const getMatchRoom = (matchId: number) =>
  apiClient.get<any>(`/api/tms/matches/${matchId}/room`).then((r) => r.data);

export const createOrUpdateMatchRoom = (matchId: number, data: any) =>
  apiClient.post<any>(`/api/tms/matches/${matchId}/room`, data).then((r) => r.data);

export const publishMatchRoom = (matchId: number) =>
  apiClient.post<any>(`/api/tms/matches/${matchId}/room/publish`).then((r) => r.data);

export const submitDispute = (tourneyId: number, data: any) =>
  apiClient.post<any>(`/api/tms/tournaments/${tourneyId}/disputes`, data).then((r) => r.data);

export const listTournamentDisputes = (tourneyId: number, params?: { status?: string; category?: string }) =>
  apiClient.get<any>(`/api/tms/tournaments/${tourneyId}/disputes`, { params }).then((r) => r.data);

export const getDisputeDetails = (disputeId: number) =>
  apiClient.get<any>(`/api/tms/disputes/${disputeId}`).then((r) => r.data);

export const addDisputeEvidence = (disputeId: number, data: any) =>
  apiClient.post<any>(`/api/tms/disputes/${disputeId}/evidence`, data).then((r) => r.data);

export const addDisputeMessage = (disputeId: number, data: any) =>
  apiClient.post<any>(`/api/tms/disputes/${disputeId}/messages`, data).then((r) => r.data);

export const updateDisputeStatus = (disputeId: number, data: any) =>
  apiClient.put<any>(`/api/tms/disputes/${disputeId}/status`, data).then((r) => r.data);

export const recordDisputeDecision = (disputeId: number, data: any) =>
  apiClient.post<any>(`/api/tms/disputes/${disputeId}/decision`, data).then((r) => r.data);

export const fileDisputeAppeal = (disputeId: number, data: any) =>
  apiClient.post<any>(`/api/tms/disputes/${disputeId}/appeal`, data).then((r) => r.data);

export const ruleOnAppeal = (disputeId: number, data: any) =>
  apiClient.post<any>(`/api/tms/disputes/${disputeId}/appeal/ruling`, data).then((r) => r.data);


// ─── Profile Completion ───────────────────────────────────────────────────

export const getProfileStatus = () =>
  apiClient.get<{
    complete: boolean;
    missing: string[];
    missing_labels: string[];
    completion_pct: number;
    phone_valid: boolean;
    phone_verified: boolean;
    fields: Record<string, boolean>;
  }>('/api/auth/me/profile-status').then((r) => r.data);


// ─── Team Logo Upload ─────────────────────────────────────────────────────

export const uploadSquadLogo = (teamId: number, file: File) => {
  const form = new FormData();
  form.append('file', file);
  return apiClient.post<{
    status: string;
    logo_url: string;
    filename: string;
    team_id: number;
    team_name: string;
  }>(`/api/tms/squads/${teamId}/logo`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then((r) => r.data);
};

export const deleteSquadLogo = (teamId: number) =>
  apiClient.delete<{ status: string; team_id: number; logo_url: null }>(`/api/tms/squads/${teamId}/logo`).then((r) => r.data);



