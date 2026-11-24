"""
Lumen Forge Studios — Knowledge Base, Ingestion, & Retrieval Service.
Parses uploaded TXT / Markdown master knowledge documents into semantic chunks,
stores knowledge and document lifecycle metadata in the database,
and retrieves high-relevance chunks for grounding Gemini AI responses.
"""

from __future__ import annotations
import hashlib
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Dict, Any, Optional, Tuple

from sqlalchemy.orm import Session
from sqlalchemy import select, or_, func, desc, delete

from app.models.knowledge import KnowledgeItem, KnowledgeDocument, LumenAiConfig


# Seed baseline knowledge in case no document has been uploaded yet
SEED_KNOWLEDGE = [
    {
        "category": "company_profile",
        "title": "Lumen Forge Studios — Identity & Brand Positioning",
        "tags": "about, identity, company, brand, mission, who we are",
        "summary": "Premier esports broadcast and creative production studio focused on world-class tournament experiences.",
        "content": (
            "Lumen Forge Studios is a professional esports broadcast and creative production studio "
            "dedicated to delivering high-caliber esports experiences. We specialize in live tournament broadcast "
            "production, broadcast graphics, dynamic match overlays, motion design, visual assets, and complete "
            "creative production workflows.\n\n"
            "Our Brand Personality: Premium, Creative, Professional, Innovative, Reliable, Detail-oriented, "
            "and Client-focused.\n\n"
            "Communication Standard: Confident, approachable, and transparent. We never invent unverified information "
            "such as unconfirmed employee counts, unofficial partnerships, or unconfirmed historical figures."
        ),
    },
    {
        "category": "broadcast_production",
        "title": "Live Esports Broadcast Production & Stream Operations",
        "tags": "broadcast, livestream, tournament, live, production, stream, obs, feed",
        "summary": "Full-spectrum live tournament stream production, multi-camera coordination, and scene architecture.",
        "content": (
            "Lumen Forge Studios provides end-to-end live esports broadcast production for competitive gaming events.\n\n"
            "Key Capabilities:\n"
            "• Live match presentation & tournament livestreaming\n"
            "• Dynamic broadcast scene design & multi-feed management\n"
            "• Real-time player and team information displays\n"
            "• Alive status, kill feeds, and elimination displays\n"
            "• Dynamic match statistics, leaderboards, and scoreboards\n"
            "• Caster lower thirds, talent tags, and analyst desk layouts\n"
            "• Stream presentation standards with seamless visual consistency\n"
            "• Production coordination and technical stream delivery\n\n"
            "Note: Exact production components are tailored to the scale, format, and requirements of each specific tournament."
        ),
    },
    {
        "category": "graphics_design",
        "title": "Esports Tournament Branding, Graphics & Creative Assets",
        "tags": "graphics, branding, logo, posters, overlays, social media, visual identity",
        "summary": "Tournament visual identity, broadcast overlays, team assets, and promotional design.",
        "content": (
            "Our creative design team produces high-impact visual assets that elevate tournaments into professional entertainment.\n\n"
            "Creative Deliverables Include:\n"
            "• Complete tournament visual packages & identity\n"
            "• Tournament logos and event emblems\n"
            "• High-resolution event announcement posters\n"
            "• Social media creatives, schedule cards, and matchday teasers\n"
            "• Caster and talent reveal announcements\n"
            "• Team and player profile cards\n"
            "• Custom OBS-ready broadcast overlays\n"
            "• Bracket graphics and group stage standings\n\n"
            "All assets are crafted in alignment with the event's theme and the game's aesthetic."
        ),
    },
    {
        "category": "motion_vfx",
        "title": "Motion Graphics, VFX & Broadcast Animations",
        "tags": "motion, animation, vfx, intro, outro, video, teaser, transition",
        "summary": "Dynamic 2D/3D broadcast motion design, stinger transitions, and animated event intros.",
        "content": (
            "Lumen Forge Studios creates cinematic motion graphics designed to keep audiences captivated.\n\n"
            "Motion Deliverables:\n"
            "• Animated tournament broadcast intros and countdown sequences\n"
            "• Custom broadcast stinger transitions (wipe / glitch / kinetic)\n"
            "• Outro sequences, closing credits, and victory screens\n"
            "• Animated player, team, and caster reveal cards\n"
            "• Dynamic motion lower thirds and match alert bumpers\n"
            "• Event teaser trailers and promotional hype reels\n"
            "• High-end visual effects tailored to tournament themes"
        ),
    },
    {
        "category": "custom_solutions",
        "title": "Custom Production Solutions & Bespoke Engineering",
        "tags": "custom, bespoke, engineering, specialized, workflow, tailored",
        "summary": "Specialized production setups, custom overlay integrations, and unique tournament experiences.",
        "content": (
            "When standard packages do not fit, Lumen Forge Studios engineers bespoke solutions for unique events.\n\n"
            "Custom Solutions Cover:\n"
            "• Bespoke tournament overlay packages integrated with custom data feeds\n"
            "• Multi-language broadcast pipelines\n"
            "• Custom match control panels for live operators\n"
            "• Tailored LAN and studio event workflows\n"
            "• Specialized interactive graphics\n\n"
            "If a client requires a non-standard setup, our team discusses their technical specifications "
            "and creates a customized execution blueprint."
        ),
    },
    {
        "category": "tournament_operations",
        "title": "Esports Tournament Operations & Production Coordination",
        "tags": "operations, management, coordination, refereeing, scheduling, rules",
        "summary": "Execution management, schedule coordination, team lobbies, and event day workflows.",
        "content": (
            "A flawless broadcast requires tight operational synergy. Lumen Forge Studios supports tournament coordination:\n\n"
            "• Match scheduling and bracket progression oversight\n"
            "• Team and player communication & check-in protocols\n"
            "• Match lobby management and observer coordination\n"
            "• Real-time score verification and dispute handling\n"
            "• Event day production rundown management"
        ),
    },
    {
        "category": "services",
        "title": "Core Supported Games & Titles",
        "tags": "games, bgmi, free fire, valorant, mobile, pc, titles",
        "summary": "Specialized production support for Battle Royale, Tactical Shooters, and custom titles.",
        "content": (
            "Lumen Forge Studios has deep production expertise across leading competitive games:\n\n"
            "1. BGMI (Battlegrounds Mobile India): Full 16-team match overlays, alive counts, kill feeds, WWCD screens, map ban graphics.\n"
            "2. Free Fire MAX: High-tempo battle royale graphics, team point tables, clash squad scoreboards.\n"
            "3. VALORANT: Round history, spike status, agent selection reveals, map pick/ban phases, KDA statistics.\n"
            "4. Other Titles: Custom setups for CS2, Pokémon UNITE, Call of Duty, and community titles on request."
        ),
    },
    {
        "category": "tms",
        "title": "Lumen Forge Tournament Management System (TMS) — Upcoming Platform",
        "tags": "tms, tournament management, platform, brackets, registration, software, future, portal",
        "summary": "CRITICAL STATUS: The Tournament Management System is currently IN DEVELOPMENT for a future launch. It is NOT publicly available yet.",
        "content": (
            "CRITICAL STATUS: The Lumen Forge Tournament Management System (TMS) is currently in development and has NOT launched publicly.\n\n"
            "Purpose & Vision:\n"
            "The TMS is purpose-built to manage official tournaments organized or sanctioned by Lumen Forge Studios. "
            "It is NOT an unrestricted public self-hosting platform, but an advanced proprietary suite designed for seamless tournament coordination.\n\n"
            "Planned Capabilities (Future Launch):\n"
            "• Tournament creation, rulesets, and game formats\n"
            "• Team & player registration, roster locks, and substitute approvals\n"
            "• Automated and manual bracket generation (Single/Double Elimination, Swiss, Round Robin, Battle Royale Groups)\n"
            "• Game-specific scoring and live leaderboard calculation (BGMI, Free Fire MAX, VALORANT)\n"
            "• Official tournament announcements and participant alerts\n"
            "• Restricted administrator management, dispute resolutions, and results verification\n"
            "• Real-time participant dashboards and performance analytics\n\n"
            "Standard Answers for Visitors:\n"
            "• 'Can I register my team right now?' -> The TMS is currently in development and has not launched publicly yet. Please contact the studio team to discuss participating in upcoming events.\n"
            "• 'Can I host my own tournament on it?' -> The platform is designed for tournaments managed or approved by Lumen Forge Studios rather than unrestricted open hosting.\n"
            "• 'When does it launch?' -> An official launch date has not yet been announced."
        ),
    },
    {
        "category": "pricing",
        "title": "Services, Pricing Structure & Quotations",
        "tags": "pricing, cost, packages, quote, budget, rates",
        "summary": "Transparent tier-based packages and customized quotations based on event scale.",
        "content": (
            "Lumen Forge Studios provides clear package tiers as well as tailored quotations:\n\n"
            "• Starter / Package Tiers: Standard broadcast packages and template overlay solutions for grassroots events.\n"
            "• Custom Production Quotations: High-tier, multi-day, or multi-team events receive custom scopes based on:\n"
            "  1. Game title and tournament format\n"
            "  2. Number of broadcast days and broadcast hours per day\n"
            "  3. Graphic deliverables (custom overlays, animations, 3D intros, social packages)\n"
            "  4. On-screen talent coordination and observer management\n\n"
            "Policy: Quotations are provided upon understanding client specifications. We do not invent unauthorized prices or fabricate discounts."
        ),
    },
    {
        "category": "faq",
        "title": "Frequently Asked Questions (FAQ)",
        "tags": "faq, questions, answers, turnaround, delivery, revisions",
        "summary": "Common questions regarding studio bookings, asset turnarounds, and broadcast operations.",
        "content": (
            "Q: How far in advance should we book a tournament broadcast?\n"
            "A: We recommend contacting the studio at least 1–2 weeks before your tournament start date to allow ample time for custom branding, asset review, and rehearsals.\n\n"
            "Q: Can you handle both online livestreams and on-site LAN events?\n"
            "A: Yes, Lumen Forge Studios supports fully remote online broadcast production as well as hybrid and LAN event setups.\n\n"
            "Q: Can we request custom animations for our sponsors?\n"
            "A: Absolutely. Sponsor integration is a core part of our broadcast overlay architecture, including animated lower thirds, ticker bars, and dedicated sponsor stinger transitions.\n\n"
            "Q: How do we get a quote for our project?\n"
            "A: You can discuss your project right here with Lumen AI to prepare an enquiry, or visit our Contact page."
        ),
    },
    {
        "category": "contact",
        "title": "Contact Information & Project Enquiry Channels",
        "tags": "contact, email, hire, book, enquiry, touch",
        "summary": "Official communication channels and client enquiry processing.",
        "content": (
            "Official Contact Channels:\n"
            "• Website: Contact & Enquiry form at /contact\n"
            "• Direct Email: contact@lumenforge.studio\n"
            "• Project Consultation: Available directly through Lumen AI\n\n"
            "Our production team typically reviews and responds to qualified enquiries within 1–2 business days."
        ),
    },
]


def seed_knowledge_base(db: Session) -> int:
    """Pre-populates the baseline knowledge base if empty."""
    count = db.execute(select(func.count(KnowledgeItem.id))).scalar_one()
    if count > 0:
        return count

    for idx, item in enumerate(SEED_KNOWLEDGE):
        ki = KnowledgeItem(
            category=item["category"],
            title=item["title"],
            content=item["content"],
            summary=item.get("summary"),
            tags=item.get("tags"),
            status="published",
            is_verified=True,
            display_order=idx + 1,
        )
        db.add(ki)

    # Initialize default LumenAiConfig if missing
    config = db.get(LumenAiConfig, 1)
    if not config:
        cfg = LumenAiConfig(
            id=1,
            model_name="gemini-3.8-flash",
            temperature=0.7,
            max_output_tokens=1024,
            is_active=True,
        )
        db.add(cfg)
    elif config.model_name in ["gemini-1.5-flash", "gemini-2.5-flash"]:
        config.model_name = "gemini-3.8-flash"

    db.commit()
    return len(SEED_KNOWLEDGE)


# ─── Document Parsing & Semantic Chunking ─────────────────────────────────────

def _map_section_to_category(heading: str) -> str:
    """Maps section titles or numbers to canonical knowledge categories."""
    h = heading.lower()
    if any(k in h for k in ["company identity", "brand identity", "visual direction", "brand character", "positioning"]):
        return "company_profile"
    if "tms" in h or "tournament management system" in h:
        return "tms"
    if "broadcast production" in h or "stream operations" in h:
        return "broadcast_production"
    if "graphics" in h or "visual design" in h or "branding" in h:
        return "graphics_design"
    if "motion" in h or "vfx" in h or "animation" in h:
        return "motion_vfx"
    if "custom production" in h or "bespoke" in h or "custom solutions" in h:
        return "custom_solutions"
    if "services" in h or "capabilities" in h or "website structure" in h:
        return "services"
    if "pricing" in h or "packages" in h:
        return "pricing"
    if "enquiries" in h or "client journey" in h or "contact" in h or "email" in h or "gmail" in h:
        return "contact"
    if "authentication" in h or "privacy" in h or "security" in h or "access control" in h or "rules" in h:
        return "policies"
    if "faq" in h or "verify or add" in h:
        return "faq"
    return "custom"


def _extract_tags_for_chunk(category: str, heading: str, text: str) -> str:
    """Generates keyword tags for fast text retrieval."""
    keywords = set()
    keywords.add(category)
    for word in re.findall(r"\b[a-zA-Z]{3,}\b", heading.lower()):
        if word not in ["the", "and", "for", "with", "section", "part"]:
            keywords.add(word)

    # Content-based tags
    text_lower = text.lower()
    candidate_tags = [
        "bgmi", "free fire", "valorant", "overlays", "livestream", "broadcast",
        "tms", "tournament", "brackets", "registration", "roster", "scoring",
        "leaderboard", "stream", "obs", "lower thirds", "stinger", "motion",
        "graphics", "pricing", "quote", "contact", "support", "production"
    ]
    for tag in candidate_tags:
        if tag in text_lower:
            keywords.add(tag)

    return ", ".join(sorted(list(keywords))[:12])


def split_document_into_semantic_chunks(raw_text: str, filename: str) -> List[Dict[str, Any]]:
    """
    Splits master TXT / Markdown document into meaningful, searchable chunks.
    Preserves section headings, categorizes by topic, and prevents context breaking.
    """
    chunks: List[Dict[str, Any]] = []

    # Clean line endings
    text = raw_text.replace("\r\n", "\n").replace("\r", "\n")

    # Regular expression to match major section separators:
    # e.g., "====================================================================== 1. COMPANY IDENTITY ======================================================================"
    # or "======================================================================\n2. BRAND IDENTITY\n======================================================================"
    section_pattern = re.compile(
        r"(?:={30,}\s*(?:\n|\r|\s)*(\d+[\.\)]?\s*[^\n=]+?)(?:\n|\r|\s)*={30,})|"
        r"(?:^#{1,3}\s+(.+)$)",
        re.MULTILINE
    )

    matches = list(section_pattern.finditer(text))

    if not matches:
        # Fallback: split by double newlines into ~1500 character chunks
        paragraphs = text.split("\n\n")
        current_chunk = []
        current_len = 0
        part_idx = 1
        for p in paragraphs:
            p_strip = p.strip()
            if not p_strip:
                continue
            if current_len + len(p_strip) > 2000 and current_chunk:
                content = "\n\n".join(current_chunk)
                chunks.append({
                    "title": f"{filename} — Part {part_idx}",
                    "section_heading": f"Part {part_idx}",
                    "category": "custom",
                    "content": content,
                    "summary": content[:180].strip() + "...",
                    "tags": _extract_tags_for_chunk("custom", f"Part {part_idx}", content),
                })
                part_idx += 1
                current_chunk = [p_strip]
                current_len = len(p_strip)
            else:
                current_chunk.append(p_strip)
                current_len += len(p_strip)

        if current_chunk:
            content = "\n\n".join(current_chunk)
            chunks.append({
                "title": f"{filename} — Part {part_idx}",
                "section_heading": f"Part {part_idx}",
                "category": "custom",
                "content": content,
                "summary": content[:180].strip() + "...",
                "tags": _extract_tags_for_chunk("custom", f"Part {part_idx}", content),
            })
        return chunks

    # Process structured sections
    for i, match in enumerate(matches):
        raw_heading = (match.group(1) or match.group(2) or "").strip()
        # Clean heading
        heading = re.sub(r"^\d+[\.\)]?\s*", "", raw_heading).strip()
        start_pos = match.end()
        end_pos = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        section_body = text[start_pos:end_pos].strip()

        if not section_body:
            continue

        category = _map_section_to_category(raw_heading)

        # Check for subsections within this section (e.g. "4.1 ESPORTS BROADCAST PRODUCTION" or "4.2 GRAPHICS")
        sub_pattern = re.compile(r"(?:^|\n)(\d+\.\d+\s+[A-Z0-9\s—\-&,/]+)(?:\n|:)", re.MULTILINE)
        sub_matches = list(sub_pattern.finditer(section_body))

        if len(sub_matches) > 1 and len(section_body) > 1200:
            # Split by subsections
            for j, sub_m in enumerate(sub_matches):
                sub_heading = sub_m.group(1).strip()
                sub_start = sub_m.end()
                sub_end = sub_matches[j + 1].start() if j + 1 < len(sub_matches) else len(section_body)
                sub_body = section_body[sub_start:sub_end].strip()

                if not sub_body:
                    continue

                sub_cat = _map_section_to_category(sub_heading) or category
                title = f"Lumen Forge — {sub_heading}"
                summary = sub_body[:180].replace("\n", " ").strip() + "..."

                chunks.append({
                    "title": title,
                    "section_heading": f"{raw_heading} > {sub_heading}",
                    "category": sub_cat,
                    "content": f"## {raw_heading} — {sub_heading}\n\n{sub_body}",
                    "summary": summary,
                    "tags": _extract_tags_for_chunk(sub_cat, sub_heading, sub_body),
                })
        else:
            # Single section chunk (or split if excessively long > 3500 chars)
            if len(section_body) > 3500:
                paragraphs = section_body.split("\n\n")
                part = 1
                curr = []
                curr_l = 0
                for p in paragraphs:
                    if curr_l + len(p) > 2500 and curr:
                        body_part = "\n\n".join(curr)
                        chunks.append({
                            "title": f"Lumen Forge — {raw_heading} (Part {part})",
                            "section_heading": f"{raw_heading} (Part {part})",
                            "category": category,
                            "content": f"## {raw_heading} (Part {part})\n\n{body_part}",
                            "summary": body_part[:180].replace("\n", " ").strip() + "...",
                            "tags": _extract_tags_for_chunk(category, raw_heading, body_part),
                        })
                        part += 1
                        curr = [p]
                        curr_l = len(p)
                    else:
                        curr.append(p)
                        curr_l += len(p)
                if curr:
                    body_part = "\n\n".join(curr)
                    chunks.append({
                        "title": f"Lumen Forge — {raw_heading} (Part {part})",
                        "section_heading": f"{raw_heading} (Part {part})",
                        "category": category,
                        "content": f"## {raw_heading} (Part {part})\n\n{body_part}",
                        "summary": body_part[:180].replace("\n", " ").strip() + "...",
                        "tags": _extract_tags_for_chunk(category, raw_heading, body_part),
                    })
            else:
                title = f"Lumen Forge — {raw_heading}"
                summary = section_body[:180].replace("\n", " ").strip() + "..."
                chunks.append({
                    "title": title,
                    "section_heading": raw_heading,
                    "category": category,
                    "content": f"## {raw_heading}\n\n{section_body}",
                    "summary": summary,
                    "tags": _extract_tags_for_chunk(category, raw_heading, section_body),
                })

    return chunks


def ingest_knowledge_document(
    *,
    db: Session,
    filename: str,
    raw_content: str,
    file_path: Optional[str] = None,
    force_reprocess: bool = False,
) -> Tuple[KnowledgeDocument, int]:
    """
    Ingests or reprocesses an uploaded knowledge document:
    1. Computes SHA-256 hash
    2. Avoids duplicate ingestion if hash matches and status is Indexed (unless force_reprocess)
    3. If document exists with same filename, removes previous chunks and reindexes
    4. Splits text into semantic chunks and stores them in knowledge_items
    5. Updates KnowledgeDocument lifecycle: Uploaded -> Processing -> Indexed | Failed
    """
    content_bytes = raw_content.encode("utf-8", errors="replace")
    file_hash = hashlib.sha256(content_bytes).hexdigest()
    file_size = len(content_bytes)
    resolved_path = file_path or f"./storage/{filename}"

    # Check for existing document by original filename
    existing_doc = db.execute(
        select(KnowledgeDocument).where(KnowledgeDocument.filename == filename)
    ).scalar_one_or_none()

    if not existing_doc:
        doc = KnowledgeDocument(
            filename=filename,
            original_filename=filename,
            file_path=resolved_path,
            file_size_bytes=file_size,
            file_hash=file_hash,
            status="Processing",
            extracted_preview=raw_content[:500].strip(),
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
    else:
        doc = existing_doc
        if doc.file_hash == file_hash and doc.status == "Indexed" and not force_reprocess:
            # Already indexed and identical content
            count = db.execute(
                select(func.count(KnowledgeItem.id)).where(KnowledgeItem.document_id == doc.id)
            ).scalar_one()
            return doc, count

        doc.file_hash = file_hash
        doc.file_size_bytes = file_size
        doc.file_path = resolved_path
        doc.status = "Processing"
        doc.error_message = None
        doc.extracted_preview = raw_content[:500].strip()
        db.commit()

    try:
        # Delete previous knowledge items associated with this document to avoid duplication
        db.execute(
            delete(KnowledgeItem).where(
                or_(
                    KnowledgeItem.document_id == doc.id,
                    KnowledgeItem.source_doc_name == filename,
                )
            )
        )
        db.commit()

        # Parse into semantic chunks
        chunks = split_document_into_semantic_chunks(raw_content, filename)

        if not chunks:
            raise ValueError("Document yielded no valid extractable text chunks.")

        # Insert new chunks
        for idx, ch in enumerate(chunks):
            item = KnowledgeItem(
                category=ch["category"],
                title=ch["title"],
                content=ch["content"],
                summary=ch.get("summary"),
                tags=ch.get("tags"),
                section_heading=ch.get("section_heading"),
                source_doc_name=filename,
                document_id=doc.id,
                status="published",
                is_verified=True,
                display_order=idx + 1,
            )
            db.add(item)

        doc.chunk_count = len(chunks)
        doc.status = "Indexed"
        doc.error_message = None
        doc.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(doc)

        return doc, len(chunks)

    except Exception as exc:
        db.rollback()
        doc.status = "Failed"
        doc.error_message = str(exc)
        doc.updated_at = datetime.now(timezone.utc)
        db.commit()
        raise


# ─── Knowledge Retrieval & Query Matching ─────────────────────────────────────

def retrieve_relevant_knowledge(db: Session, query: str, limit: int = 5) -> List[KnowledgeItem]:
    """
    Retrieves the most relevant published knowledge base items for a query.
    Extracts keywords and scores matches across title, section_heading, tags, summary, and content.
    Includes category boosts for TMS, broadcast vs graphics, pricing, and services.
    """
    clean_query = query.lower().strip()
    words = [w for w in re.findall(r"\w+", clean_query) if len(w) > 2]

    # Always fetch published items
    all_published = db.execute(
        select(KnowledgeItem)
        .where(KnowledgeItem.status == "published")
        .order_by(KnowledgeItem.display_order)
    ).scalars().all()

    if not all_published:
        return []

    if not words:
        return all_published[:limit]

    scored = []
    has_tms_query = any(w in ["tms", "tournament", "register", "brackets", "bracket", "roster", "launch", "launched"] for w in words)
    has_broadcast_query = any(w in ["broadcast", "stream", "obs", "livestream", "camera", "live", "talent", "desk"] for w in words)
    has_graphics_query = any(w in ["graphic", "graphics", "logo", "poster", "branding", "overlay", "overlays", "social"] for w in words)
    has_diff_query = any(w in ["difference", "compare", "versus", "vs", "between"] for w in words)

    for item in all_published:
        score = 0
        title_lower = (item.title or "").lower()
        tags_lower = (item.tags or "").lower()
        summary_lower = (item.summary or "").lower()
        content_lower = (item.content or "").lower()
        cat_lower = (item.category or "").lower()
        sec_lower = (item.section_heading or "").lower()

        # TMS query boost
        if has_tms_query and item.category == "tms":
            score += 35

        # Broadcast & Graphics distinction boost
        if has_diff_query:
            if has_broadcast_query and item.category == "broadcast_production":
                score += 30
            if has_graphics_query and item.category == "graphics_design":
                score += 30

        # Category match
        if item.category in clean_query:
            score += 15

        for word in words:
            if word in title_lower:
                score += 12
            if word in sec_lower:
                score += 10
            if word in tags_lower:
                score += 8
            if word in cat_lower:
                score += 6
            if word in summary_lower:
                score += 4
            if word in content_lower:
                score += 2

        if score > 0:
            scored.append((score, item))

    scored.sort(key=lambda x: x[0], reverse=True)
    results = [item for score, item in scored[:limit]]

    # If query is asking about difference between broadcast and graphics, ensure both are included
    if has_diff_query and has_broadcast_query and has_graphics_query:
        has_bp = any(r.category == "broadcast_production" for r in results)
        has_gd = any(r.category == "graphics_design" for r in results)
        if not has_bp:
            bp_item = next((i for i in all_published if i.category == "broadcast_production"), None)
            if bp_item:
                results.insert(0, bp_item)
        if not has_gd:
            gd_item = next((i for i in all_published if i.category == "graphics_design"), None)
            if gd_item:
                results.insert(1, gd_item)
        results = results[:limit]

    # If few matches, ensure core company profile and services are present as fallback
    if len(results) < 2:
        for item in all_published:
            if item.category in ["company_profile", "services"] and item not in results:
                results.append(item)
                if len(results) >= limit:
                    break

    return results
