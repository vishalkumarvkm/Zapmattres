'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, X, Volume2, VolumeX, AlertCircle, Sparkles, CheckCircle2, PackageCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI, Modality } from '@google/genai';
import { LIRA_PERSONA, LIRA_FUNCTION_DECLARATIONS } from '@/lib/lira-persona';
import { executeLiraTool } from '@/lib/lira-tools-executor';
import { useWakeLock } from '@/hooks/useWakeLock';

export type VoiceState = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

interface VoiceAssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const GEMINI_LIVE_MODEL = 'gemini-3.1-flash-live-preview';
const OUTPUT_SAMPLE_RATE = 24000;
const INPUT_SAMPLE_RATE = 16000;

export default function VoiceAssistantPanel({ isOpen, onClose }: VoiceAssistantPanelProps) {
  const [state, setState] = useState<VoiceState>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [transcript, setTranscript] = useState<string>('Say "Hi Lira, help me choose a mattress in Gurugram"');
  const [lastUserSpeech, setLastUserSpeech] = useState<string>('');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [activeRecommendation, setActiveRecommendation] = useState<any[] | null>(null);
  const [activeDeliveryStatus, setActiveDeliveryStatus] = useState<any | null>(null);
  const [activeOrderInfo, setActiveOrderInfo] = useState<any | null>(null);

  // Keep screen awake during voice call
  const { requestWakeLock, releaseWakeLock } = useWakeLock();

  useEffect(() => {
    if (isOpen) {
      requestWakeLock();
    } else {
      releaseWakeLock();
    }
    return () => {
      releaseWakeLock();
    };
  }, [isOpen, requestWakeLock, releaseWakeLock]);

  // Audio Context and Stream references
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<any>(null);
  const scheduledEndRef = useRef<number>(0);
  const silenceInactivityTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Real-time audio amplitude for waveform syncing (0.0 to 1.0)
  const [audioVolume, setAudioVolume] = useState<number>(0);

  // Canvas waveform reference
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameId = useRef<number | null>(null);

  // Trigger haptic vibration if supported
  const triggerHaptic = (duration = 15) => {
    if (typeof window !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(duration);
      } catch {}
    }
  };

  const ensurePlaybackCtx = async () => {
    if (!playbackCtxRef.current) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      playbackCtxRef.current = new AudioCtx({
        sampleRate: OUTPUT_SAMPLE_RATE,
      });
    }
    if (playbackCtxRef.current.state === 'suspended') {
      await playbackCtxRef.current.resume();
    }
    return playbackCtxRef.current;
  };

  const scheduleAudioChunk = useCallback(
    async (base64Data: string) => {
      if (isMuted) return;
      try {
        const ctx = await ensurePlaybackCtx();
        const binary = atob(base64Data);
        const bytes = Uint8Array.from({ length: binary.length }, (_, i) => binary.charCodeAt(i));
        const pcm16 = new Int16Array(bytes.buffer);
        const float32 = Float32Array.from(pcm16, (s) => s / 32768.0);

        // Calculate audio RMS energy for visual wave reaction
        let sum = 0;
        for (let i = 0; i < float32.length; i++) {
          sum += float32[i] * float32[i];
        }
        const rms = Math.sqrt(sum / float32.length);

        setAudioVolume(Math.min(1.0, rms * 4.5));
        setTimeout(() => setAudioVolume(0), (float32.length / OUTPUT_SAMPLE_RATE) * 1000);

        const buffer = ctx.createBuffer(1, float32.length, OUTPUT_SAMPLE_RATE);
        buffer.getChannelData(0).set(float32);

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);

        const now = ctx.currentTime;
        const startTime = Math.max(now, scheduledEndRef.current);
        source.start(startTime);
        scheduledEndRef.current = startTime + buffer.duration;
      } catch (e) {
        console.error('[Lira Voice] Error playing audio chunk:', e);
      }
    },
    [isMuted]
  );

  const clearAudio = useCallback(() => {
    scheduledEndRef.current = 0;
    if (playbackCtxRef.current) {
      try {
        playbackCtxRef.current.close().catch(() => {});
      } catch {}
      playbackCtxRef.current = null;
    }
    setAudioVolume(0);
  }, []);

  const teardown = useCallback(
    (preserveError = false) => {
      clearAudio();
      setActiveOrderInfo(null);
      setActiveRecommendation(null);
      setActiveDeliveryStatus(null);
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
      }
      if (sessionRef.current) {
        try {
          sessionRef.current.close();
        } catch {}
        sessionRef.current = null;
      }
      if (silenceInactivityTimerRef.current) {
        clearTimeout(silenceInactivityTimerRef.current);
        silenceInactivityTimerRef.current = null;
      }
      if (!preserveError) {
        setState('idle');
      }
      setAudioVolume(0);
    },
    [clearAudio]
  );

  const resetSilenceTimer = useCallback(() => {
    if (silenceInactivityTimerRef.current) {
      clearTimeout(silenceInactivityTimerRef.current);
    }
    // 45-second silence auto-close timer
    silenceInactivityTimerRef.current = setTimeout(() => {
      console.log('[Lira Voice] Session closed due to 45 seconds of inactivity.');
      onClose();
    }, 45000);
  }, [onClose]);

  const startAudioProcessing = () => {
    const stream = micStreamRef.current;
    if (!stream) return;

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const micCtx = new AudioCtx({ sampleRate: INPUT_SAMPLE_RATE });
      const source = micCtx.createMediaStreamSource(stream);
      const processor = micCtx.createScriptProcessor(1024, 1, 1);

      source.connect(processor);
      processor.connect(micCtx.destination);

      processor.onaudioprocess = (e) => {
        if (!sessionRef.current) return;
        const inputData = e.inputBuffer.getChannelData(0);
        const pcm16 = new Int16Array(inputData.length);

        let sum = 0;
        for (let i = 0; i < inputData.length; i++) {
          pcm16[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7fff;
          sum += inputData[i] * inputData[i];
        }

        const rms = Math.sqrt(sum / inputData.length);
        if (state === 'listening') {
          setAudioVolume(Math.min(1.0, rms * 5.0));
        }

        const u8 = new Uint8Array(pcm16.buffer);
        let binary = '';
        for (let i = 0; i < u8.length; i++) {
          binary += String.fromCharCode(u8[i]);
        }
        const base64 = btoa(binary);

        try {
          sessionRef.current.sendRealtimeInput({
            audio: { data: base64, mimeType: `audio/pcm;rate=${INPUT_SAMPLE_RATE}` },
          });
        } catch {}
      };
    } catch (err) {
      console.error('[Lira Voice] Failed to initialize microphone processor:', err);
    }
  };

  const startConnection = useCallback(async () => {
    setState('connecting');
    setConnectionError(null);
    setTranscript('Connecting to Lira...');

    try {
      // 1. Acquire mic stream
      if (!micStreamRef.current) {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        micStreamRef.current = stream;

        stream.getAudioTracks().forEach((track) => {
          track.onended = () => {
            console.warn('[Lira Voice] Microphone track revoked.');
            setState('error');
            setConnectionError('Microphone permission was revoked.');
            teardown(true);
          };
        });
      }

      await ensurePlaybackCtx();

      // 2. Fetch Gemini Ephemeral Token or local API Key
      let tokenOrKey = '';
      try {
        const tokenRes = await fetch('/api/voice/token', { method: 'POST' });
        if (tokenRes.ok) {
          const json = await tokenRes.json();
          tokenOrKey = json.token || json.apiKey || '';
        }
      } catch (err) {
        console.warn('[Lira Voice] Error fetching ephemeral token:', err);
      }

      if (!tokenOrKey) {
        tokenOrKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || '';
      }

      if (!tokenOrKey) {
        throw new Error('Gemini API Key or Token is not configured. Please check .env.local.');
      }

      // 3. Pre-load live database catalog inventory into system prompt
      let liveCatalogPrompt = '';
      try {
        const catRes = await fetch('/api/catalog');
        if (catRes.ok) {
          const catJson = await catRes.json();
          const pList = (catJson.products || []).map(
            (p: any) => {
              const prices = (p.variants || []).map((v: any) => v.selling_price).filter(Boolean);
              const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
              const sizes = (p.variants || []).map((v: any) => v.size_label).join('/');
              return `- ${p.product_name} (${p.category}, Firmness: ${p.firmness}, Starts at ₹${minPrice.toLocaleString('en-IN')}, Warranty: ${p.warranty_years || 10}yr, Sizes: ${sizes})`;
            }
          );
          if (pList.length > 0) {
            liveCatalogPrompt = `\n\n## LIVE DATABASE CATALOG INVENTORY (PRE-LOADED FROM MONGODB)\n${pList.join('\n')}\n`;
          }
        }
      } catch (e) {
        console.warn('[Lira Voice] Could not preload catalog for system prompt:', e);
      }

      // 4. Connect to Google Gemini Live API
      const ai = new GoogleGenAI({
        apiKey: tokenOrKey,
        httpOptions: { apiVersion: 'v1alpha' } as any,
      });

      const sessionPromise = ai.live.connect({
        model: GEMINI_LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } }, // Bright, energetic, youthful female voice ideal for teenage persona
          },
          systemInstruction: {
            parts: [{ text: LIRA_PERSONA + liveCatalogPrompt }],
          },
          tools: [
            {
              functionDeclarations: LIRA_FUNCTION_DECLARATIONS,
            } as any,
          ],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setState('listening');
            resetSilenceTimer();
            sessionPromise.then((session) => {
              sessionRef.current = session;

              // Send initial welcome greeting trigger with lively teenage girl Indian English phrasing
              try {
                session.sendClientContent({
                  turns: [
                    {
                      role: 'user',
                      parts: [
                        {
                          text: 'Customer has opened the Zapmattress voice advisor. In the bright, energetic, cheerful voice of a teenage girl with a natural Indian English accent and a warm smile, speak your opening greeting: "Hey there! I\'m Lira from Zapmattress in Gurugram! Thanks for reaching out. We deliver mattresses same-day right to your doorstep across Gurugram. Who are we shopping for today, and what size are you looking for?"',
                        },
                      ],
                    },
                  ],
                  turnComplete: true,
                });
              } catch (e) {
                console.error('[Lira Voice] Failed to send initial welcome prompt:', e);
              }

              startAudioProcessing();
            });
          },

          onmessage: async (msg: any) => {
            // Reset silence timeout on active interaction
            if (
              msg.toolCall ||
              msg.serverContent?.modelTurn ||
              msg.serverContent?.outputTranscription ||
              msg.serverContent?.interrupted ||
              msg.serverContent?.inputTranscription
            ) {
              resetSilenceTimer();
            }

            // Handle Tool Calls (Function Calling)
            if (msg.toolCall?.functionCalls) {
              const calls = msg.toolCall.functionCalls;
              for (const call of calls) {
                console.log('[Lira Voice] Tool Call received:', call.name, call.args);
                const result = await executeLiraTool(call.name, call.args || {});

                // Update UI state with recommendations, orders, or delivery check data if present
                if (
                  (call.name === 'get_catalog' ||
                    call.name === 'recommendMattress' ||
                    call.name === 'list_all_mattresses' ||
                    call.name === 'listAllMattresses' ||
                    call.name === 'get_mattress_details') &&
                  result.data
                ) {
                  setActiveRecommendation(result.data);
                } else if (
                  (call.name === 'check_delivery_availability' ||
                    call.name === 'checkDeliveryAvailability') &&
                  result.data
                ) {
                  setActiveDeliveryStatus(result.data);
                } else if (
                  (call.name === 'track_order' ||
                    call.name === 'check_order_status' ||
                    call.name === 'checkOrderStatus') &&
                  result.data
                ) {
                  setActiveOrderInfo(result.data);
                }

                // Send tool execution response back to Gemini session
                sessionPromise.then((session) => {
                  try {
                    session.sendToolResponse({
                      functionResponses: [
                        {
                          id: call.id,
                          name: call.name,
                          response: {
                            success: result.success,
                            message: result.message,
                            data: result.data || null,
                          },
                        },
                      ],
                    });
                  } catch (e) {
                    console.error('[Lira Voice] Failed to send tool response:', e);
                  }
                });
              }
            }

            // Play incoming model speech audio
            const audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audio) {
              setState('speaking');
              scheduleAudioChunk(audio);
            }

            // Handle real-time speech interruption
            if (msg.serverContent?.interrupted) {
              clearAudio();
              setState('listening');
              setTranscript('');
            }

            // Live user speech transcription
            const userSpeech =
              msg.serverContent?.inputTranscription?.text ||
              msg.serverContent?.inputTranscription?.parts?.[0]?.text;
            if (userSpeech) {
              setLastUserSpeech(userSpeech);
              setTranscript('');
            }

            // Live AI speech transcription
            const aiSpeech =
              msg.serverContent?.outputTranscription?.text ||
              msg.serverContent?.modelTurn?.parts?.[0]?.text ||
              msg.serverContent?.modelTurn?.parts?.find((p: any) => p.text)?.text;
            if (aiSpeech) {
              setTranscript((prev) => {
                if (prev === 'Connecting to Lira...' || prev.startsWith('Say "') || prev === 'Listening...') {
                  return aiSpeech;
                }
                return prev + aiSpeech;
              });
            }

            // Return to listening state when AI completes spoken turn
            if (msg.serverContent?.turnComplete) {
              setState('listening');
              setAudioVolume(0);
            }
          },

          onerror: (err: any) => {
            console.error('[Lira Voice] Live API error:', err);
            setState('error');
            setConnectionError('Voice connection error. Please try again.');
            teardown(true);
          },

          onclose: () => {
            teardown(false);
          },
        },
      });

      await sessionPromise;
    } catch (err: any) {
      console.error('[Lira Voice] Connection failed:', err);
      setState('error');
      if (
        err.name === 'NotAllowedError' ||
        err.name === 'PermissionDeniedError' ||
        err.message?.toLowerCase().includes('permission') ||
        err.message?.toLowerCase().includes('denied')
      ) {
        setConnectionError('Microphone permission was denied. Please allow microphone access to talk to Lira.');
      } else {
        setConnectionError(err.message || 'Unable to connect to Lira.');
      }
      teardown(true);
    }
  }, [scheduleAudioChunk, clearAudio, teardown, resetSilenceTimer]);

  const handleRetryPermission = () => {
    triggerHaptic(20);
    startConnection();
  };

  // Connect when panel opens, teardown when closed
  useEffect(() => {
    if (isOpen) {
      setTranscript('Connecting to Lira...');
      setConnectionError(null);
      setActiveRecommendation(null);
      setActiveDeliveryStatus(null);
      triggerHaptic(20);
      startConnection();
    } else {
      teardown(false);
      setTranscript('');
    }
    return () => teardown(false);
  }, [isOpen, startConnection, teardown]);

  // Visual Waveform Animation Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let phase = 0;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      phase += 0.08;

      let numWaves = 3;
      let amplitude = 0;
      let frequency = 0.018;
      let speedFactor = 1;

      if (state === 'listening') {
        amplitude = 6 + audioVolume * 34;
        frequency = 0.022;
        numWaves = 4;
        speedFactor = 1.2;
      } else if (state === 'speaking') {
        amplitude = 9 + audioVolume * 42;
        frequency = 0.026;
        numWaves = 5;
        speedFactor = 1.4;
      } else if (state === 'connecting') {
        amplitude = 4;
        frequency = 0.012;
        numWaves = 2;
        speedFactor = 0.6;
      } else {
        amplitude = 0.8;
        frequency = 0.006;
        numWaves = 1;
        speedFactor = 0.1;
      }

      ctx.lineWidth = 2.5;

      for (let i = 0; i < numWaves; i++) {
        ctx.beginPath();
        const wavePhase = phase * speedFactor + (i * Math.PI) / numWaves;
        const opacity = (1 - i / numWaves) * 0.55;

        // Primary Zapmattress blue/teal gradient hues
        ctx.strokeStyle =
          state === 'speaking'
            ? `rgba(26, 115, 232, ${opacity})`
            : state === 'listening'
            ? `rgba(52, 168, 83, ${opacity})`
            : `rgba(100, 116, 139, ${opacity})`;

        for (let x = 0; x < width; x++) {
          const envelope = Math.sin((x / width) * Math.PI);
          const y = height / 2 + Math.sin(x * frequency + wavePhase) * amplitude * envelope;
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }
        ctx.stroke();
      }

      animationFrameId.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
  }, [state, audioVolume]);

  const handleToggleMute = () => {
    triggerHaptic(15);
    setIsMuted(!isMuted);
    if (!isMuted) {
      clearAudio();
    }
  };

  const handleClose = () => {
    triggerHaptic(15);
    teardown(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4">
      {/* Background dismissal */}
      <div className="absolute inset-0" onClick={handleClose} />

      <AnimatePresence>
        <motion.div
          initial={{ y: '100%', opacity: 0.8 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0 }}
          transition={{ type: 'spring', damping: 28, stiffness: 240 }}
          className="relative w-full sm:max-w-[460px] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-border overflow-hidden flex flex-col z-10 p-6 select-none"
        >
          {/* Mobile Drag Notch */}
          <div className="sm:hidden w-12 h-1 rounded-full bg-neutral-200 mx-auto -mt-2 mb-4" />

          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-light text-primary">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-ink">Lira</h3>
                  <span className="relative flex h-2 w-2">
                    {(state === 'listening' || state === 'speaking') && (
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
                    )}
                    <span
                      className={`relative inline-flex rounded-full h-2 w-2 ${
                        state === 'listening'
                          ? 'bg-accent'
                          : state === 'speaking'
                          ? 'bg-primary'
                          : state === 'connecting'
                          ? 'bg-warn'
                          : state === 'error'
                          ? 'bg-danger'
                          : 'bg-neutral-400'
                      }`}
                    />
                  </span>
                </div>
                <p className="text-xs text-ink-muted">
                  {state === 'connecting'
                    ? 'Connecting to voice session…'
                    : state === 'listening'
                    ? 'Listening…'
                    : state === 'speaking'
                    ? 'Lira is speaking…'
                    : state === 'error'
                    ? 'Connection issue'
                    : 'Ready'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleMute}
                className="w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-alt transition"
                title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                aria-label="Toggle Mute"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-danger" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={handleClose}
                className="w-9 h-9 rounded-full flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-alt transition"
                aria-label="Close Voice Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Body Content */}
          {state === 'error' ? (
            /* Microphone Permission Denied or Connection Error Screen */
            <div className="flex flex-col items-center justify-center py-6 px-4 text-center">
              <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center text-danger mb-4 animate-pulse">
                <MicOff className="w-8 h-8" />
              </div>

              <h4 className="text-base font-bold text-ink mb-2">Microphone Access Required</h4>

              <p className="text-xs text-ink-muted leading-relaxed mb-5 max-w-[320px]">
                {connectionError || 'Voice shopping with Lira needs access to your microphone.'}
              </p>

              <div className="w-full max-w-[340px] bg-surface-alt border border-border rounded-xl p-3.5 text-left mb-5">
                <span className="block text-[11px] font-semibold text-ink mb-1.5">How to grant permission:</span>
                <ol className="text-[11px] text-ink-muted space-y-1 list-decimal pl-4">
                  <li>Click the lock or camera/mic icon in your address bar.</li>
                  <li>Set <strong>Microphone</strong> to <strong>Allow</strong>.</li>
                  <li>Tap the button below to retry.</li>
                </ol>
              </div>

              <button
                onClick={handleRetryPermission}
                className="px-6 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-fab transition active:scale-95"
              >
                Try Again
              </button>
            </div>
          ) : (
            /* Active Voice Interaction Screen */
            <div className="flex flex-col items-center justify-center py-4">
              {/* Central Pulsing Animated Mic Orb */}
              <div className="relative w-24 h-24 flex items-center justify-center">
                <AnimatePresence>
                  {(state === 'listening' || state === 'speaking') && (
                    <>
                      <motion.div
                        animate={{ scale: 1.15 + audioVolume * 0.4 }}
                        transition={{ duration: 0.15, ease: 'easeOut' }}
                        className="absolute inset-0 rounded-full border border-primary/20"
                      />
                      <motion.div
                        animate={{ scale: 1.05 + audioVolume * 0.2 }}
                        transition={{ duration: 0.1, ease: 'easeOut' }}
                        className="absolute inset-0 rounded-full bg-primary/5"
                      />
                    </>
                  )}
                </AnimatePresence>

                <motion.div
                  animate={
                    state === 'listening' || state === 'speaking'
                      ? { scale: 1 + audioVolume * 0.08 }
                      : { scale: 1 }
                  }
                  transition={{ duration: 0.15 }}
                  className={`w-18 h-18 rounded-full flex items-center justify-center transition-all duration-300 relative z-10 ${
                    state === 'listening'
                      ? 'bg-accent text-white shadow-fab'
                      : state === 'speaking'
                      ? 'bg-primary text-white shadow-fab'
                      : 'bg-surface-alt text-ink-muted border border-border'
                  }`}
                >
                  <Mic className={`w-8 h-8 ${state === 'listening' ? 'animate-pulse' : ''}`} />
                </motion.div>
              </div>

              {/* Dynamic Audio-Reactive Waveform */}
              <div className="w-full h-14 mt-3 relative">
                <canvas ref={canvasRef} className="w-full h-full block" />
              </div>

              {/* Live In-Call Recommendation Card Preview */}
              {activeRecommendation && activeRecommendation.length > 0 && (
                <div className="w-full mt-4 p-3 bg-surface-alt border border-border rounded-2xl animate-fade-in">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-primary mb-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Recommended for You:</span>
                  </div>
                  <div className="space-y-2">
                    {activeRecommendation.map((rec, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-border/80 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-ink">{rec.product_name}</p>
                          <p className="text-[11px] text-ink-muted">
                            {rec.matched_size} • {rec.firmness}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-ink">₹{rec.price?.toLocaleString('en-IN')}</p>
                          <a
                            href={`/product/${rec.slug}`}
                            className="text-[11px] font-semibold text-primary hover:underline"
                          >
                            View &rarr;
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Delivery Check Result Preview */}
              {activeDeliveryStatus && (
                <div className="w-full mt-3 p-3 bg-accent-light border border-accent/20 rounded-2xl flex items-start gap-2.5 text-xs text-ink">
                  <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">{activeDeliveryStatus.message}</p>
                    {activeDeliveryStatus.city && (
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        Zone: {activeDeliveryStatus.city} • Same-day eligible
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Live In-Call Order Tracking Status Preview */}
              {activeOrderInfo && (
                <div className="w-full mt-3 p-3.5 bg-surface-alt border border-border rounded-2xl animate-fade-in text-xs text-ink">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-ink">
                      <PackageCheck className="w-4 h-4 text-primary" />
                      <span>Order #{activeOrderInfo.order_id}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-accent-light text-accent border border-accent/20">
                      {activeOrderInfo.status?.replace(/_/g, ' ') || 'Confirmed'}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-muted">
                    {activeOrderInfo.customer_name} • ETA: {activeOrderInfo.eta_hours || 24}h ({activeOrderInfo.pincode || 'Gurugram'})
                  </p>
                  {activeOrderInfo.items && (
                    <p className="text-[11px] text-ink font-medium mt-1">
                      {activeOrderInfo.items.map((it: any) => `${it.quantity}x ${it.product_name}`).join(', ')}
                    </p>
                  )}
                  <div className="mt-2 text-right">
                    <a
                      href={`/track-order?orderId=${activeOrderInfo.order_id}`}
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      Track Details &rarr;
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
