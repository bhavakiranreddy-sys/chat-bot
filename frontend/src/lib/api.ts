import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  reply: string;
  success: boolean;
  error?: string;
}

// Create an Axios instance
const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Sends a message and current session chat history to the FastAPI backend.
 * @param message The current user text input (or transcribed voice input).
 * @param history The array of previous chat messages.
 */
export const sendChatMessage = async (
  message: string,
  history: ChatMessage[]
): Promise<ChatResponse> => {
  try {
    const response = await apiClient.post<ChatResponse>('/api/chat', {
      message,
      history,
    });
    return response.data;
  } catch (error: any) {
    console.error('API Error:', error);
    return {
      reply: "Sorry, I can't connect to the backend server. Please make sure the backend is running.",
      success: false,
      error: error.message || 'Network error',
    };
  }
};

/**
 * Uploads a file to the backend to parse its text content.
 */
export const parseFile = async (
  file: File
): Promise<{ extracted_text: string; success: boolean; error?: string }> => {
  const formData = new FormData();
  formData.append('file', file);
  try {
    const response = await axios.post(`${API_URL}/api/parse-file`, formData);
    return response.data;
  } catch (error: any) {
    console.error('File parsing error:', error);
    return {
      extracted_text: '',
      success: false,
      error: error.response?.data?.detail || error.message || 'File upload error',
    };
  }
};

/**
 * Validates connection to the backend health endpoint.
 */
export const checkBackendHealth = async (): Promise<boolean> => {
  try {
    const response = await apiClient.get('/health');
    return response.status === 200;
  } catch {
    return false;
  }
};
