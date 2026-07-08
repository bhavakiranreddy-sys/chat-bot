'use client';

import { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  MicOff, 
  Send, 
  Volume2, 
  VolumeX, 
  Trash2, 
  Settings, 
  Sparkles, 
  Cpu, 
  CheckCircle2, 
  AlertCircle, 
  RefreshCw,
  User,
  Sliders,
  Volume,
  Info,
  Plus,
  Menu,
  X,
  MessageSquare,
  Edit2,
  Check,
  Search,
  Download,
  Paperclip,
  FileText
} from 'lucide-react';
import { sendChatMessage, checkBackendHealth, parseFile, ChatMessage } from '@/lib/api';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';

interface UIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  inputType?: 'voice' | 'text';
  attachment?: {
    name: string;
    size: string;
    type: string;
    dataUrl?: string;
  };
}

interface ChatSession {
  id: string;
  title: string;
  messages: UIMessage[];
  createdAt: string;
}

export default function Home() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'connected' | 'disconnected'>('checking');
  const [showSettings, setShowSettings] = useState(false);
  const [lastUsedInputType, setLastUsedInputType] = useState<'voice' | 'text'>('text');
  
  // Sidebar visibility states
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [isChatScrolled, setIsChatScrolled] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const sendMessageRef = useRef<((textToSend: string, type?: 'voice' | 'text') => Promise<void>) | null>(null);

  // File upload states & ref
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    size: string;
    type: string;
    dataUrl?: string;
    extractedText?: string;
  } | null>(null);
  const [isFileParsing, setIsFileParsing] = useState(false);
  const [fileParseError, setFileParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize Speech Synthesis (Text to Speech)
  const {
    isSpeaking,
    isSupported: isSynthesisSupported,
    voices,
    selectedVoice,
    setSelectedVoice,
    volume,
    setVolume,
    rate,
    setRate,
    pitch,
    setPitch,
    isMuted,
    toggleMute,
    speak,
    cancel: cancelSpeaking
  } = useSpeechSynthesis();

  // Update the input box with the final speech transcript when recording stops and automatically send
  const handleVoiceEnd = (finalTranscript: string) => {
    const text = finalTranscript.trim();
    if (text) {
      setInput(text);
      setLastUsedInputType('voice');
      sendMessageRef.current?.(text, 'voice');
    }
  };

  // Initialize Speech Recognition (Speech to Text)
  const {
    isListening,
    transcript,
    error: recognitionError,
    isSupported: isRecognitionSupported,
    startListening,
    stopListening
  } = useSpeechRecognition({
    onResult: (text) => setInput(text),
    onEnd: handleVoiceEnd
  });

  // Check backend server connection health
  const checkHealth = async () => {
    setBackendStatus('checking');
    const isHealthy = await checkBackendHealth();
    setBackendStatus(isHealthy ? 'connected' : 'disconnected');
  };

  // Load chat history from localStorage on startup
  useEffect(() => {
    const saved = localStorage.getItem('aura_chat_sessions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.length > 0) {
          setSessions(parsed);
          setCurrentSessionId(parsed[0].id);
        } else {
          initDefaultSession();
        }
      } catch (e) {
        console.error('Failed to parse chat history sessions', e);
        initDefaultSession();
      }
    } else {
      initDefaultSession();
    }
    checkHealth();
  }, []);

  // Monitor chat scrolling to dynamically shrink/expand the header navbar
  useEffect(() => {
    const handleScroll = () => {
      if (chatContainerRef.current) {
        setIsChatScrolled(chatContainerRef.current.scrollTop > 20);
      }
    };
    
    // Check initial scroll state
    handleScroll();

    const container = chatContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleScroll, { passive: true });
    }
    return () => {
      if (container) {
        container.removeEventListener('scroll', handleScroll);
      }
    };
  }, [currentSessionId]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsFileParsing(true);
    setFileParseError(null);

    const sizeInKb = (file.size / 1024).toFixed(1);
    const isImage = file.type.startsWith('image/');
    
    let localDataUrl: string | undefined = undefined;
    if (isImage) {
      localDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (event) => resolve(event.target?.result as string);
        reader.readAsDataURL(file);
      });
    }

    try {
      const parseResult = await parseFile(file);
      if (parseResult.success) {
        setAttachedFile({
          name: file.name,
          size: `${sizeInKb} KB`,
          type: file.type,
          dataUrl: localDataUrl,
          extractedText: parseResult.extracted_text
        });
      } else {
        setFileParseError(parseResult.error || "Failed to parse document");
      }
    } catch (err: any) {
      setFileParseError(err.message || "Failed to upload and parse file");
    } finally {
      setIsFileParsing(false);
      e.target.value = '';
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const removeAttachedFile = () => {
    setAttachedFile(null);
  };

  const initDefaultSession = () => {
    const welcomeMsg: UIMessage = {
      id: 'welcome',
      role: 'assistant',
      content: "Hello! I am Aura, your voice-activated AI companion. You can chat with me by typing below or pressing the microphone button to talk. How can I help you today?",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      inputType: 'text'
    };
    const defaultSessionId = Math.random().toString(36).substring(7);
    const defaultSession: ChatSession = {
      id: defaultSessionId,
      title: 'Welcome Chat',
      messages: [welcomeMsg],
      createdAt: new Date().toISOString()
    };
    setSessions([defaultSession]);
    setCurrentSessionId(defaultSessionId);
  };

  // Save chat history to localStorage whenever it changes
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem('aura_chat_sessions', JSON.stringify(sessions));
    } else {
      localStorage.removeItem('aura_chat_sessions');
    }
  }, [sessions]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sessions, currentSessionId, isListening, transcript]);

  // Retrieve messages for current session
  const currentSession = sessions.find(s => s.id === currentSessionId);
  const messages = currentSession ? currentSession.messages : [];

  // Session Actions
  const createNewSession = () => {
    cancelSpeaking();
    const newSessionId = Math.random().toString(36).substring(7);
    const newSession: ChatSession = {
      id: newSessionId,
      title: 'New Chat',
      messages: [],
      createdAt: new Date().toISOString()
    };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newSessionId);
    return newSessionId;
  };

  const selectSession = (id: string) => {
    cancelSpeaking();
    setCurrentSessionId(id);
    setIsMobileOpen(false);
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    cancelSpeaking();
    const updated = sessions.filter(s => s.id !== id);
    setSessions(updated);
    if (currentSessionId === id) {
      if (updated.length > 0) {
        setCurrentSessionId(updated[0].id);
      } else {
        setCurrentSessionId(null);
      }
    }
  };

  const renameSession = (id: string, newTitle: string) => {
    if (!newTitle.trim()) return;
    setSessions(prev => prev.map(s => s.id === id ? { ...s, title: newTitle } : s));
    setEditingSessionId(null);
  };

  const clearAllSessions = () => {
    cancelSpeaking();
    setSessions([]);
    setCurrentSessionId(null);
    localStorage.removeItem('aura_chat_sessions');
  };

  // Main message sending handler
  const handleSendMessage = async (textToSend: string, type: 'voice' | 'text' = 'text') => {
    const trimmedText = textToSend.trim();
    if (!trimmedText && !attachedFile) return;

    // Interrupt any current speech
    cancelSpeaking();

    // Create user message object
    const userMsg: UIMessage = {
      id: Math.random().toString(36).substring(7),
      role: 'user',
      content: trimmedText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      inputType: type,
      attachment: attachedFile ? { ...attachedFile } : undefined
    };

    let targetSessionId = currentSessionId;
    
    // If there is no session at all, create one on-the-fly
    if (!targetSessionId) {
      targetSessionId = Math.random().toString(36).substring(7);
      const newSession: ChatSession = {
        id: targetSessionId,
        title: trimmedText.length > 24 ? trimmedText.substring(0, 24) + '...' : trimmedText,
        messages: [userMsg],
        createdAt: new Date().toISOString()
      };
      setSessions([newSession]);
      setCurrentSessionId(targetSessionId);
    } else {
      // Append user message to existing session
      setSessions(prev => prev.map(s => {
        if (s.id === targetSessionId) {
          const updatedMessages = [...s.messages, userMsg];
          const newTitle = s.title === 'New Chat' || s.title === 'Welcome Chat'
            ? (trimmedText.length > 24 ? trimmedText.substring(0, 24) + '...' : trimmedText)
            : s.title;
          return {
            ...s,
            title: newTitle,
            messages: updatedMessages
          };
        }
        return s;
      }));
    }

    setInput('');
    setAttachedFile(null);
    setIsLoading(true);

    // Format chat history for the backend (excluding the welcome message if present)
    const activeSession = sessions.find(s => s.id === targetSessionId);
    const existingMessages = activeSession ? activeSession.messages : [];
    
    // Construct history for API call
    const apiHistory: ChatMessage[] = [];
    existingMessages.forEach(msg => {
      if (msg.id !== 'welcome') {
        let contentWithAttachment = msg.content;
        if (msg.attachment?.extractedText) {
          contentWithAttachment = `[Document context from uploaded file "${msg.attachment.name}"]:\n${msg.attachment.extractedText}\n\nUser request: ${msg.content || "Analyze this document."}`;
        }
        apiHistory.push({
          role: msg.role,
          content: contentWithAttachment
        });
      }
    });

    // Add user message to history
    let currentContent = trimmedText;
    if (attachedFile?.extractedText) {
      currentContent = `[Document context from uploaded file "${attachedFile.name}"]:\n${attachedFile.extractedText}\n\nUser request: ${trimmedText || "Analyze this document."}`;
    }
    apiHistory.push({
      role: 'user',
      content: currentContent
    });

    // Post to backend API (history sent excludes the current user message which is sent as 'message' param)
    const response = await sendChatMessage(currentContent, apiHistory.slice(0, -1));

    // Create assistant message object
    const assistantMsg: UIMessage = {
      id: Math.random().toString(36).substring(7),
      role: 'assistant',
      content: response.reply,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      inputType: 'text'
    };

    // Add assistant response to session
    setSessions(prev => prev.map(s => {
      if (s.id === targetSessionId) {
        return {
          ...s,
          messages: [...s.messages, assistantMsg]
        };
      }
      return s;
    }));
    
    setIsLoading(false);

    // Trigger Speech Synthesis if not muted
    if (response.success && !isMuted) {
      speak(response.reply);
    }
  };

  sendMessageRef.current = handleSendMessage;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLastUsedInputType('text');
    handleSendMessage(input, 'text');
  };

  const handleMicToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      // If synthesiser is speaking, silence it
      cancelSpeaking();
      startListening();
    }
  };

  const handleExportChat = () => {
    if (messages.length === 0) return;
    const textContent = messages
      .map(msg => `[${msg.timestamp}] ${msg.role === 'user' ? 'User' : 'Aura'}: ${msg.content}`)
      .join('\n\n');
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${currentSession?.title || 'aura_chat'}_log.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Starter templates/prompts
  const samplePrompts = [
    { title: "Explain Relativity", text: "Explain general relativity in one simple sentence." },
    { title: "Fun Fact", text: "Tell me an interesting space fact." },
    { title: "Tongue Twister", text: "Say a difficult tongue twister." },
    { title: "Creative Writing", text: "Write a 3-line poem about artificial intelligence." }
  ];

  // Helper render for Sidebar Content (Reused for Mobile Drawer & Desktop Sidebar)
  const renderSidebarContent = () => (
    <div className="flex flex-col h-full overflow-hidden relative">
      {/* New Chat Button */}
      <div className="p-4 shrink-0">
        <button
          onClick={() => {
            createNewSession();
            setIsMobileOpen(false);
          }}
          className="w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-indigo-600 border border-indigo-500 hover:bg-indigo-500 text-white font-semibold text-sm transition-all shadow-md shadow-indigo-500/10 hover:shadow-indigo-500/25 group"
        >
          <Plus className="w-4.5 h-4.5 transition-transform group-hover:rotate-90" />
          New Chat
        </button>
      </div>

      {/* Chat Sessions History List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 pb-20 space-y-1 scrollbar-thin">
        <div className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider px-3 mb-2">
          Chat History
        </div>
        {sessions.length === 0 ? (
          <div className="text-center py-8 text-zinc-600 text-xs">
            No chats started yet
          </div>
        ) : (
          sessions.map((session) => (
            <div
              key={session.id}
              onClick={() => selectSession(session.id)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer group transition-all text-sm relative ${
                currentSessionId === session.id
                  ? 'bg-zinc-900 border border-zinc-800 text-white font-medium shadow-inner'
                  : 'text-zinc-400 hover:bg-zinc-900/40 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <MessageSquare className={`w-4 h-4 shrink-0 ${currentSessionId === session.id ? 'text-indigo-400' : 'text-zinc-600'}`} />
                
                {editingSessionId === session.id ? (
                  <input
                    type="text"
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    onBlur={() => renameSession(session.id, editingTitle)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') renameSession(session.id, editingTitle);
                      if (e.key === 'Escape') setEditingSessionId(null);
                    }}
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                    className="bg-zinc-800 text-white text-xs px-1.5 py-0.5 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 w-full"
                  />
                ) : (
                  <span className="truncate pr-8">{session.title}</span>
                )}
              </div>

              {/* Action buttons (Rename & Delete) shown on hover */}
              {editingSessionId !== session.id && (
                <div className="absolute right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-gradient-to-l from-zinc-900 via-zinc-900 to-transparent pl-4 h-full pr-1 rounded-r-xl">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingSessionId(session.id);
                      setEditingTitle(session.title);
                    }}
                    className="p-1 text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 rounded transition-colors"
                    title="Rename chat"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => deleteSession(session.id, e)}
                    className="p-1 text-zinc-500 hover:text-rose-400 hover:bg-zinc-800 rounded transition-colors"
                    title="Delete chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Sidebar Footer */}
      {sessions.length > 0 && (
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-zinc-900 bg-zinc-950/95 backdrop-blur-sm z-10 shrink-0">
          <button
            onClick={clearAllSessions}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-850 text-zinc-500 hover:text-rose-400 hover:border-rose-950/40 hover:bg-rose-950/10 text-xs transition-all font-medium"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All History
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className={`relative h-screen flex flex-col bg-zinc-950 text-zinc-50 overflow-hidden font-sans transition-all duration-300 ${
      isChatScrolled ? 'pt-12' : 'pt-16'
    }`}>
      {/* Decorative Glow Background Panels */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-glow-purple -z-10 rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-glow-pink -z-10 rounded-full pointer-events-none" />

      {/* Header bar */}
      <header className={`fixed top-0 left-0 right-0 z-30 flex items-center justify-between px-6 glass-panel border-b border-zinc-800/80 transition-all duration-300 ${
        isChatScrolled ? 'h-12' : 'h-16'
      }`}>
        <div className="flex items-center gap-3">
          {/* Mobile Hamburger toggle */}
          <button
            onClick={() => setIsMobileOpen(true)}
            className="md:hidden p-2 rounded-lg border border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition-colors"
            title="Open Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Desktop Sidebar toggler */}
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="hidden md:block p-2 rounded-lg border border-zinc-800 text-zinc-300 hover:bg-zinc-800 transition-colors"
            title={isSidebarOpen ? "Collapse Sidebar" : "Expand Sidebar"}
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className={`rounded-xl bg-gradient-to-tr from-indigo-600 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 transition-all duration-300 ${
            isChatScrolled ? 'w-8 h-8 rounded-lg' : 'w-10 h-10'
          }`}>
            <Sparkles className={`text-white transition-all duration-300 ${isChatScrolled ? 'w-4 h-4' : 'w-5 h-5'}`} />
          </div>
          <div className="flex flex-col justify-center">
            <h1 className={`font-bold tracking-tight bg-gradient-to-r from-white via-indigo-200 to-pink-300 bg-clip-text text-transparent transition-all duration-300 leading-none ${
              isChatScrolled ? 'text-sm' : 'text-xl'
            }`}>
              AURA
            </h1>
            <p className={`text-zinc-400 font-medium tracking-wide transition-all duration-300 leading-none ${
              isChatScrolled ? 'text-[7px] mt-0.5' : 'text-[10px] mt-1'
            }`}>
              VOICE ASSISTANT
            </p>
          </div>
        </div>

        {/* Backend Status indicator & Controls */}
        <div className="flex items-center gap-4">
          <button 
            onClick={checkHealth}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-zinc-900/80 border border-zinc-800 hover:bg-zinc-800 text-xs transition-colors"
          >
            {backendStatus === 'checking' && (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-zinc-400 animate-spin" />
                <span className="text-zinc-400">Checking API...</span>
              </>
            )}
            {backendStatus === 'connected' && (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-zinc-300">API Connected</span>
              </>
            )}
            {backendStatus === 'disconnected' && (
              <>
                <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                <span className="text-rose-300">API Disconnected</span>
              </>
            )}
          </button>

          {/* Voice Mute/Unmute quick toggle */}
          <button
            onClick={toggleMute}
            className={`p-2 rounded-lg border transition-all ${
              isMuted 
                ? 'bg-rose-950/40 border-rose-800/50 text-rose-400 hover:bg-rose-950/60' 
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
            }`}
            title={isMuted ? "Unmute Voice Responses" : "Mute Voice Responses"}
          >
            {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          {/* Sidebar Toggle */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-lg border transition-all ${
              showSettings 
                ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-500/10' 
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
            }`}
            title="Speech Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Desktop Left Sidebar */}
        {isSidebarOpen && (
          <aside className="w-72 border-r border-zinc-900 bg-zinc-950/40 backdrop-blur-md hidden md:block shrink-0 h-full">
            {renderSidebarContent()}
          </aside>
        )}

        {/* Mobile Left Sidebar Drawer */}
        {isMobileOpen && (
          <div className="fixed inset-0 z-40 bg-black/60 md:hidden backdrop-blur-sm" onClick={() => setIsMobileOpen(false)}>
            <div 
              className="absolute left-0 top-0 bottom-0 w-72 bg-zinc-950 border-r border-zinc-900 flex flex-col h-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-4 flex items-center justify-between border-b border-zinc-900 shrink-0">
                <span className="text-xs font-bold text-zinc-400">Navigation</span>
                <button
                  onClick={() => setIsMobileOpen(false)}
                  className="p-1.5 rounded-lg border border-zinc-800 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderSidebarContent()}
            </div>
          </div>
        )}

        {/* Chat window viewport */}
        <main className="flex-1 flex flex-col justify-between overflow-hidden bg-zinc-950/10">
          
          {/* Chat Workspace Navbar */}
          <div className="px-6 py-3 border-b border-zinc-900 bg-zinc-950/30 backdrop-blur-md flex items-center justify-between shrink-0 z-10">
            {/* Left: Status and active title */}
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center">
                <span className="absolute w-2 h-2 rounded-full bg-emerald-500 animate-ping opacity-75" />
                <span className="relative w-2 h-2 rounded-full bg-emerald-500" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-zinc-150 tracking-wide truncate max-w-[150px] sm:max-w-[250px]">
                  {currentSession ? currentSession.title : 'New Session'}
                </span>
                <span className="text-[9px] text-zinc-500 font-semibold tracking-wider uppercase">Voice Chat Active</span>
              </div>
            </div>

            {/* Center: Interactive Tabs */}
            <div className="hidden sm:flex items-center gap-1.5 bg-zinc-900/50 p-0.5 rounded-xl border border-zinc-800/30">
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-800 text-indigo-400 shadow-sm border border-zinc-700/30">
                <MessageSquare className="w-3.5 h-3.5" />
                Chat Room
              </span>
              <button 
                onClick={handleMicToggle}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  isListening 
                    ? 'bg-rose-950/40 text-rose-400 border border-rose-900/30 animate-pulse' 
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30'
                }`}
                title="Toggle Voice Input"
              >
                <Mic className="w-3.5 h-3.5" />
                Voice Live
              </button>
            </div>

            {/* Right: Active Model and Share/Export */}
            <div className="flex items-center gap-2.5">
              {/* LLM Model indicator */}
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-900/80 border border-zinc-800/60 text-[10px] font-semibold text-indigo-400">
                <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                <span className="hidden xs:inline">llama-3.3-70b</span>
              </div>

              {/* Export chat icon button */}
              <button
                onClick={handleExportChat}
                disabled={messages.length === 0}
                className="p-1.5 rounded-lg border border-zinc-850 text-zinc-400 hover:text-white hover:bg-zinc-900/80 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                title={messages.length === 0 ? "No messages to export" : "Export Conversation Log"}
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable messages container */}
          <div 
            ref={chatContainerRef}
            className="flex-1 overflow-y-auto px-4 py-6 md:px-8 space-y-6"
          >
            {/* Center the chat column */}
            <div className="max-w-3xl mx-auto w-full space-y-6">
              {messages.length === 0 && (
                <div className="py-8 md:py-16 text-center space-y-8 animate-fade-in">
                  <div className="inline-flex items-center justify-center p-4 bg-zinc-900/60 border border-zinc-850 rounded-3xl mb-2">
                    <Cpu className="w-12 h-12 text-indigo-400" />
                  </div>
                  <div className="space-y-3">
                    <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                      How can I help you today?
                    </h2>
                    <p className="text-zinc-400 text-sm md:text-base max-w-md mx-auto leading-relaxed">
                      Aura merges real-time Speech Recognition and Speech Synthesis with Groq's high-speed completion models.
                    </p>
                  </div>

                  {/* Templates Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl mx-auto pt-4 text-left">
                    {samplePrompts.map((prompt, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setInput(prompt.text);
                          handleSendMessage(prompt.text, 'text');
                        }}
                        className="p-4 rounded-xl bg-zinc-900/40 border border-zinc-900 hover:bg-zinc-900/80 hover:border-zinc-850 text-left transition-all group duration-200"
                      >
                        <h3 className="text-xs font-semibold text-indigo-400 mb-1 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          {prompt.title}
                        </h3>
                        <p className="text-sm text-zinc-300 line-clamp-2 group-hover:text-white">
                          "{prompt.text}"
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Render message speech list */}
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} w-full animate-fade-in`}
                >
                  <div className={`flex gap-3 max-w-[85%] sm:max-w-[75%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                    {/* Avatar bubble */}
                    <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-xs font-bold ${
                      msg.role === 'user' 
                        ? 'bg-indigo-600 text-white' 
                        : 'bg-gradient-to-tr from-zinc-800 to-zinc-700 text-zinc-200'
                    }`}>
                      {msg.role === 'user' ? <User className="w-4 h-4" /> : 'A'}
                    </div>

                    {/* Message bubble */}
                    <div className="space-y-1">
                      <div className={`p-4 rounded-2xl relative shadow-md ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white rounded-tr-none'
                          : 'glass-panel text-zinc-100 rounded-tl-none'
                      }`}>
                        {msg.content && (
                          <p className="text-sm md:text-base leading-relaxed whitespace-pre-wrap">
                            {msg.content}
                          </p>
                        )}

                        {msg.attachment && (
                          <div className={`p-2 rounded-xl flex items-center gap-2.5 max-w-sm border text-left ${
                            msg.role === 'user'
                              ? 'bg-indigo-700/60 border-indigo-500/30 text-white'
                              : 'bg-zinc-900/60 border-zinc-800/80 text-zinc-300'
                          } ${msg.content ? 'mt-2.5' : ''}`}>
                            {msg.attachment.dataUrl ? (
                              <img
                                src={msg.attachment.dataUrl}
                                alt={msg.attachment.name}
                                className="w-12 h-12 object-cover rounded-lg border border-zinc-800 bg-zinc-950"
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-zinc-950 flex items-center justify-center border border-zinc-850 text-zinc-400 shrink-0">
                                <FileText className="w-6 h-6 text-indigo-400" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold truncate">{msg.attachment.name}</p>
                              <p className="text-[10px] text-zinc-400 mt-0.5">{msg.attachment.size}</p>
                            </div>
                          </div>
                        )}

                        {/* Display Speech animations when active */}
                        {msg.role === 'assistant' && isSpeaking && messages[messages.length-1].id === msg.id && (
                          <div className="mt-3 flex items-center gap-1 bg-indigo-950/40 border border-indigo-900/50 px-2 py-1.5 rounded-lg w-max animate-speaking">
                            <span className="text-[10px] font-semibold text-indigo-300">Speaking Output</span>
                            <div className="flex gap-0.5 items-end h-3 px-1">
                              <span className="w-0.5 bg-indigo-400 rounded-full animate-wave-1" style={{height:'30%'}}></span>
                              <span className="w-0.5 bg-indigo-400 rounded-full animate-wave-2" style={{height:'60%'}}></span>
                              <span className="w-0.5 bg-indigo-400 rounded-full animate-wave-3" style={{height:'40%'}}></span>
                              <span className="w-0.5 bg-indigo-400 rounded-full animate-wave-4" style={{height:'80%'}}></span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Metadata detail line */}
                      <div className={`flex items-center gap-2 text-[10px] text-zinc-500 px-1 ${
                        msg.role === 'user' ? 'justify-end' : 'justify-start'
                      }`}>
                        <span>{msg.timestamp}</span>
                        {msg.inputType && (
                          <>
                            <span>•</span>
                            <span className="capitalize">{msg.inputType} input</span>
                          </>
                        )}
                        {msg.role === 'assistant' && (
                          <>
                            <span>•</span>
                            <button 
                              onClick={() => speak(msg.content)} 
                              className="text-indigo-400 hover:text-indigo-300 transition-colors font-semibold"
                            >
                              Speak again
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {/* Loading / Writing State indicator */}
              {isLoading && (
                <div className="flex justify-start w-full animate-pulse">
                  <div className="flex gap-3 max-w-[70%]">
                    <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-450">
                      A
                    </div>
                    <div className="space-y-1">
                      <div className="p-4 rounded-2xl rounded-tl-none glass-panel text-zinc-400">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                          <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                          <span className="text-xs text-zinc-400 ml-1">Thinking...</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Live speech recognition preview panel */}
              {isListening && transcript && (
                <div className="flex justify-end w-full">
                  <div className="flex gap-3 max-w-[70%] flex-row-reverse">
                    <div className="w-8 h-8 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs font-bold animate-pulse">
                      <Mic className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <div className="p-4 rounded-2xl rounded-tr-none bg-rose-950/40 border border-rose-900/50 text-rose-200">
                        <div className="flex items-center gap-2 mb-1.5 text-[10px] font-semibold text-rose-400 uppercase tracking-wider">
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                          Listening Live
                        </div>
                        <p className="text-sm italic opacity-90">"{transcript}..."</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Errors display banner */}
          {(recognitionError || (backendStatus === 'disconnected')) && (
            <div className="px-6 py-2 bg-rose-950/40 border-y border-rose-900/50 text-xs text-rose-400 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 max-w-3xl mx-auto w-full">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {recognitionError 
                    ? `Speech Recognition Error: ${recognitionError}` 
                    : "Cannot reach backend. Make sure the FastAPI application is running."}
                </span>
                <button 
                  onClick={checkHealth} 
                  className="text-rose-300 hover:text-white font-bold underline ml-auto"
                >
                  Retry Connect
                </button>
              </div>
            </div>
          )}

          {/* Form input controls footer */}
          <footer className="p-4 md:p-6 border-t border-zinc-900 glass-panel shrink-0">
            <div className="max-w-3xl mx-auto w-full">
              
              {/* Live voice sentence transcript banner */}
              {isListening && (
                <div className="mb-3 px-4 py-2.5 rounded-xl bg-indigo-950/40 border border-indigo-900/40 text-indigo-200 text-xs flex items-center gap-2.5 animate-pulse transition-all">
                  <div className="w-2 h-2 rounded-full bg-indigo-400 animate-ping shrink-0" />
                  <span className="font-semibold text-indigo-300 shrink-0">Live Voice Input:</span>
                  <span className="italic truncate">"{input || 'Listening for speech...'}"</span>
                </div>
              )}

              {/* File Attachment preview banner */}
              {(attachedFile || isFileParsing || fileParseError) && (
                <div className="mb-3 px-4 py-2 bg-zinc-900/80 border border-zinc-800/80 rounded-xl text-zinc-300 text-xs flex items-center justify-between animate-slide-up transition-all">
                  {isFileParsing ? (
                    <div className="flex items-center gap-2.5">
                      <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin shrink-0" />
                      <span className="text-zinc-400 font-medium animate-pulse">Reading and analyzing document contents...</span>
                    </div>
                  ) : fileParseError ? (
                    <div className="flex items-center gap-2 text-rose-400">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span className="font-medium">{fileParseError}</span>
                    </div>
                  ) : attachedFile ? (
                    <div className="flex items-center gap-2.5 min-w-0">
                      {attachedFile.dataUrl ? (
                        <img 
                          src={attachedFile.dataUrl} 
                          alt="Attached preview" 
                          className="w-10 h-10 object-cover rounded-lg border border-zinc-800 bg-zinc-950"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center text-zinc-400 shrink-0">
                          <FileText className="w-5 h-5 text-indigo-400" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-200 truncate">{attachedFile.name}</p>
                        <p className="text-[10px] text-zinc-500 mt-0.5">{attachedFile.size}</p>
                      </div>
                    </div>
                  ) : null}
                  {!isFileParsing && (
                    <button
                      type="button"
                      onClick={() => {
                        removeAttachedFile();
                        setFileParseError(null);
                      }}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 transition-all ml-4"
                      title="Remove attachment"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="w-full">
                {/* Unified Search/Input Box */}
                <div className="relative flex items-center bg-zinc-900/60 border border-zinc-800/80 rounded-2xl focus-within:ring-2 focus-within:ring-indigo-500/80 focus-within:border-transparent focus-within:bg-zinc-900/90 transition-all w-full">
                  
                  {/* Left Search Icon */}
                  <Search className="w-5 h-5 text-zinc-500 absolute left-4 pointer-events-none" />

                  {/* Left File Attachment Button */}
                  <button
                    type="button"
                    onClick={triggerFileInput}
                    className="p-2 rounded-xl text-zinc-400 hover:text-indigo-400 hover:bg-zinc-800/60 transition-all absolute left-10"
                    title="Attach document, image, or PDF"
                    disabled={isLoading || isFileParsing}
                  >
                    <Paperclip className="w-4.5 h-4.5" />
                  </button>
                  
                  {/* Hidden File Input */}
                  <input 
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    accept="image/*,.pdf,.doc,.docx,.txt,.csv,.xls,.xlsx"
                  />

                  {/* Text Input Area */}
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      isFileParsing
                        ? "Reading attached file..."
                        : isListening 
                        ? "Listening... Speak clearly..." 
                        : "Type a message here or use the mic..."
                    }
                    disabled={isLoading || isFileParsing}
                    className="w-full bg-transparent pl-[76px] pr-24 py-3.5 border-none outline-none focus:ring-0 focus:outline-none text-sm text-zinc-100 placeholder-zinc-500 disabled:opacity-50"
                  />

                  {/* Right Control Group (Mic + Send) */}
                  <div className="absolute right-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleMicToggle}
                      className={`p-2 rounded-xl transition-all relative flex items-center justify-center ${
                        !isRecognitionSupported
                          ? 'text-zinc-650 cursor-not-allowed opacity-40'
                          : isListening
                          ? 'bg-rose-600/20 text-rose-400 hover:bg-rose-600/30 border border-rose-500/30 animate-pulse'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
                      }`}
                      disabled={!isRecognitionSupported || isLoading || isFileParsing}
                      title={
                        !isRecognitionSupported 
                          ? "Speech Recognition not supported" 
                          : isListening 
                          ? "Stop Recording" 
                          : "Start Voice Recording"
                      }
                    >
                      {isListening ? <MicOff className="w-4.5 h-4.5" /> : <Mic className="w-4.5 h-4.5" />}
                    </button>

                    {/* Send button */}
                    <button
                      type="submit"
                      disabled={(!input.trim() && !attachedFile) || isLoading || isFileParsing}
                      className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800/60 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-all"
                      title="Send Message"
                    >
                      <Send className="w-4.5 h-4.5" />
                    </button>
                  </div>
                </div>
              </form>
              <p className="text-[10px] text-center text-zinc-600 mt-2.5 flex items-center justify-center gap-1">
                <Info className="w-3 h-3" />
                Web Speech API relies on browser compatibility. Recommend using Google Chrome or Edge.
              </p>
            </div>
          </footer>
        </main>

        {/* Sidebar settings configuration */}
        {showSettings && (
          <aside className="w-80 border-l border-zinc-900 bg-zinc-950/40 backdrop-blur-md p-6 overflow-y-auto hidden lg:block animate-slide-in shrink-0">
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
                  <Sliders className="w-4 h-4" /> Settings Panel
                </h2>
              </div>

              <hr className="border-zinc-900" />

              {/* TTS Voice output configuration */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xs font-bold text-zinc-300">Voice Output Status</h3>
                  <button 
                    onClick={toggleMute}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                      isMuted 
                        ? 'bg-rose-950/40 border-rose-800 text-rose-400' 
                        : 'bg-emerald-950/40 border-emerald-800 text-emerald-400'
                    }`}
                  >
                    {isMuted ? 'Muted' : 'Speaking Enabled'}
                  </button>
                </div>

                {!isSynthesisSupported && (
                  <p className="text-[10px] text-rose-400 italic">
                    Speech synthesis not supported in this browser.
                  </p>
                )}

                {isSynthesisSupported && (
                  <>
                    {/* Voice selector */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold text-zinc-400">Select Voice Model</label>
                      <select
                        value={selectedVoice || ''}
                        onChange={(e) => setSelectedVoice(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-1.5 px-2.5 text-xs text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                      >
                        {voices.map((v, idx) => (
                          <option key={idx} value={v.name}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Speed slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Speed (Rate)</span>
                        <span>{rate}x</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="2"
                        step="0.1"
                        value={rate}
                        onChange={(e) => setRate(parseFloat(e.target.value))}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                    </div>

                    {/* Pitch slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Pitch Tone</span>
                        <span>{pitch}</span>
                      </div>
                      <input
                        type="range"
                        min="0.5"
                        max="1.5"
                        step="0.1"
                        value={pitch}
                        onChange={(e) => setPitch(parseFloat(e.target.value))}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                    </div>

                    {/* Volume slider */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span className="flex items-center gap-1"><Volume className="w-3.5 h-3.5" /> Volume</span>
                        <span>{Math.round(volume * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={volume}
                        onChange={(e) => setVolume(parseFloat(e.target.value))}
                        className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                      />
                    </div>
                  </>
                )}
              </div>

              <hr className="border-zinc-900" />

              {/* Developer specifications detail */}
              <div className="p-4 rounded-xl bg-zinc-900/50 border border-zinc-850 space-y-2">
                <h4 className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-indigo-400" /> Stack Specifications
                </h4>
                <ul className="text-[10px] text-zinc-400 space-y-1 list-disc list-inside">
                  <li>Frontend: Next.js 16 (App router)</li>
                  <li>Client Speech: Web Speech API</li>
                  <li>Backend: FastAPI (Uvicorn)</li>
                  <li>AI Reasoning: Groq API</li>
                  <li>Model: llama-3.3-70b-versatile</li>
                </ul>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Settings Modal Drawer (Mobile/Tablet fallback or when sidebar is hidden) */}
      {showSettings && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden backdrop-blur-sm" onClick={() => setShowSettings(false)}>
          <div 
            className="absolute right-0 top-0 bottom-0 w-80 bg-zinc-950 p-6 border-l border-zinc-900 space-y-6 flex flex-col h-full overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
                <Sliders className="w-4 h-4" /> Settings Panel
              </h2>
              <button 
                onClick={() => setShowSettings(false)}
                className="p-1.5 rounded-lg border border-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <hr className="border-zinc-900" />

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-bold text-zinc-300">Voice Output Status</h3>
                <button 
                  onClick={toggleMute}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                    isMuted 
                      ? 'bg-rose-950/40 border-rose-800 text-rose-400' 
                      : 'bg-emerald-950/40 border-emerald-800 text-emerald-400'
                  }`}
                >
                  {isMuted ? 'Muted' : 'Speaking Enabled'}
                </button>
              </div>

              {isSynthesisSupported ? (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-zinc-400">Select Voice Model</label>
                    <select
                      value={selectedVoice || ''}
                      onChange={(e) => setSelectedVoice(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-1.5 px-2.5 text-xs text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      {voices.map((v, idx) => (
                        <option key={idx} value={v.name}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-zinc-400">
                      <span>Speed (Rate)</span>
                      <span>{rate}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="2"
                      step="0.1"
                      value={rate}
                      onChange={(e) => setRate(parseFloat(e.target.value))}
                      className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-zinc-400">
                      <span>Pitch Tone</span>
                      <span>{pitch}</span>
                    </div>
                    <input
                      type="range"
                      min="0.5"
                      max="1.5"
                      step="0.1"
                      value={pitch}
                      onChange={(e) => setPitch(parseFloat(e.target.value))}
                      className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] text-zinc-400">
                      <span className="flex items-center gap-1"><Volume className="w-3.5 h-3.5" /> Volume</span>
                      <span>{Math.round(volume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={volume}
                      onChange={(e) => setVolume(parseFloat(e.target.value))}
                      className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>
                </>
              ) : (
                <p className="text-[10px] text-rose-400 italic">Speech synthesis not supported.</p>
              )}
            </div>

            <hr className="border-zinc-900" />
            <button 
              onClick={() => setShowSettings(false)}
              className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold hover:bg-zinc-800 transition-colors mt-auto"
            >
              Close settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
