import { useState, useEffect, useRef, useCallback } from 'react';

interface UseSpeechRecognitionProps {
  onResult?: (result: string) => void;
  onEnd?: (finalResult: string) => void;
  lang?: string;
}

export const useSpeechRecognition = ({
  onResult,
  onEnd,
  lang = 'en-US',
}: UseSpeechRecognitionProps = {}) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(false);

  const recognitionRef = useRef<any>(null);
  const transcriptRef = useRef('');
  const startingTimeoutRef = useRef<any>(null);
  
  // Refs to maintain exact state sync and prevent duplicate starts
  const isStartedRef = useRef(false);
  const isListeningRef = useRef(false);

  // Keep references to the latest callbacks to avoid breaking the recognition instance on re-renders
  const onResultRef = useRef(onResult);
  const onEndRef = useRef(onEnd);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    // Check support for browser Web Speech Recognition
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      setIsSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = true; // Set to true to let the user speak continuously
      recognition.interimResults = true;
      recognition.lang = lang;

      recognition.onstart = () => {
        if (startingTimeoutRef.current) {
          clearTimeout(startingTimeoutRef.current);
          startingTimeoutRef.current = null;
        }
        isListeningRef.current = true;
        setIsListening(true);
        setError(null);
        setTranscript('');
        transcriptRef.current = '';
      };

      recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = 0; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        const currentResult = finalTranscript + interimTranscript;
        setTranscript(currentResult);
        transcriptRef.current = currentResult;

        if (onResultRef.current) {
          onResultRef.current(currentResult);
        }
      };

      recognition.onerror = (event: any) => {
        if (startingTimeoutRef.current) {
          clearTimeout(startingTimeoutRef.current);
          startingTimeoutRef.current = null;
        }
        isStartedRef.current = false;
        isListeningRef.current = false;
        
        // Log all speech recognition issues as warnings so they don't trigger full-screen Next.js overlays
        if (event.error !== 'aborted' && event.error !== 'no-speech') {
          console.warn('Speech Recognition Error event:', event.error);
          
          if (event.error === 'not-allowed') {
            setError('Microphone access denied. Please click the camera/microphone icon in your URL bar and allow access.');
          } else if (event.error === 'service-not-allowed') {
            setError('Speech recognition service not allowed by browser/OS policies.');
          } else if (event.error === 'network') {
            setError('Speech recognition network error. The browser requires an active connection to cloud transcription services. Please check your internet connection.');
          } else {
            setError(`Speech Recognition Error: ${event.error}`);
          }
        }
        
        setIsListening(false);
      };

      recognition.onend = () => {
        if (startingTimeoutRef.current) {
          clearTimeout(startingTimeoutRef.current);
          startingTimeoutRef.current = null;
        }
        isStartedRef.current = false;
        isListeningRef.current = false;
        setIsListening(false);
        
        if (onEndRef.current) {
          onEndRef.current(transcriptRef.current);
        }
      };

      recognitionRef.current = recognition;
    } else {
      setIsSupported(false);
    }

    return () => {
      if (startingTimeoutRef.current) {
        clearTimeout(startingTimeoutRef.current);
      }
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
    };
  }, [lang]); // Only recreate when language settings change, not when callbacks change!

  const startListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) {
      setError('Speech recognition is not supported in this browser.');
      return;
    }

    if (isStartedRef.current || isListeningRef.current) {
      console.warn('Speech recognition is already starting or active.');
      return;
    }

    try {
      isStartedRef.current = true;
      setError(null);

      // Start a 4-second timeout to verify if recording actually triggers
      if (startingTimeoutRef.current) clearTimeout(startingTimeoutRef.current);
      startingTimeoutRef.current = setTimeout(() => {
        if (!isListeningRef.current) {
          console.warn('Speech recognition start timed out. Possibly waiting for permission.');
          if (recognitionRef.current) {
            recognitionRef.current.abort();
          }
          setError('Microphone permission required. Please check your browser URL bar for the microphone permission prompt and click "Allow".');
          isStartedRef.current = false;
          setIsListening(false);
        }
      }, 4000);

      recognitionRef.current.start();
    } catch (e: any) {
      console.error('Failed to start speech recognition:', e);
      setError('Failed to start speech recognition: ' + e.message);
      isStartedRef.current = false;
      if (startingTimeoutRef.current) {
        clearTimeout(startingTimeoutRef.current);
        startingTimeoutRef.current = null;
      }
    }
  }, [isSupported]);

  const stopListening = useCallback(() => {
    isStartedRef.current = false;
    if (startingTimeoutRef.current) {
      clearTimeout(startingTimeoutRef.current);
      startingTimeoutRef.current = null;
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    transcriptRef.current = '';
  }, []);

  return {
    isListening,
    transcript,
    error,
    isSupported,
    startListening,
    stopListening,
    resetTranscript,
  };
};
