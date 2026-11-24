"""
Chunk 6 migration — creates notification support tables if they don't exist.
Run with: python migrate_chunk6.py
"""
import os
import sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ".")

from app.core.database import engine
from app.models.notification_models import (
    NotificationTemplate,
    NotificationPreference,
    NotificationDeliveryLog,
    NotificationProviderSetting,
)
from sqlalchemy import inspect, text

inspector = inspect(engine)
existing = inspector.get_table_names()

tables_to_create = [
    NotificationTemplate,
    NotificationPreference,
    NotificationDeliveryLog,
    NotificationProviderSetting,
]

from app.core.database import Base

for model in tables_to_create:
    tname = model.__tablename__
    if tname not in existing:
        model.__table__.create(engine)
        print(f"  [+] Created table: {tname}")
    else:
        print(f"  [=] Already exists: {tname}")

# Seed default templates
from sqlalchemy.orm import Session
from app.models.notification_models import NotificationTemplate

DEFAULT_TEMPLATES = [
    # Account & Security
    {"channel":"in_app","name":"account_created","body":"Welcome to Lumen Forge Studios! Your account has been created."},
    {"channel":"in_app","name":"account_verified","body":"Your account has been verified. You can now access all features."},
    {"channel":"in_app","name":"security_event","body":"A security event was detected on your account. If this wasn't you, please contact support."},
    # Squad
    {"channel":"in_app","name":"squad_invitation","body":"You have been invited to join squad {{squad_name}}. Click to respond."},
    {"channel":"in_app","name":"invitation_accepted","body":"{{player_name}} has accepted your squad invitation for {{squad_name}}."},
    {"channel":"in_app","name":"invitation_declined","body":"{{player_name}} has declined your squad invitation for {{squad_name}}."},
    {"channel":"in_app","name":"join_request","body":"{{player_name}} has requested to join {{squad_name}}."},
    {"channel":"in_app","name":"member_approved","body":"Your request to join {{squad_name}} has been approved!"},
    {"channel":"in_app","name":"member_rejected","body":"Your request to join {{squad_name}} was not approved."},
    {"channel":"in_app","name":"member_removed","body":"You have been removed from squad {{squad_name}}."},
    {"channel":"in_app","name":"captaincy_transferred","body":"Captaincy of {{squad_name}} has been transferred to {{new_captain}}."},
    # Tournament Registration
    {"channel":"in_app","name":"registration_submitted","body":"Your registration for {{tournament}} has been submitted and is under review."},
    {"channel":"in_app","name":"registration_approved","body":"Your squad registration for {{tournament}} has been approved!"},
    {"channel":"in_app","name":"registration_rejected","body":"Your registration for {{tournament}} was rejected. Reason: {{reason}}"},
    {"channel":"in_app","name":"registration_waitlisted","body":"Your registration for {{tournament}} has been placed on the waitlist."},
    {"channel":"in_app","name":"registration_withdrawn","body":"Your registration for {{tournament}} has been withdrawn."},
    # Tournament Operations
    {"channel":"in_app","name":"tournament_published","body":"{{tournament}} is now open for registration!"},
    {"channel":"in_app","name":"checkin_opened","body":"Check-in is now open for {{tournament}}. Check in before {{deadline}}."},
    {"channel":"in_app","name":"schedule_published","body":"The schedule for {{tournament}} has been published. View your matches now."},
    {"channel":"in_app","name":"schedule_changed","body":"The schedule for {{tournament}} has been updated. Please check your match times."},
    {"channel":"in_app","name":"match_assigned","body":"You have been assigned a match in {{tournament}}. Match time: {{match_time}}."},
    {"channel":"in_app","name":"match_rescheduled","body":"Your match in {{tournament}} has been rescheduled to {{new_time}}."},
    {"channel":"in_app","name":"bracket_published","body":"The bracket for {{tournament}} has been published. View now."},
    {"channel":"in_app","name":"tournament_cancelled","body":"{{tournament}} has been cancelled. We apologize for the inconvenience."},
    {"channel":"in_app","name":"tournament_completed","body":"{{tournament}} has concluded. Final results are now available."},
    # Results
    {"channel":"in_app","name":"result_verified","body":"Match results for {{tournament}} have been officially verified."},
    {"channel":"in_app","name":"result_rejected","body":"Match results submission for {{tournament}} was rejected. Please resubmit."},
    {"channel":"in_app","name":"standings_published","body":"Final standings for {{tournament}} are now published."},
    # Email variants
    {"channel":"email","name":"account_created","subject":"Welcome to Lumen Forge Studios","body":"Hi {{name}},\n\nWelcome to Lumen Forge Studios! Your account has been successfully created.\n\nGet started: {{url}}\n\nLumen Forge Team"},
    {"channel":"email","name":"registration_approved","subject":"Registration Approved — {{tournament}}","body":"Hi {{captain}},\n\nGreat news! Your squad registration for {{tournament}} has been approved.\n\nView tournament details: {{url}}\n\nLumen Forge Team"},
    {"channel":"email","name":"registration_rejected","subject":"Registration Update — {{tournament}}","body":"Hi {{captain}},\n\nYour registration for {{tournament}} could not be approved at this time.\nReason: {{reason}}\n\nPlease contact the organizer for further information.\n\nLumen Forge Team"},
]

with Session(engine) as db:
    for t in DEFAULT_TEMPLATES:
        exists = db.query(NotificationTemplate).filter(
            NotificationTemplate.channel == t["channel"],
            NotificationTemplate.name == t["name"],
        ).first()
        if not exists:
            db.add(NotificationTemplate(**t))
    db.commit()
    total = db.query(NotificationTemplate).count()
    print(f"  [+] Templates in DB: {total}")

print("\nMigration complete.")
