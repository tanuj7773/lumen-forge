"""
Chunk 9: Event-Day Operations, QR Check-In, Match Room Management & Dispute Resolution Models
"""
import uuid
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import (
    String,
    Integer,
    Boolean,
    DateTime,
    Text,
    Float,
    ForeignKey,
    Index,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base


# ============================================================================
# TASK 1: CHECK-IN & ATTENDANCE MANAGEMENT MODELS
# ============================================================================

class TournamentCheckinConfig(Base):
    """
    Tournament-specific check-in configuration.
    Derives rules from roster settings without hardcoding universal player counts.
    """
    __tablename__ = "tournament_checkin_configs"

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id", ondelete="CASCADE"), unique=True, index=True)
    
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    checkin_type: Mapped[str] = mapped_column(String(50), default="team")  # "team", "player", "both"
    allow_captain_only: Mapped[bool] = mapped_column(Boolean, default=True)
    
    # Attendance thresholds (0 = derive automatically from tournament roster config)
    min_players_required: Mapped[int] = mapped_column(Integer, default=0)
    min_starters_required: Mapped[int] = mapped_column(Integer, default=0)
    require_substitutes_checkin: Mapped[bool] = mapped_column(Boolean, default=False)
    
    # Timing
    window_start: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    window_end: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    grace_period_minutes: Mapped[int] = mapped_column(Integer, default=15)
    late_policy: Mapped[str] = mapped_column(String(50), default="allow_with_flag")  # "allow_with_flag", "reject", "manual_approval"
    
    # Verification & Venue
    require_manual_verification: Mapped[bool] = mapped_column(Boolean, default=False)
    enable_qr_verification: Mapped[bool] = mapped_column(Boolean, default=True)
    venue_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    online_instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class TeamCheckin(Base):
    """
    Team-level check-in attendance record.
    Tracks team status, presence percentage, and verification details.
    """
    __tablename__ = "team_checkins"

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id", ondelete="CASCADE"), index=True)
    registration_id: Mapped[int] = mapped_column(ForeignKey("tournament_registrations.id", ondelete="CASCADE"), unique=True, index=True)
    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), index=True)
    
    status: Mapped[str] = mapped_column(String(50), default="pending")  # pending, checked_in, partially_checked_in, late, rejected, excused, withdrawn
    checkin_method: Mapped[str] = mapped_column(String(50), default="online")  # online, qr_scan, manual_staff
    
    checked_in_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    verified_by_staff_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    
    players_present_count: Mapped[int] = mapped_column(Integer, default=0)
    starters_present_count: Mapped[int] = mapped_column(Integer, default=0)
    subs_present_count: Mapped[int] = mapped_column(Integer, default=0)
    
    is_late: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    checked_in_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class PlayerCheckin(Base):
    """
    Individual player attendance check-in record.
    """
    __tablename__ = "player_checkins"

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id", ondelete="CASCADE"), index=True)
    registration_id: Mapped[int] = mapped_column(ForeignKey("tournament_registrations.id", ondelete="CASCADE"), index=True)
    roster_member_id: Mapped[int] = mapped_column(ForeignKey("tournament_roster_members.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    
    player_name: Mapped[str] = mapped_column(String(100))
    in_game_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    role_in_tournament: Mapped[str] = mapped_column(String(50), default="starter")  # starter, substitute
    
    status: Mapped[str] = mapped_column(String(50), default="pending")  # pending, checked_in, late, absent, excused
    checkin_method: Mapped[str] = mapped_column(String(50), default="online")  # online, qr_scan, manual_staff
    verified_by_staff_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    
    checked_in_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        UniqueConstraint("tournament_id", "roster_member_id", name="uq_tourney_roster_checkin"),
    )


class CheckinToken(Base):
    """
    Secure, unpredictable, short-lived QR check-in token.
    Prevents QR replay, cross-tournament reuse, and unauthorized token access.
    """
    __tablename__ = "checkin_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    token: Mapped[str] = mapped_column(String(128), unique=True, index=True, default=lambda: uuid.uuid4().hex)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id", ondelete="CASCADE"), index=True)
    registration_id: Mapped[int] = mapped_column(ForeignKey("tournament_registrations.id", ondelete="CASCADE"), index=True)
    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), index=True)
    
    token_type: Mapped[str] = mapped_column(String(50), default="team")  # team, player
    roster_member_id: Mapped[Optional[int]] = mapped_column(ForeignKey("tournament_roster_members.id", ondelete="CASCADE"), nullable=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    
    is_revoked: Mapped[bool] = mapped_column(Boolean, default=False)
    is_used: Mapped[bool] = mapped_column(Boolean, default=False)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    used_by_staff_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class CheckinException(Base):
    """
    Audit log of staff exceptions, overrides, and late attendance approvals.
    """
    __tablename__ = "checkin_exceptions"

    id: Mapped[int] = mapped_column(primary_key=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id", ondelete="CASCADE"), index=True)
    registration_id: Mapped[int] = mapped_column(ForeignKey("tournament_registrations.id", ondelete="CASCADE"), index=True)
    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), index=True)
    roster_member_id: Mapped[Optional[int]] = mapped_column(ForeignKey("tournament_roster_members.id", ondelete="SET NULL"), nullable=True)
    
    exception_type: Mapped[str] = mapped_column(String(50))  # late_override, manual_verification, emergency_roster, physical_presence
    previous_status: Mapped[str] = mapped_column(String(50))
    new_status: Mapped[str] = mapped_column(String(50))
    reason: Mapped[str] = mapped_column(Text)
    
    approved_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


# ============================================================================
# TASK 2: MATCH ROOM & LOBBY MANAGEMENT MODELS
# ============================================================================

class MatchRoom(Base):
    """
    Centralized match room & lobby management.
    Handles lifecycle, game-specific credentials (BGMI, Free Fire, Valorant),
    and publication permissions.
    """
    __tablename__ = "match_rooms"

    id: Mapped[int] = mapped_column(primary_key=True)
    match_id: Mapped[int] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"), unique=True, index=True)
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id", ondelete="CASCADE"), index=True)
    
    game: Mapped[str] = mapped_column(String(50))  # bgmi, free_fire, valorant, general
    room_number: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    room_password: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    status: Mapped[str] = mapped_column(String(50), default="not_prepared")  # not_prepared, draft, ready, published, open, live, completed, closed, cancelled
    
    # Timing & Coordination
    room_opening_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    join_deadline: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    actual_start_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    
    # Game-specific settings
    map_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    game_mode: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    server_region: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    series_format: Mapped[Optional[str]] = mapped_column(String(50), default="BO1")  # BO1, BO3, BO5
    spectator_slots: Mapped[Optional[int]] = mapped_column(Integer, default=2)
    
    instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    host_contact: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    
    created_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    published_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    published_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class RoomAccessLog(Base):
    """
    Audit log of participant and staff access to match room credentials.
    """
    __tablename__ = "room_access_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    match_room_id: Mapped[int] = mapped_column(ForeignKey("match_rooms.id", ondelete="CASCADE"), index=True)
    match_id: Mapped[int] = mapped_column(ForeignKey("matches.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    team_id: Mapped[Optional[int]] = mapped_column(ForeignKey("teams.id"), nullable=True)
    
    ip_address: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    user_agent: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    accessed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


# ============================================================================
# TASK 2: DISPUTE & APPEAL MANAGEMENT CENTRE MODELS
# ============================================================================

class Dispute(Base):
    """
    Official tournament competitive dispute ticket.
    Structured lifecycle from participant filing to investigation, evidence, and ruling.
    """
    __tablename__ = "disputes"

    id: Mapped[int] = mapped_column(primary_key=True)
    dispute_ref: Mapped[str] = mapped_column(String(50), unique=True, index=True)  # LF-DSP-YYYY-XXXX
    
    tournament_id: Mapped[int] = mapped_column(ForeignKey("tournaments.id", ondelete="CASCADE"), index=True)
    match_id: Mapped[Optional[int]] = mapped_column(ForeignKey("matches.id", ondelete="SET NULL"), nullable=True, index=True)
    team_id: Mapped[int] = mapped_column(ForeignKey("teams.id", ondelete="CASCADE"), index=True)
    reporter_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    
    category: Mapped[str] = mapped_column(String(100))  # result_disagreement, incorrect_score, player_eligibility, cheating_allegation, rule_violation, tech_issue, other
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)
    
    involved_team_id: Mapped[Optional[int]] = mapped_column(ForeignKey("teams.id"), nullable=True)
    involved_player_name: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    
    incident_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="submitted")  # submitted, under_review, evidence_requested, awaiting_response, escalated, decision_pending, resolved, rejected, withdrawn, closed
    priority: Mapped[str] = mapped_column(String(20), default="medium")  # low, medium, high, urgent
    
    assigned_reviewer_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    assigned_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    
    response_deadline: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    resolution_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
    closed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class DisputeEvidence(Base):
    """
    Evidence file or screenshot uploaded for a competitive dispute.
    Uses centralized media storage reference.
    """
    __tablename__ = "dispute_evidence"

    id: Mapped[int] = mapped_column(primary_key=True)
    dispute_id: Mapped[int] = mapped_column(ForeignKey("disputes.id", ondelete="CASCADE"), index=True)
    uploaded_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    
    file_url: Mapped[str] = mapped_column(String(1024))
    file_name: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    mime_type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    file_size_bytes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    
    evidence_type: Mapped[str] = mapped_column(String(50), default="screenshot")  # screenshot, score_proof, video_link, document
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class DisputeMessage(Base):
    """
    Threaded communication in a dispute case.
    Strictly distinguishes between participant-visible updates and internal staff notes.
    """
    __tablename__ = "dispute_messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    dispute_id: Mapped[int] = mapped_column(ForeignKey("disputes.id", ondelete="CASCADE"), index=True)
    sender_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    
    message: Mapped[str] = mapped_column(Text)
    is_internal: Mapped[bool] = mapped_column(Boolean, default=False)  # True = private to staff/officials only
    message_type: Mapped[str] = mapped_column(String(50), default="message")  # message, evidence_request, status_change, escalation
    
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class DisputeDecision(Base):
    """
    Official ruling issued by tournament officials.
    Records ruling type, cited rule, reasoning, and optional score correction.
    """
    __tablename__ = "dispute_decisions"

    id: Mapped[int] = mapped_column(primary_key=True)
    dispute_id: Mapped[int] = mapped_column(ForeignKey("disputes.id", ondelete="CASCADE"), unique=True, index=True)
    decided_by_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    
    decision_type: Mapped[str] = mapped_column(String(50))  # no_violation, result_correction, match_replay, warning, penalty, disqualification, rejected
    applicable_rule: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    reasoning: Mapped[str] = mapped_column(Text)
    
    # Corrections
    score_correction_applied: Mapped[bool] = mapped_column(Boolean, default=False)
    correction_details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    penalty_details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    is_appealable: Mapped[bool] = mapped_column(Boolean, default=True)
    appeal_deadline: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class DisputeAppeal(Base):
    """
    Appeal filed against an official dispute ruling.
    Must be reviewed by an independent official or Owner.
    """
    __tablename__ = "dispute_appeals"

    id: Mapped[int] = mapped_column(primary_key=True)
    dispute_id: Mapped[int] = mapped_column(ForeignKey("disputes.id", ondelete="CASCADE"), unique=True, index=True)
    decision_id: Mapped[int] = mapped_column(ForeignKey("dispute_decisions.id", ondelete="CASCADE"), index=True)
    appellant_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    
    appeal_reason: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(50), default="submitted")  # submitted, under_review, upheld, overturned, modified
    
    reviewed_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    appeal_ruling: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
