// ─── All TypeScript interfaces matching backend schemas ──────────────────────

export interface User {
  id: number;
  email: string;
  name: string;
  phone?: string;
  role: 'super_admin' | 'admin' | 'editor' | 'client' | string;
  roles?: string[];
  avatar_url?: string;
  status: 'active' | 'inactive' | string;
  is_guest?: boolean;
  auth_provider?: string;
  email_verified?: boolean;
  phone_verified?: boolean;
  first_name?: string;
  last_name?: string;
  display_name?: string;
  country?: string;
  state?: string;
  city?: string;
  discord_id?: string;
  preferred_language?: string;
  in_game_name?: string;
  game_uid?: string;
  primary_game?: string;
  preferred_role?: string;
  gaming_profile_links?: string;
  notification_preferences?: string;
  account_deletion_requested?: boolean;
  account_deletion_requested_at?: string;
  last_login_at?: string;
  last_login_ip?: string;
  google_id?: string;
  created_at: string;
  updated_at: string;
}

export interface UserSessionItem {
  id: number;
  device_info: string;
  ip_address: string;
  last_active: string;
  created_at: string;
}

export interface PlayerTournamentRecord {
  registration_id: number;
  tournament_id: number;
  tournament_title: string;
  tournament_slug: string;
  game: string;
  format: string;
  prize_pool: number;
  status: string;
  team_name: string;
  team_tag?: string;
  slot_number?: number;
  registration_status: string;
  registered_at: string;
}

export interface PlayerHistoryResponse {
  tournaments: PlayerTournamentRecord[];
  stats: {
    total_tournaments: number;
    registered_teams: number;
    confirmed_slots: number;
  };
  primary_squad?: {
    id: number;
    name: string;
    tag?: string;
    game?: string;
    logo_url?: string;
    is_captain: boolean;
  } | null;
}

export interface WorkspaceItem {
  id: string;
  name: string;
  role: string;
  type: 'platform_admin' | 'organization' | 'client' | 'player' | string;
  org_id?: number;
  org_slug?: string;
}

export interface UserRoleProfile {
  user_id: number;
  name: string;
  email: string;
  avatar_url?: string;
  primary_role: string;
  all_roles: string[];
  workspaces: WorkspaceItem[];
}

export interface Organization {
  id: number;
  name: string;
  slug: string;
  description?: string;
  logo_url?: string;
  banner_url?: string;
  primary_color?: string;
  verified: boolean;
  owner_id: number;
  created_at?: string;
  updated_at?: string;
}

export interface OrganizationMember {
  id: number;
  user_id: number;
  name: string;
  email: string;
  avatar_url?: string;
  role: string;
  created_at?: string;
}

export interface NotificationRecipient {
  id: number;
  title: string;
  body: string;
  channel: string;
  is_read: boolean;
  link?: string;
  created_at: string;
}

export interface Tournament {
  id: number;
  org_id: number;
  title: string;
  slug: string;
  game: string;
  format: string;
  description?: string;
  banner_url?: string;
  logo_url?: string;
  rules?: string;
  prize_pool: number;
  currency: string;
  max_teams: number;
  registered_teams_count?: number;
  min_players_per_team: number;
  max_players_per_team: number;
  registration_start?: string;
  registration_end?: string;
  start_date?: string;
  end_date?: string;
  status: 'draft' | 'registration_open' | 'registration_closed' | 'live' | 'completed' | string;
  scoring_preset: string;
  is_paid?: boolean;
  entry_fee?: number;
  region?: string;
  contact_email?: string;
  discord_url?: string;
  eligibility?: string;
  prize_distribution?: string;
  payment_instructions?: string;
  refund_policy?: string;
  sponsor_info?: string;
  min_teams?: number;
  required_starters?: number;
  max_substitutes?: number;
  auto_approve?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TournamentListItem extends Tournament {
  org_name: string;
  org_slug?: string;
  org_logo?: string;
}

export interface TournamentStage {
  id: number;
  name: string;
  order_index: number;
  stage_type: string;
  status: string;
  groups: { id: number; name: string }[];
}

export interface TournamentTeamEntry {
  registration_id: number;
  team_id: number;
  team_name: string;
  tag?: string;
  logo_url?: string;
  slot_number?: number;
  status: string;
  created_at?: string;
}

export interface TournamentDetail extends TournamentListItem {
  stages: TournamentStage[];
  teams: TournamentTeamEntry[];
  user_registration?: {
    registration_id: number;
    team_id: number;
    team_name: string;
    slot_number?: number;
    status: string;
  } | null;
}

export interface SocialLinks {
  twitter?: string;
  instagram?: string;
  linkedin?: string;
  youtube?: string;
  [key: string]: string | undefined;
}

export interface SiteSettings {
  id: number;
  site_name: string;
  tagline?: string;
  hero_headline?: string;
  hero_subheadline?: string;
  hero_image_url?: string;
  hero_video_url?: string;
  showreel_url?: string;
  showreel_type?: 'youtube' | 'upload' | string;
  contact_email?: string;
  contact_phone?: string;
  address?: string;
  social_links?: SocialLinks;
  meta_title?: string;
  meta_description?: string;
  footer_text?: string;
  maintenance_mode?: boolean;
}

export interface Service {
  id: number;
  title: string;
  slug: string;
  icon_name?: string;
  short_description?: string;
  detailed_description?: string;
  deliverables?: string[];
  image_url?: string;
  display_order: number;
  is_published: boolean;
  created_at?: string;
}

export type TemplateGame = 'BGMI' | 'Free Fire' | 'FreeFire' | 'Valorant' | 'Other' | string;
export type TemplateStatus = 'draft' | 'published' | 'archived' | string;

export interface Template {
  id: number;
  name: string;
  slug: string;
  game: string;
  short_desc?: string;
  full_desc?: string;
  thumbnail_url?: string;
  gallery_urls?: string[];
  video_url?: string;
  features?: string[];
  starting_price?: number;
  is_featured: boolean;
  status: string;
  display_order: number;
  view_count: number;
  created_at?: string;
  updated_at?: string;
}

export interface PortfolioProject {
  id: number;
  title: string;
  slug: string;
  client_name?: string;
  category: string;
  year?: number;
  cover_image_url?: string;
  gallery_urls?: string[];
  video_url?: string;
  summary?: string;
  case_study_body?: string;
  is_featured: boolean;
  display_order: number;
  is_published: boolean;
  created_at?: string;
}

export interface PricingPackage {
  id: number;
  name: string;
  tier_slug: string;
  price_inr?: number | null;
  billing_note?: string;
  short_desc?: string;
  features?: string[];
  is_recommended: boolean;
  display_order: number;
  is_published: boolean;
  created_at?: string;
}

export interface ClientLogo {
  id: number;
  name: string;
  logo_url?: string;
  website_url?: string;
  display_order: number;
  is_active: boolean;
  created_at?: string;
}

export type EnquiryStatus = 'new' | 'contacted' | 'in_progress' | 'completed' | 'archived' | string;

export interface Enquiry {
  id: number;
  name: string;
  email: string;
  organization?: string;
  service_required?: string;
  project_type?: string;
  estimated_budget?: string;
  message?: string;
  preferred_contact?: string;
  status: EnquiryStatus;
  internal_notes?: string;
  created_at: string;
  updated_at?: string;
}

export interface MediaItem {
  id: number;
  filename: string;
  original_filename: string;
  file_url: string;
  mime_type: string;
  file_size_bytes: number;
  alt_text?: string;
  created_at: string;
}

export interface BroadcastSession {
  id: string;
  user_id?: number;
  template_id: number;
  session_name: string;
  team_data?: any;
  tier: string;
  status: string;
  expires_at?: string;
  overlay_token: string;
  created_at: string;
}

export interface AdminStats {
  enquiries: {
    new: number;
    contacted: number;
    in_progress: number;
    completed: number;
    archived: number;
    total: number;
  };
  templates_published: number;
  portfolio_published: number;
  active_packages: number;
  client_logos_count: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface GmailStatus {
  is_connected: boolean;
  studio_email: string | null;
  last_sent_at: string | null;
  last_error: string | null;
  google_client_configured: boolean;
}

export interface EmailLog {
  id: number;
  recipient_email: string;
  subject: string;
  email_type: string;
  status: 'sent' | 'failed' | 'pending' | string;
  enquiry_id: number | null;
  error_message: string | null;
  sent_at: string;
}

export interface KnowledgeDocument {
  id: number;
  filename: string;
  original_filename: string;
  file_size_bytes: number;
  file_hash?: string;
  status: 'Uploaded' | 'Processing' | 'Indexed' | 'Failed' | string;
  error_message?: string;
  chunk_count: number;
  extracted_preview?: string;
  created_at?: string;
  updated_at?: string;
}

export interface KnowledgeItem {
  id: number;
  category: string;
  title: string;
  content: string;
  summary?: string;
  tags?: string;
  section_heading?: string;
  document_id?: number;
  status: 'published' | 'draft' | 'archived' | string;
  is_verified: boolean;
  source_doc_name?: string;
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface LumenAiChatMessage {
  id?: number;
  sender: 'user' | 'assistant' | 'system';
  text: string;
  created_at?: string;
  sources?: Array<{ id: number; title: string; category: string }>;
}

export interface LumenAiConfig {
  model_name: string;
  temperature: number;
  max_output_tokens: number;
  system_prompt?: string;
  is_active: boolean;
  has_api_key: boolean;
  updated_at?: string;
}

// ─── Phase 4 & 5 — Registration, Scoring, Standings ─────────────────────────

export interface PlayerEntry {
  player_name: string;
  in_game_id: string;
  email?: string;
  phone?: string;
  discord_id?: string;
  is_captain: boolean;
  role: 'starter' | 'substitute';
}

export interface TeamRosterEntry {
  id: number;
  player_name: string;
  in_game_id: string;
  email?: string;
  phone?: string;
  discord_id?: string;
  is_captain: boolean;
  role: string;
  verified: boolean;
}

export interface RegistrationDetail {
  registration_id: number;
  slot_number?: number;
  status: 'pending' | 'approved' | 'rejected' | 'checked_in' | 'waitlisted' | string;
  payment_status: string;
  notes?: string;
  group_id?: number;
  created_at?: string;
  updated_at?: string;
  team: {
    id: number;
    name: string;
    tag?: string;
    logo_url?: string;
    captain_id: number;
  };
  roster: TeamRosterEntry[];
}

export interface MyRegistration {
  registration_id: number;
  slot_number?: number;
  status: string;
  created_at?: string;
  is_captain: boolean;
  team: {
    id: number;
    name: string;
    tag?: string;
    logo_url?: string;
  };
  tournament: {
    id: number;
    title: string;
    slug: string;
    game: string;
    status: string;
    start_date?: string;
    banner_url?: string;
  };
  roster_count: number;
}

export interface MatchScoreEntry {
  id: number;
  team_id: number;
  team_name: string;
  team_tag?: string;
  team_logo?: string;
  placement: number;
  kill_points: number;
  placement_points: number;
  total_points: number;
  wwcd: boolean;
  penalties: number;
  verified: boolean;
}

export interface Match {
  id: number;
  tournament_id: number;
  stage_id?: number;
  group_id?: number;
  match_number: number;
  map_name?: string;
  status: 'scheduled' | 'live' | 'completed' | string;
  custom_room_id?: string;
  start_time?: string;
  created_at?: string;
  scores: MatchScoreEntry[];
}

export interface StandingsEntry {
  rank: number;
  team_id: number;
  team_name: string;
  team_tag?: string;
  team_logo?: string;
  matches_played: number;
  total_points: number;
  placement_points: number;
  kill_points: number;
  wwcd: number;
  best_placement: number;
}

export interface TournamentStandings {
  tournament_id: number;
  tournament_title: string;
  scoring_preset: string;
  stage_id?: number;
  matches_played: number;
  standings: StandingsEntry[];
}

// ─── Chunk 3 — Squad Management & Tournament Roster System ───────────────────

export interface SquadRosterMember {
  id: number;
  user_id: number | null;
  player_name: string;
  in_game_id: string;
  email: string | null;
  phone?: string | null;
  discord_id: string | null;
  is_captain: boolean;
  role: 'starter' | 'substitute' | string;
  tactical_role?: 'IGL' | 'Assaulter' | 'Sniper' | 'Support' | 'Anchor' | string;
  status: 'active' | 'pending_invitation' | 'pending_approval' | 'rejected' | 'revoked' | 'left' | 'removed' | string;
  verified: boolean;
  joined_at?: string;
}

export interface SquadInvitation {
  id: number;
  invite_code: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked' | string;
  expires_at: string | null;
  max_uses: number;
  times_used: number;
  created_at: string;
}

export interface SquadJoinRequest {
  id: number;
  user_id: number;
  user_name: string;
  email: string;
  avatar_url?: string;
  in_game_name?: string;
  message?: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  created_at: string;
}

export interface SquadActivityLog {
  id: number;
  action: string;
  details?: string;
  created_at: string;
}

export interface SquadRegisteredTournament {
  registration_id: number;
  tournament_id: number;
  tournament_title: string;
  tournament_slug: string;
  game: string;
  status: string;
  slot_number?: number;
  registration_status: string;
  created_at: string;
}

export interface SquadDetail {
  id: number;
  name: string;
  tag: string | null;
  game: string;
  description: string | null;
  logo_url: string | null;
  country?: string;
  preferred_language?: string;
  contact_email?: string;
  discord_url?: string;
  captain_id: number;
  squad_code?: string;
  invite_code: string | null;
  is_captain: boolean;
  verified: boolean;
  created_at: string;
  members: SquadRosterMember[];
  invitations: SquadInvitation[];
  join_requests: SquadJoinRequest[];
  activity_logs: SquadActivityLog[];
  tournaments: SquadRegisteredTournament[];
}

export interface SquadListItem {
  id: number;
  name: string;
  tag: string | null;
  game: string;
  description: string | null;
  logo_url: string | null;
  country?: string;
  preferred_language?: string;
  contact_email?: string;
  discord_url?: string;
  captain_id: number;
  squad_code?: string;
  invite_code: string | null;
  is_captain: boolean;
  verified?: boolean;
  member_count: number;
  created_at: string;
  roster: SquadRosterMember[];
}

export interface SquadCreateInput {
  name: string;
  tag?: string;
  game?: string;
  description?: string;
  logo_url?: string;
  country?: string;
  preferred_language?: string;
  contact_email?: string;
  discord_url?: string;
}

export interface SquadInvitationInspection {
  squad_id: number;
  squad_name: string;
  squad_tag?: string;
  game: string;
  description?: string;
  logo_url?: string;
  country?: string;
  captain_name: string;
  members_count: number;
}

export interface TournamentRosterPlayerInput {
  user_id?: number | null;
  player_name: string;
  in_game_id: string;
  role_in_tournament: 'starter' | 'substitute';
  tactical_role?: string;
  is_captain: boolean;
}

export interface TournamentRosterMemberSnapshot {
  id: number;
  registration_id: number;
  team_id: number;
  user_id?: number | null;
  player_name: string;
  in_game_id: string;
  role_in_tournament: 'starter' | 'substitute';
  tactical_role: string;
  is_captain: boolean;
  confirmation_status: 'confirmed' | 'pending_confirmation' | 'declined';
  confirmed_at?: string;
  created_at: string;
}

export interface TournamentRosterSnapshotResponse {
  registration_id: number;
  team_id: number;
  team_name: string;
  tournament_title: string;
  status: string;
  required_starters: number;
  max_substitutes: number;
  roster: TournamentRosterMemberSnapshot[];
}

// ─── Chunk 4 — Lumen Intelligence & Analytics Types ─────────────────────────

export interface GrowthIndicator {
  current: number;
  previous: number | null;
  percentage: number | null;
  diff: number | null;
  direction: 'up' | 'down' | 'neutral';
  has_baseline: boolean;
  label: string;
}

export interface ExecutiveIntelligenceData {
  period: {
    preset: string;
    start: string | null;
    end: string;
    prev_start: string | null;
    prev_end: string | null;
  };
  overview: {
    total_accounts: number;
    new_accounts_in_period: number;
    active_users: number;
    verified_users: number;
    suspended_users: number;
    total_organizations: number;
    active_organizations: number;
    total_tournaments: number;
    upcoming_tournaments: number;
    live_tournaments: number;
    completed_tournaments: number;
    total_registrations: number;
    unique_participating_players: number;
  };
  growth: {
    accounts: GrowthIndicator;
    registrations: GrowthIndicator;
    tournaments: GrowthIndicator;
  };
  charts: {
    game_breakdown: { game: string; count: number }[];
    tournament_status_distribution: { status: string; count: number }[];
    top_organizations: {
      id: number;
      name: string;
      slug: string;
      tournaments_count: number;
      registrations_count: number;
    }[];
    user_role_distribution: { role: string; count: number }[];
  };
}

export interface UserAnalyticsData {
  period: {
    preset: string;
    start: string | null;
    end: string;
  };
  metrics: {
    total_unique_accounts: number;
    filtered_accounts: number;
    new_accounts_in_period: number;
    growth: GrowthIndicator;
    active_accounts: number;
    inactive_accounts: number;
    verified_accounts: number;
    unverified_accounts: number;
    suspended_accounts: number;
    returning_users: number;
    dau: number;
    wau: number;
    mau: number;
  };
  multi_role_breakdown: {
    rule: string;
    unique_users_by_role: { role: string; unique_users: number }[];
    total_role_assignments: { role: string; total_assignments: number }[];
  };
  geography: {
    top_countries: { country: string; count: number }[];
    top_states: { state: string; count: number }[];
    top_cities: { city: string; count: number }[];
  };
}

export interface PlayerAnalyticsData {
  metrics: {
    total_player_profiles: number;
    verified_players: number;
    active_players: number;
    total_match_score_records: number;
    total_recorded_eliminations: number;
  };
  breakdowns: {
    by_game: { game: string; player_count: number }[];
    by_country: { country: string; count: number }[];
    participation_frequency: { bracket: string; players: number }[];
  };
}

export interface OrganizationRankingItem {
  id: number;
  name: string;
  slug: string;
  verified: boolean;
  created_at: string | null;
  tournaments_count: number;
  registrations_count: number;
  members_count: number;
}

export interface OrganizationAnalyticsData {
  metrics: {
    total_organizations: number;
    verified_organizations: number;
    pending_organizations: number;
    active_organizations: number;
    organizations_with_tournaments: number;
    new_organizations_in_period: number;
    growth: GrowthIndicator;
  };
  ranking: OrganizationRankingItem[];
}

export interface TournamentAnalyticsData {
  overview: {
    total_tournaments: number;
    draft: number;
    published: number;
    registration_open: number;
    live: number;
    completed: number;
    cancelled: number;
    average_registrations_per_tournament: number;
  };
  registrations: {
    total: number;
    approved: number;
    checked_in: number;
    pending: number;
    rejected: number;
    withdrawn: number;
    waitlisted: number;
    registration_conversion_pct: number;
    check_in_pct: number;
  };
  operational: {
    total_matches: number;
    completed_matches: number;
    pending_matches: number;
  };
}

export interface FinancialIntelligenceData {
  period: {
    preset: string;
    start: string | null;
    end: string;
  };
  summary: {
    total_contract_value: number;
    confirmed_payments_received: number;
    registration_fee_collections: number;
    outstanding_amount: number;
    refunds_issued: number;
    service_revenue: number;
    project_revenue: number;
    platform_fees: number;
    expenses: number;
    net_revenue: number;
    growth: GrowthIndicator;
  };
  critical_accounting_separation: {
    tournament_prize_pools_committed: number;
    accounting_note: string;
    expenses_note: string;
  };
  recent_transactions: {
    id: number;
    order_id: string;
    amount_inr: number;
    status: string;
    created_at: string | null;
  }[];
}

export interface GeographicIntelligenceData {
  selected_filters: {
    country?: string | null;
    state?: string | null;
    game?: string | null;
  };
  countries: { country: string; users: number }[];
  states: { state: string; users: number }[];
  cities: { city: string; users: number }[];
  tournament_regions: { region: string; tournaments: number }[];
}

export interface GeographicPlayerRecord {
  id: number;
  name: string;
  email: string;
  in_game_name: string;
  game_uid: string;
  primary_game: string;
  country: string;
  state: string;
  city: string;
  status: string;
  team_name?: string | null;
  created_at: string | null;
}

export interface GeographicPlayersResponse {
  total: number;
  page: number;
  page_size: number;
  players: GeographicPlayerRecord[];
}

export interface GrowthEngagementData {
  period: { preset: string };
  metrics: {
    total_users: number;
    active_users_30d: number;
    user_retention_rate_pct: number;
    total_teams: number;
    repeat_competing_teams: number;
    team_retention_rate_pct: number;
  };
}


