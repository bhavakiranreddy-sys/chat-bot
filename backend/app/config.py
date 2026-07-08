import os
from dotenv import load_dotenv

# Load environment variables from .env file, allowing overrides on hot reload
load_dotenv(override=True)

class Settings:
    PROJECT_NAME: str = "AI Voice and Text Chatbot Backend"
    VERSION: str = "1.0.0"
    
    # Server configuration
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    
    # Groq API configuration
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    
    # Groq model definition
    # Llama 3.3 70b is great for high quality reasoning, or fallback to Llama 3 8b for fast responses
    GROQ_MODEL: str = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
    
    # CORS Configuration
    CORS_ORIGINS_RAW: str = os.getenv("CORS_ORIGINS", "*")
    
    @property
    def cors_origins(self) -> list[str]:
        if not self.CORS_ORIGINS_RAW or self.CORS_ORIGINS_RAW == "*":
            return ["*"]
        return [origin.strip() for origin in self.CORS_ORIGINS_RAW.split(",")]

settings = Settings()

# Simple verification
if not settings.GROQ_API_KEY or settings.GROQ_API_KEY == "gsk_placeholder_value":
    print("WARNING: GROQ_API_KEY is not set or is using a placeholder. The chat feature will fail until a valid key is provided.")
