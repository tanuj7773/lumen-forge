"""
Tournament Management System (TMS), Multi-Role Access Control,
Lumen Notify Transactional Outbox, and Operational Sync Models.
"""
from datetime import datetime, timezone
from sqlalchemy import String, Integer, Text, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


# ============================================================================
# MULTI-ROLE & TENANT MODELS
# ============================================================================

class Organization(Base):
    __tablename__ = "organizations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    banner_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    primary_color: Mapped[str] = mapped_column(String(20), default="#7028E8", nullable=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    owner_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    memberships: Mapped[list["OrganizationMembership"]] = relationship(
        "OrganizationMembership", back_populates="organization", cascade="all, delete-orphan"
    )
    tournaments: Mapped[list["Tournament"]] = relationship(
        "Tournament", back_populates="organization", cascade="all, delete-orphan"
    )


class OrganizationMembership(Base):
    __tablename__ = "organization_memberships"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    organization_id: Mapped[int] = mapped_column(Integer, ForeignKey("organizations.id"), nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="member", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    organization: Mapped["Organization"] = relationship("Organization", back_populates="memberships")


class UserRole(Base):
    """
    Allows a user to hold multiple roles across scopes without altering
    the primary users.role backwards compatibility.
    """
    __tablename__ = "user_roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    role_name: Mapped[str] = mapped_column(String(50), nullable=False)
    scope_type: Mapped[str] = mapped_column(String(50), default="global", nullable=False)
    scope_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


# ============================================================================
# TOURNAMENT COMPETITIVE MODELS
# ============================================================================

class Tournament(Base):
    __tablename__ = "tournaments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    org_id: Mapped[int] = mapped_column(Integer, ForeignKey("organizations.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    game: Mapped[str] = mapped_column(String(50), default="bgmi", nullable=False)
    format: Mapped[str] = mapped_column(String(50), default="battle_royale", nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    banner_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    rules: Mapped[str | None] = mapped_column(Text, nullable=True)
    prize_pool: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    max_teams: Mapped[int] = mapped_column(Integer, default=32, nullable=False)
    min_players_per_team: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    max_players_per_team: Mapped[int] = mapped_column(Integer, default=6, nullable=False)
    registration_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    registration_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    start_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    end_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="draft", nullable=False)
    scoring_preset: Mapped[str] = mapped_column(String(50), default="standard_10pt", nullable=False)
    sheets_sync_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    sheets_spreadsheet_id: Mapped[str | None] = mapped_column(String(255), nullable=True)

    # Advanced configuration
    is_paid: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    entry_fee: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    region: Mapped[str] = mapped_column(String(50), default="South Asia", nullable=False)
    contact_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    discord_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    eligibility: Mapped[str | None] = mapped_column(Text, nullable=True)
    prize_distribution: Mapped[str | None] = mapped_column(Text, nullable=True)
    payment_instructions: Mapped[str | None] = mapped_column(Text, nullable=True)
    refund_policy: Mapped[str | None] = mapped_column(Text, nullable=True)
    sponsor_info: Mapped[str | None] = mapped_column(Text, nullable=True)
    min_teams: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    required_starters: Mapped[int] = mapped_column(Integer, default=4, nullable=False)
    max_substitutes: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    auto_approve: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    organization: Mapped["Organization"] = relationship("Organization", back_populates="tournaments")
    stages: Mapped[list["TournamentStage"]] = relationship(
        "TournamentStage", back_populates="tournament", cascade="all, delete-orphan"
    )
    registrations: Mapped[list["TournamentRegistration"]] = relationship(
        "TournamentRegistration", back_populates="tournament", cascade="all, delete-orphan"
    )
    matches: Mapped[list["Match"]] = relationship(
        "Match", back_populates="tournament", cascade="all, delete-orphan"
    )
    audit_logs: Mapped[list["TournamentAuditLog"]] = relationship(
        "TournamentAuditLog", back_populates="tournament", cascade="all, delete-orphan"
    )


class TournamentAuditLog(Base):
    __tablename__ = "tournament_audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tournament_id: Mapped[int] = mapped_column(Integer, ForeignKey("tournaments.id"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    user_email: Mapped[str] = mapped_column(String(255), nullable=False)
    action: Mapped[str] = mapped_column(String(100), default="update", nullable=False)
    field_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    old_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    new_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    tournament: Mapped["Tournament"] = relationship("Tournament", back_populates="audit_logs")


class TournamentStage(Base):
    __tablename__ = "tournament_stages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tournament_id: Mapped[int] = mapped_column(Integer, ForeignKey("tournaments.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    stage_type: Mapped[str] = mapped_column(String(50), default="groups", nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="upcoming", nullable=False)
    format: Mapped[str] = mapped_column(String(50), default="single_elimination", nullable=False)
    advancement_count: Mapped[int] = mapped_column(Integer, default=2, nullable=False)

    tournament: Mapped["Tournament"] = relationship("Tournament", back_populates="stages")
    groups: Mapped[list["TournamentGroup"]] = relationship(
        "TournamentGroup", back_populates="stage", cascade="all, delete-orphan"
    )


class TournamentGroup(Base):
    __tablename__ = "tournament_groups"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    stage_id: Mapped[int] = mapped_column(Integer, ForeignKey("tournament_stages.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)

    stage: Mapped["TournamentStage"] = relationship("TournamentStage", back_populates="groups")


# ============================================================================
# TEAMS, ROSTERS & REGISTRATIONS
# ============================================================================

class Team(Base):
    __tablename__ = "teams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    tag: Mapped[str | None] = mapped_column(String(20), nullable=True)
    logo_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    captain_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    # Squad system extensions
    invite_code: Mapped[str | None] = mapped_column(String(32), unique=True, nullable=True, index=True)
    squad_code: Mapped[str | None] = mapped_column(String(32), unique=True, nullable=True, index=True)
    game: Mapped[str] = mapped_column(String(50), default="bgmi", nullable=False)
    is_persistent: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    country: Mapped[str | None] = mapped_column(String(100), default="India", nullable=True)
    preferred_language: Mapped[str | None] = mapped_column(String(50), default="English", nullable=True)
    contact_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    discord_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    roster: Mapped[list["TeamRoster"]] = relationship(
        "TeamRoster", back_populates="team", cascade="all, delete-orphan"
    )
    registrations: Mapped[list["TournamentRegistration"]] = relationship(
        "TournamentRegistration", back_populates="team", cascade="all, delete-orphan"
    )
    invitations: Mapped[list["SquadInvitation"]] = relationship(
        "SquadInvitation", back_populates="team", cascade="all, delete-orphan"
    )
    join_requests: Mapped[list["SquadJoinRequest"]] = relationship(
        "SquadJoinRequest", back_populates="team", cascade="all, delete-orphan"
    )
    activity_logs: Mapped[list["SquadActivityLog"]] = relationship(
        "SquadActivityLog", back_populates="team", cascade="all, delete-orphan"
    )


class TeamRoster(Base):
    __tablename__ = "team_rosters"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    team_id: Mapped[int] = mapped_column(Integer, ForeignKey("teams.id"), nullable=False)
    user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    player_name: Mapped[str] = mapped_column(String(255), nullable=False)
    in_game_id: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    discord_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    is_captain: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="starter", nullable=False)
    tactical_role: Mapped[str | None] = mapped_column(String(50), default="Assaulter", nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="active", nullable=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    team: Mapped["Team"] = relationship("Team", back_populates="roster")


class SquadInvitation(Base):
    __tablename__ = "squad_invitations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    team_id: Mapped[int] = mapped_column(Integer, ForeignKey("teams.id"), nullable=False, index=True)
    created_by_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    invite_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)  # pending, accepted, declined, revoked, expired
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    max_uses: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    times_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    team: Mapped["Team"] = relationship("Team", back_populates="invitations")


class SquadJoinRequest(Base):
    __tablename__ = "squad_join_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    team_id: Mapped[int] = mapped_column(Integer, ForeignKey("teams.id"), nullable=False, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)  # pending, approved, rejected, cancelled
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reviewed_by: Mapped[int | None] = mapped_column(Integer, nullable=True)

    team: Mapped["Team"] = relationship("Team", back_populates="join_requests")


class SquadActivityLog(Base):
    __tablename__ = "squad_activity_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    team_id: Mapped[int] = mapped_column(Integer, ForeignKey("teams.id"), nullable=False, index=True)
    user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    details: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    team: Mapped["Team"] = relationship("Team", back_populates="activity_logs")


class TournamentRegistration(Base):
    __tablename__ = "tournament_registrations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tournament_id: Mapped[int] = mapped_column(Integer, ForeignKey("tournaments.id"), nullable=False)
    team_id: Mapped[int] = mapped_column(Integer, ForeignKey("teams.id"), nullable=False)
    group_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("tournament_groups.id"), nullable=True)
    slot_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)
    payment_status: Mapped[str] = mapped_column(String(50), default="free", nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now, onupdate=_utc_now)

    tournament: Mapped["Tournament"] = relationship("Tournament", back_populates="registrations")
    team: Mapped["Team"] = relationship("Team", back_populates="registrations")
    roster_members: Mapped[list["TournamentRosterMember"]] = relationship(
        "TournamentRosterMember", back_populates="registration", cascade="all, delete-orphan"
    )


class TournamentRosterMember(Base):
    __tablename__ = "tournament_roster_members"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    registration_id: Mapped[int] = mapped_column(Integer, ForeignKey("tournament_registrations.id"), nullable=False, index=True)
    team_id: Mapped[int] = mapped_column(Integer, ForeignKey("teams.id"), nullable=False)
    user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    player_name: Mapped[str] = mapped_column(String(255), nullable=False)
    in_game_id: Mapped[str] = mapped_column(String(100), nullable=False)
    role_in_tournament: Mapped[str] = mapped_column(String(50), default="starter", nullable=False)  # starter | substitute
    tactical_role: Mapped[str | None] = mapped_column(String(50), default="Assaulter", nullable=True)
    is_captain: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    confirmation_status: Mapped[str] = mapped_column(String(50), default="confirmed", nullable=False)  # pending_confirmation, confirmed, declined
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    registration: Mapped["TournamentRegistration"] = relationship("TournamentRegistration", back_populates="roster_members")


# ============================================================================
# MATCHES & SCORING
# ============================================================================

class Match(Base):
    __tablename__ = "matches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    tournament_id: Mapped[int] = mapped_column(Integer, ForeignKey("tournaments.id"), nullable=False)
    stage_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("tournament_stages.id"), nullable=True)
    group_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("tournament_groups.id"), nullable=True)
    match_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    map_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="scheduled", nullable=False)
    custom_room_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    custom_room_password: Mapped[str | None] = mapped_column(String(100), nullable=True)
    start_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    round_number: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    round_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    team_a_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("teams.id"), nullable=True)
    team_b_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("teams.id"), nullable=True)
    winner_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("teams.id"), nullable=True)
    next_match_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("matches.id"), nullable=True)
    result_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    verified_by_user_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)

    tournament: Mapped["Tournament"] = relationship("Tournament", back_populates="matches")
    scores: Mapped[list["MatchScore"]] = relationship(
        "MatchScore", back_populates="match", cascade="all, delete-orphan"
    )


class MatchScore(Base):
    __tablename__ = "match_scores"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    match_id: Mapped[int] = mapped_column(Integer, ForeignKey("matches.id"), nullable=False)
    team_id: Mapped[int] = mapped_column(Integer, ForeignKey("teams.id"), nullable=False)
    placement: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    kill_points: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    placement_points: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_points: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    wwcd: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    penalties: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    match: Mapped["Match"] = relationship("Match", back_populates="scores")
    team: Mapped["Team"] = relationship("Team")


# ============================================================================
# LUMEN NOTIFY OUTBOX ENGINE
# ============================================================================

class NotificationJob(Base):
    __tablename__ = "notification_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    channel: Mapped[str] = mapped_column(String(50), default="in_app", nullable=False)
    event_type: Mapped[str] = mapped_column(String(100), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)
    retry_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


class NotificationRecipient(Base):
    __tablename__ = "notification_recipients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    job_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("notification_jobs.id"), nullable=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    channel: Mapped[str] = mapped_column(String(50), default="in_app", nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    link: Mapped[str | None] = mapped_column(String(512), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)


# ============================================================================
# OPERATIONAL SYNC (GOOGLE SHEETS)
# ============================================================================

class SyncJob(Base):
    __tablename__ = "sync_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    target: Mapped[str] = mapped_column(String(50), default="google_sheets", nullable=False)
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)
    entity_id: Mapped[int] = mapped_column(Integer, nullable=False)
    action: Mapped[str] = mapped_column(String(50), default="sync", nullable=False)
    status: Mapped[str] = mapped_column(String(50), default="pending", nullable=False)
    payload: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
