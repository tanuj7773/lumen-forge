"""
Phase 1 Foundation & Multi-Role Verification Script.
"""
from sqlalchemy import select
from app.core.database import SessionLocal
from app.models.user import User
from app.models.tms import Organization, OrganizationMembership, UserRole
from app.core.security import get_user_all_roles, create_access_token


def test_phase1():
    print("=== Testing Phase 1: Foundation & Multi-Role Identity ===")
    with SessionLocal() as db:
        # 1. Fetch super admin user
        super_admin = db.execute(
            select(User).where(User.email == "admin@lumenforge.studio")
        ).scalar_one_or_none()
        assert super_admin is not None, "Super admin user must exist"
        print(f"[OK] Found super admin: {super_admin.name} ({super_admin.email})")

        # 2. Check get_user_all_roles
        roles = get_user_all_roles(super_admin.id, super_admin.role)
        print(f"[OK] Super admin roles: {roles}")
        assert "super_admin" in roles and "owner" in roles and "admin" in roles

        # 3. Test or create a demo organization
        demo_org = db.execute(
            select(Organization).where(Organization.slug == "lumen-esports-org")
        ).scalar_one_or_none()
        if not demo_org:
            demo_org = Organization(
                name="Lumen Esports Prime",
                slug="lumen-esports-org",
                description="Official flagship esports organization",
                owner_id=super_admin.id,
                primary_color="#7028E8",
                verified=True,
            )
            db.add(demo_org)
            db.commit()
            db.refresh(demo_org)

            # Add owner membership
            mem = OrganizationMembership(
                organization_id=demo_org.id,
                user_id=super_admin.id,
                role="owner",
                is_active=True,
            )
            db.add(mem)
            db.commit()
            print(f"[OK] Created initial organization: {demo_org.name} (id={demo_org.id})")
        else:
            print(f"[OK] Existing organization verified: {demo_org.name} (id={demo_org.id})")

        # 4. Verify membership query
        mems = db.execute(
            select(OrganizationMembership).where(
                OrganizationMembership.organization_id == demo_org.id
            )
        ).scalars().all()
        assert len(mems) > 0, "Organization must have at least 1 membership"
        print(f"[OK] Verified organization memberships: {len(mems)} member(s)")

    print("=== Phase 1 verification complete: All tests passed! ===")


if __name__ == "__main__":
    test_phase1()
