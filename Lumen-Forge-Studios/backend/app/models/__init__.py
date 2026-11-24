"""
Model package initializer – re‑exports all ORM classes for convenient imports.
"""

from app.core.database import Base  # noqa: F401

# Core user and generic content models
from app.models.user import User  # noqa: F401
from app.models.gmail_config import GmailConfig  # noqa: F401
from app.models.email_log import EmailLog  # noqa: F401
from app.models.knowledge import (
    KnowledgeDocument,
    KnowledgeItem,
    LumenAiConversation,
    LumenAiMessage,
    LumenAiConfig,
)  # noqa: F401
from app.models.site_settings import SiteSettings  # noqa: F401
from app.models.service import Service  # noqa: F401
from app.models.template import Template, TemplateStatus  # noqa: F401
from app.models.portfolio import PortfolioProject  # noqa: F401
from app.models.pricing import PricingPackage  # noqa: F401
from app.models.client_logo import ClientLogo  # noqa: F401
from app.models.enquiry import Enquiry  # noqa: F401
from app.models.media import MediaItem, MediaAsset  # noqa: F401
from app.models.broadcast_session import (
    BroadcastSession,
    Session,
    Tier,
    TierSlug,
    Purchase,
    Preset,
    Ticket,
    SessionStatus,
    PurchaseStatus,
)  # noqa: F401

# Tournament Management System models and notification infrastructure
from app.models.tms import (
    Organization,
    OrganizationMembership,
    UserRole,
    Tournament,
    TournamentStage,
    TournamentGroup,
    Team,
    TeamRoster,
    TournamentRegistration,
    Match,
    MatchScore,
    NotificationJob,
    NotificationRecipient,
    SyncJob,
)  # noqa: F401

# New notification‑related support tables
from app.models.notification_models import (
    NotificationTemplate,
    NotificationPreference,
    NotificationDeliveryLog,
    NotificationProviderSetting,
)  # noqa: F401

# Chunk 7 — CRM, Commercial Operations & Financial Management models
from app.models.crm import (
    CrmClient,
    CrmClientContact,
    CrmLead,
    CrmQuotation,
    CrmQuotationItem,
    CrmProject,
    CrmProjectMilestone,
    FinInvoice,
    FinInvoiceItem,
    FinPayment,
    FinExpense,
    FinRefund,
    CrmActivityTimeline,
    FinAuditLog,
)  # noqa: F401

# Chunk 9 — Event-Day Operations, Check-In, Match Rooms & Dispute Resolution models
from app.models.event_day import (
    TournamentCheckinConfig,
    TeamCheckin,
    PlayerCheckin,
    CheckinToken,
    CheckinException,
    MatchRoom,
    RoomAccessLog,
    Dispute,
    DisputeEvidence,
    DisputeMessage,
    DisputeDecision,
    DisputeAppeal,
)  # noqa: F401

