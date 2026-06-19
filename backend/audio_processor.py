import librosa
import soundfile as sf
import io
import numpy as np

def process_audio_file(file_content: bytes, target_sr: int = 48000) -> np.ndarray:
    """
    Loads an audio file from bytes, resamples it to the target sample rate,
    and returns the audio time series.
    LAION-CLAP typically expects 48kHz audio.
    """
    # Load audio from memory
    audio_data, sr = librosa.load(io.BytesIO(file_content), sr=target_sr, mono=True)
    return audio_data

def save_temp_audio(audio_data: np.ndarray, sr: int, filepath: str):
    """
    Utility to save processed audio to disk if needed.
    """
    sf.write(filepath, audio_data, sr)
