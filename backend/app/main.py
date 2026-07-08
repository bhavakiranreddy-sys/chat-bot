from fastapi import FastAPI, HTTPException, status, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.schemas import ChatRequest, ChatResponse
from app.services.groq_service import groq_service
import io
import csv
from pypdf import PdfReader
from docx import Document
import openpyxl

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API for AI Voice and Text Chatbot powered by Groq"
)

# Set up CORS middleware to allow requests from our frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {
        "message": f"Welcome to the {settings.PROJECT_NAME}",
        "version": settings.VERSION,
        "status": "healthy"
    }

@app.get("/health")
def health_check():
    """Health check endpoint for deployment validation."""
    return {"status": "ok", "version": settings.VERSION}

@app.post("/api/parse-file")
async def parse_file_endpoint(file: UploadFile = File(...)):
    """
    Extracts text content from uploaded files (PDF, DOCX, XLSX, TXT, CSV, etc.)
    """
    filename = file.filename
    ext = filename.split('.')[-1].lower() if '.' in filename else ''
    
    try:
        # Read the file content into memory
        file_bytes = await file.read()
        text_content = ""
        
        # Support images (no text extraction needed, handled visually on client)
        if ext in ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'tiff']:
            text_content = f"[Attached Image: {filename}]"
            
        elif ext in ['txt', 'csv', 'md', 'json', 'xml', 'html']:
            # Try to decode as utf-8, fallback to latin-1
            try:
                text_content = file_bytes.decode('utf-8')
            except UnicodeDecodeError:
                text_content = file_bytes.decode('latin-1')
                
            # If CSV, let's format it nicely as text
            if ext == 'csv':
                reader = csv.reader(io.StringIO(text_content))
                rows = list(reader)
                text_content = "\n".join([", ".join(row) for row in rows])
                
        elif ext == 'pdf':
            pdf_file = io.BytesIO(file_bytes)
            reader = PdfReader(pdf_file)
            pages_text = []
            for i, page in enumerate(reader.pages):
                page_text = page.extract_text()
                if page_text:
                    pages_text.append(f"--- Page {i+1} ---\n{page_text}")
            text_content = "\n\n".join(pages_text)
            
        elif ext == 'docx':
            docx_file = io.BytesIO(file_bytes)
            doc = Document(docx_file)
            paragraphs = [p.text for p in doc.paragraphs]
            text_content = "\n".join(paragraphs)
            
        elif ext in ['xlsx', 'xls']:
            xlsx_file = io.BytesIO(file_bytes)
            wb = openpyxl.load_workbook(xlsx_file, read_only=True, data_only=True)
            sheet_texts = []
            for sheet in wb.sheetnames:
                ws = wb[sheet]
                rows_text = []
                for row in ws.iter_rows(values_only=True):
                    if any(cell is not None for cell in row):
                        row_vals = [str(cell) if cell is not None else "" for cell in row]
                        rows_text.append(" | ".join(row_vals))
                if rows_text:
                    sheet_texts.append(f"--- Sheet: {sheet} ---\n" + "\n".join(rows_text))
            text_content = "\n\n".join(sheet_texts)
            
        else:
            return {
                "filename": filename,
                "extracted_text": "",
                "success": False,
                "error": f"Unsupported file format: {ext}"
            }
            
        if not text_content.strip():
            text_content = "[Empty document or no extractable text found]"
            
        return {
            "filename": filename,
            "extracted_text": text_content,
            "success": True
        }
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {
            "filename": filename,
            "extracted_text": "",
            "success": False,
            "error": f"Failed to parse file: {str(e)}"
        }

@app.post("/api/chat", response_model=ChatResponse)
async def chat_endpoint(request: ChatRequest):
    """
    Process a chat message with history, query the Groq LLM, and return the response.
    """
    if not request.message or not request.message.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message field cannot be empty"
        )
        
    try:
        reply = await groq_service.generate_response(
            message=request.message,
            history=request.history
        )
        return ChatResponse(reply=reply, success=True)
        
    except ValueError as val_err:
        # Configuration/API Key issue
        return ChatResponse(
            reply="I'm currently experiencing configuration issues. Please make sure the Groq API key is set.",
            success=False,
            error=str(val_err)
        )
    except Exception as e:
        # Catch-all for API errors, connection issues, etc.
        return ChatResponse(
            reply="Sorry, I ran into an error while processing your request. Please try again.",
            success=False,
            error=str(e)
        )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=True
    )
