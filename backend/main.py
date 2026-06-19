from fastapi import FastAPI, Depends, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List

from . import models, database, search_service, audio_processor
from .database import engine, get_db

# Create database tables (including pgvector extension setup if not already done)
# Note: In a real app, you'd probably use Alembic for migrations and execute
# `CREATE EXTENSION IF NOT EXISTS vector` manually or via script.
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="Smart Soundboard API")

# Setup CORS to allow frontend to communicate with backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Welcome to the Smart Soundboard API"}

@app.post("/search/text", response_model=List[models.SoundEffectResponse])
def search_text(query: models.SearchQueryText, db: Session = Depends(get_db)):
    """
    Search for sound effects using a text description.
    """
    try:
        results = search_service.search_by_text(db, query.query, query.top_k)
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/search/audio", response_model=List[models.SoundEffectResponse])
async def search_audio(
    file: UploadFile = File(...), 
    top_k: int = 5, 
    db: Session = Depends(get_db)
):
    """
    Search for sound effects by providing an audio imitation or similar sound.
    """
    try:
        content = await file.read()
        audio_data = audio_processor.process_audio_file(content)
        results = search_service.search_by_audio(db, audio_data, top_k)
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process audio: {str(e)}")

# Add endpoint to upload new sounds (for populating the library)
@app.post("/upload")
async def upload_sound(
    file: UploadFile = File(...),
    description: str = "",
    db: Session = Depends(get_db)
):
    """
    Upload a new sound effect to the library, generate its embedding, and save to DB.
    (Implementation placeholder)
    """
    return {"message": "Upload endpoint stubbed. Needs implementation to save file and store in DB."}
