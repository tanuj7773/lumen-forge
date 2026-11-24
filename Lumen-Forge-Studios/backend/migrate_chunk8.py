"""Migration for Chunk 8: Create media_assets table if not exists."""
import os
import sys

os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ".")

from app.core.database import Base, engine
from app.models.media import MediaAsset

def run_migration():
    Base.metadata.create_all(engine, tables=[Base.metadata.tables["media_assets"]])
    print("Chunk 8 migration successful: media_assets table is verified.")

if __name__ == "__main__":
    run_migration()
