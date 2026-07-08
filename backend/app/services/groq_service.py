import os
from groq import Groq
from app.config import settings
from app.schemas import Message

class GroqService:
    def __init__(self):
        self.api_key = settings.GROQ_API_KEY
        self._client = None

    @property
    def client(self) -> Groq:
        if not self._client:
            if not self.api_key or self.api_key == "gsk_placeholder_value" or self.api_key.startswith("your_"):
                raise ValueError("Groq API key is not configured. Please set the GROQ_API_KEY environment variable.")
            self._client = Groq(api_key=self.api_key)
        return self._client

    def _generate_mock_response(self, message: str) -> str:
        msg = message.lower()
        if "python" in msg:
            return "Python is a popular programming language known for its clear syntax and readability. It is widely used in web development, data science, and artificial intelligence."
        elif "hello" in msg or "hi" in msg:
            return "Hello! I am Aura. I am running in Demo Mode right now because a Groq API key is not configured in the backend environment. How can I help you today?"
        elif "weather" in msg:
            return "I cannot check live weather reports in Demo Mode. Once configured with an API key, I can answer all your real-time queries."
        elif "name" in msg:
            return "I am Aura, your voice-activated AI companion."
        elif "help" in msg:
            return "In Demo Mode, I can answer simple queries about Python, tell you my name, or say hello. For full AI capabilities, please configure your Groq key."
        else:
            return f"I received your message: '{message}'. Note that I am currently running in Demo Mode. To activate full AI responses, please set your GROQ_API_KEY in the backend `.env` file."

    async def generate_response(self, message: str, history: list[Message]) -> str:
        """
        Sends the user query and chat history to the Groq API and retrieves the completion.
        Optimized for voice assistance by enforcing conversational responses.
        """
        # If API key is not set, run in Demo Mode and return mock responses
        if not self.api_key or self.api_key == "gsk_placeholder_value" or self.api_key.startswith("your_"):
            return self._generate_mock_response(message)

        # Define a system prompt optimized for voice interactions
        system_prompt = (
            "You are a helpful, friendly AI voice assistant. "
            "Your answers will be read aloud, so keep them concise, conversational, and direct. "
            "Avoid using markdown formatting (such as **, ##, *, lists, or code blocks) "
            "as they make voice playback sound unnatural. Use normal punctuation. "
            "Try to limit your answers to 2 or 3 sentences unless a longer response is required."
        )

        messages = [{"role": "system", "content": system_prompt}]

        # Add chat history
        for msg in history:
            messages.append({"role": msg.role, "content": msg.content})

        # Add current message
        messages.append({"role": "user", "content": message})

        try:
            # We call the Groq client in a non-blocking thread pool or directly.
            # Groq's SDK calls are synchronous, so running it directly or wrapping is fine.
            # Using llama-3.3-70b-versatile or llama3-8b-8192
            model = settings.GROQ_MODEL
            
            completion = self.client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=0.7,
                max_tokens=512,
                top_p=1.0,
                stream=False
            )
            
            return completion.choices[0].message.content.strip()
            
        except Exception as e:
            print(f"Error calling Groq API: {str(e)}")
            raise e

groq_service = GroqService()
