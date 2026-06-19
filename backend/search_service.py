from sqlalchemy.orm import Session
from .models import SoundEffect
from .embedding_service import embedding_service
import numpy as np

def search_by_text(db: Session, query: str, top_k: int = 5):
    """
    Takes a text query, gets its embedding, and searches the database.
    """
    query_embedding = embedding_service.get_text_embedding(query)
    
    # Perform vector similarity search using pgvector's L2 distance (<->)
    # or inner product (<#>) or cosine distance (<=>). We use cosine distance here.
    results = db.query(
        SoundEffect, 
        SoundEffect.embedding.cosine_distance(query_embedding).label('distance')
    ).order_by('distance').limit(top_k).all()
    
    formatted_results = []
    for sound_effect, distance in results:
        # Convert distance to similarity score (1 - distance)
        similarity = 1.0 - float(distance) if distance is not None else 0.0
        formatted_results.append({
            "id": sound_effect.id,
            "filename": sound_effect.filename,
            "filepath": sound_effect.filepath,
            "description": sound_effect.description,
            "similarity_score": similarity
        })
        
    return formatted_results

def search_by_audio(db: Session, audio_data: np.ndarray, top_k: int = 5):
    """
    Takes processed audio data, gets its embedding, and searches the database.
    """
    query_embedding = embedding_service.get_audio_embedding(audio_data)
    
    results = db.query(
        SoundEffect, 
        SoundEffect.embedding.cosine_distance(query_embedding).label('distance')
    ).order_by('distance').limit(top_k).all()
    
    formatted_results = []
    for sound_effect, distance in results:
        similarity = 1.0 - float(distance) if distance is not None else 0.0
        formatted_results.append({
            "id": sound_effect.id,
            "filename": sound_effect.filename,
            "filepath": sound_effect.filepath,
            "description": sound_effect.description,
            "similarity_score": similarity
        })
        
    return formatted_results
