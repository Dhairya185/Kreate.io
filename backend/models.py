from sqlalchemy import Column, Integer, String
from pgvector.sqlalchemy import Vector
from pydantic import BaseModel
from .database import Base

# SQLAlchemy Database Models
class SoundEffect(Base):
    __tablename__ = "sound_effects"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, index=True)
    filepath = Column(String)
    description = Column(String, nullable=True)
    # LAION-CLAP embeddings are typically 512 dimensions
    embedding = Column(Vector(512))

# Pydantic Models for API Validation
class SearchQueryText(BaseModel):
    query: str
    top_k: int = 5

class SoundEffectResponse(BaseModel):
    id: int
    filename: str
    filepath: str
    description: str | None = None
    similarity_score: float | None = None

    class Config:
        from_attributes = True
