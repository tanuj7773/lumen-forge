"""
Migration script for Chunk 9: Event-Day Operations, QR Check-In, Match Rooms & Dispute Resolution.
Creates all new Chunk 9 tables in the database.
"""
import sys
import os

# Ensure backend root is in sys.path
backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.core.database import engine, Base
import app.models  # load all models including event_day

def main():
    print("Creating Chunk 9 tables...")
    Base.metadata.create_all(bind=engine)
    print("Chunk 9 tables created successfully.")

if __name__ == "__main__":
    main()
