from pydantic import BaseModel, Field
from typing import List, Optional

class Message(BaseModel):
    role: str = Field(..., description="Role of the speaker: 'user' or 'assistant'")
    content: str = Field(..., description="The textual content of the message")

class ChatRequest(BaseModel):
    message: str = Field(..., description="The current input message from the user")
    history: List[Message] = Field(default=[], description="The list of previous messages in the chat session")

class ChatResponse(BaseModel):
    reply: str = Field(..., description="The generated response from the AI assistant")
    success: bool = Field(True, description="Indicates if the operation was successful")
    error: Optional[str] = Field(None, description="Detailed error message if unsuccessful")
