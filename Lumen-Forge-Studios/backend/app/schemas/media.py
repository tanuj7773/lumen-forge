from datetime import datetime
from typing import Optional
from pydantic import BaseModel


class MediaItemOut(BaseModel):
    id: int
    filename: str
    original_filename: str
    file_url: str
    mime_type: str
    file_size_bytes: int
    alt_text: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}
