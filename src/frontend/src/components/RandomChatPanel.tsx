import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HttpAgent } from "@icp-sdk/core/agent";
import {
  MapPin,
  Mic,
  MicOff,
  Navigation,
  PhoneOff,
  Send,
  Shuffle,
  X,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { ChatMessage, User } from "../backend";
import { loadConfig } from "../config";
import { useActor } from "../hooks/useActor";
import { StorageClient } from "../utils/StorageClient";

type PanelState = "idle" | "locating" | "searching" | "connected" | "timeout";
type RecordState = "idle" | "recording" | "preview";

interface MatchResult {
  partner_id: string;
  distance_km: number | null;
}

interface Props {
  user: User;
  onClose: () => void;
}

function formatTime(ns: bigint) {
  const ms = Number(ns) / 1_000_000;
  return new Date(ms).toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatElapsed(sec: number) {
  const m = Math.floor(sec / 60)
    .toString()
    .padStart(2, "0");
  const s = (sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function getInitials(anonymousId: string) {
  const digits = anonymousId.replace(/\D/g, "");
  return digits.slice(-2) || "??";
}

const EPHEMERAL_SECS = 5;

/** Countdown SVG ring drawn around bubble corner */
function CountdownRing({ remaining }: { remaining: number }) {
  const r = 10;
  const circ = 2 * Math.PI * r;
  const frac = remaining / EPHEMERAL_SECS;
  const color =
    remaining > 3 ? "#4ade80" : remaining > 1 ? "#facc15" : "#f87171";
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      aria-label="Geri sayım"
      role="img"
      className="absolute -top-2 -right-2 pointer-events-none"
      style={{ filter: `drop-shadow(0 0 3px ${color}44)` }}
    >
      <circle
        cx="14"
        cy="14"
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="2"
      />
      <circle
        cx="14"
        cy="14"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={circ}
        strokeDashoffset={circ * (1 - frac)}
        style={{ transform: "rotate(-90deg)", transformOrigin: "50% 50%" }}
      />
      <text
        x="14"
        y="18"
        textAnchor="middle"
        fontSize="9"
        fill={color}
        fontFamily="monospace"
        fontWeight="700"
      >
        {Math.ceil(remaining)}
      </text>
    </svg>
  );
}

function isVoiceContent(content: string) {
  return content.startsWith("voice:");
}

function parseVoiceHash(content: string) {
  return content.slice("voice:".length);
}

function RadarAnimation({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <div className="relative flex items-center justify-center w-40 h-40 mx-auto my-6">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="absolute rounded-full border border-blue-400/40"
          style={{
            width: `${(i + 1) * 44}px`,
            height: `${(i + 1) * 44}px`,
            animation: `radar-pulse 2s ease-out ${i * 0.6}s infinite`,
          }}
        />
      ))}
      <div className="w-10 h-10 rounded-full btn-blue-gradient flex items-center justify-center shadow-lg shadow-blue-500/30 z-10">
        <Shuffle className="w-5 h-5 text-white" />
      </div>
    </div>
  );
}

/** Audio player bubble for voice messages */
function VoiceBubble({
  src,
  isOwn,
  onEnded,
}: {
  src: string;
  isOwn: boolean;
  onEnded?: () => void;
}) {
  return (
    <div
      className={`flex items-center gap-2 px-3 py-2 rounded-2xl ${
        isOwn
          ? "btn-blue-gradient rounded-tr-sm"
          : "bg-white/10 border border-white/10 rounded-tl-sm"
      }`}
    >
      <Mic className="w-3.5 h-3.5 text-white/70 shrink-0" />
      <div className="flex flex-col gap-1">
        <span className="text-white/60 text-[10px] font-medium">
          Ses Mesajı
        </span>
        <audio
          src={src}
          controls
          onEnded={onEnded}
          className="h-7 w-40 opacity-90"
          style={{ filter: "invert(1) brightness(0.85)", colorScheme: "dark" }}
        >
          <track kind="captions" />
        </audio>
      </div>
    </div>
  );
}

export default function RandomChatPanel({ user, onClose }: Props) {
  const { actor: baseActor } = useActor();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const actor = baseActor as any;

  const [state, setState] = useState<PanelState>("idle");
  const [useLocation, setUseLocation] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [countdown, setCountdown] = useState(10);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [partnerUser, setPartnerUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [sendCooldown, setSendCooldown] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Ephemeral timers: msgId -> remaining seconds
  const [remainingMap, setRemainingMap] = useState<Map<string, number>>(
    new Map(),
  );
  const expiresAtMap = useRef<Map<string, number>>(new Map()); // msgId -> Date.now() + 5000
  const deletedIds = useRef<Set<string>>(new Set());
  const ephemeralTick = useRef<ReturnType<typeof setInterval> | null>(null);

  // Voice recording
  const [recordState, setRecordState] = useState<RecordState>("idle");
  const [recordElapsed, setRecordElapsed] = useState(0);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [micSupported] = useState(() => typeof MediaRecorder !== "undefined");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Voice URL cache: hash -> url
  const voiceUrlCache = useRef<Map<string, string>>(new Map());
  const [voiceUrls, setVoiceUrls] = useState<Map<string, string>>(new Map());

  // StorageClient
  const storageClientRef = useRef<StorageClient | null>(null);
  useEffect(() => {
    (async () => {
      try {
        const config = await loadConfig();
        const agent = new HttpAgent({ host: config.backend_host });
        storageClientRef.current = new StorageClient(
          config.bucket_name,
          config.storage_gateway_url,
          config.backend_canister_id,
          config.project_id,
          agent,
        );
      } catch {
        // storage not available
      }
    })();
  }, []);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const msgPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stateRef = useRef<PanelState>("idle");
  const matchRef = useRef<MatchResult | null>(null);
  const autoRetried = useRef(false);
  const userIdRef = useRef(user.user_id);
  const prevMsgLenRef = useRef(0);
  const seenMsgIds = useRef<Set<string>>(new Set());
  userIdRef.current = user.user_id;
  stateRef.current = state;
  matchRef.current = matchResult;

  // ---- Ephemeral countdown tick ----
  useEffect(() => {
    if (state !== "connected") return;
    ephemeralTick.current = setInterval(async () => {
      const now = Date.now();
      const newMap = new Map<string, number>();
      const toDelete: string[] = [];

      for (const [id, expiresAt] of expiresAtMap.current.entries()) {
        const rem = (expiresAt - now) / 1000;
        if (rem <= 0) {
          toDelete.push(id);
        } else {
          newMap.set(id, rem);
        }
      }

      setRemainingMap(new Map(newMap));

      for (const id of toDelete) {
        expiresAtMap.current.delete(id);
        if (!deletedIds.current.has(id)) {
          deletedIds.current.add(id);
          if (actor) {
            try {
              await actor.deleteMessage(id);
            } catch {
              // best effort
            }
          }
          setMessages((prev) => prev.filter((m) => m.id !== id));
        }
      }
    }, 500);

    return () => {
      if (ephemeralTick.current) clearInterval(ephemeralTick.current);
    };
  }, [state, actor]);

  // ---- Register new messages in ephemeral map ----
  const registerEphemeral = useCallback((msgs: ChatMessage[]) => {
    let changed = false;
    for (const msg of msgs) {
      if (!seenMsgIds.current.has(msg.id) && !deletedIds.current.has(msg.id)) {
        seenMsgIds.current.add(msg.id);
        expiresAtMap.current.set(msg.id, Date.now() + EPHEMERAL_SECS * 1000);
        changed = true;
      }
    }
    return changed;
  }, []);

  const clearAll = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (countdownRef.current) clearInterval(countdownRef.current);
    if (msgPollRef.current) clearInterval(msgPollRef.current);
    if (ephemeralTick.current) clearInterval(ephemeralTick.current);
    pollRef.current = null;
    countdownRef.current = null;
    msgPollRef.current = null;
    ephemeralTick.current = null;
  }, []);

  // cleanup on unmount
  useEffect(() => {
    return () => {
      clearAll();
      if (actor) {
        const s = stateRef.current;
        const m = matchRef.current;
        const uid = userIdRef.current;
        if (s === "searching") actor.leaveMatchQueue(uid).catch(() => null);
        if (s === "connected" && m)
          actor.endRandomChat(uid, m.partner_id).catch(() => null);
      }
    };
  }, [actor, clearAll]);

  // auto-scroll when new messages arrive
  useEffect(() => {
    if (messages.length !== prevMsgLenRef.current) {
      prevMsgLenRef.current = messages.length;
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    }
  });

  // ---- Load voice URLs for voice messages ----
  useEffect(() => {
    if (!storageClientRef.current) return;
    const sc = storageClientRef.current;
    const pending = messages.filter(
      (m) =>
        isVoiceContent(m.content) &&
        !voiceUrlCache.current.has(parseVoiceHash(m.content)),
    );
    if (pending.length === 0) return;
    (async () => {
      for (const msg of pending) {
        const hash = parseVoiceHash(msg.content);
        try {
          const url = await sc.getDirectURL(hash);
          voiceUrlCache.current.set(hash, url);
        } catch {
          // ignore
        }
      }
      setVoiceUrls(new Map(voiceUrlCache.current));
    })();
  }, [messages]);

  const handleConnected = useCallback(
    async (result: MatchResult) => {
      clearAll();
      setMatchResult(result);
      setState("connected");
      if (actor) {
        const p = await actor.getUser(result.partner_id);
        setPartnerUser(p);
      }
      msgPollRef.current = setInterval(async () => {
        if (!actor) return;
        const msgs: ChatMessage[] = await actor.getDirectMessagesWithUser(
          result.partner_id,
        );
        const sorted = [...msgs]
          .filter((m) => !deletedIds.current.has(m.id))
          .sort((a, b) => Number(a.timestamp - b.timestamp));
        registerEphemeral(sorted);
        setMessages(sorted);
      }, 2000);
    },
    [actor, clearAll, registerEphemeral],
  );

  const startSearching = useCallback(
    async (lat: number | null, lng: number | null) => {
      if (!actor) return;
      setState("searching");
      setCountdown(10);
      autoRetried.current = false;

      const result: MatchResult | null = await actor.joinMatchQueue(
        userIdRef.current,
        lat,
        lng,
      );
      if (result) {
        handleConnected(result);
        return;
      }

      pollRef.current = setInterval(async () => {
        if (!actor) return;
        const r: MatchResult | null = await actor.checkMatch(userIdRef.current);
        if (r) {
          clearInterval(pollRef.current!);
          clearInterval(countdownRef.current!);
          pollRef.current = null;
          countdownRef.current = null;
          handleConnected(r);
        }
      }, 1500);

      countdownRef.current = setInterval(() => {
        setCountdown((c) => {
          if (c <= 1) {
            clearInterval(countdownRef.current!);
            clearInterval(pollRef.current!);
            countdownRef.current = null;
            pollRef.current = null;
            if (!autoRetried.current) {
              autoRetried.current = true;
              actor.leaveMatchQueue(userIdRef.current).then(() => {
                startSearching(lat, lng);
              });
            } else {
              setState("timeout");
            }
            return 0;
          }
          return c - 1;
        });
      }, 1000);
    },
    [actor, handleConnected],
  );

  const handleFind = async () => {
    if (!actor) return;
    if (useLocation) {
      setState("locating");
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setCoords({ lat, lng });
          await actor.updateLocation(userIdRef.current, lat, lng);
          startSearching(lat, lng);
        },
        async () => {
          toast("Konum alınamadı, konumsuz aranıyor...");
          startSearching(null, null);
        },
        { timeout: 5000 },
      );
    } else {
      startSearching(null, null);
    }
  };

  const handleDisconnect = async () => {
    clearAll();
    if (actor && matchResult) {
      await actor.endRandomChat(userIdRef.current, matchResult.partner_id);
    }
    setMatchResult(null);
    setPartnerUser(null);
    setMessages([]);
    expiresAtMap.current.clear();
    deletedIds.current.clear();
    seenMsgIds.current.clear();
    setRemainingMap(new Map());
    setState("idle");
  };

  const handleSend = useCallback(async () => {
    const content = inputValue.trim();
    if (!content || sendCooldown || isSending || !actor || !matchResult) return;
    setInputValue("");
    setIsSending(true);
    const result = await actor.sendMessage(content, matchResult.partner_id);
    setIsSending(false);
    if (result.__kind__ === "Err") {
      const err = result.Err;
      if (err.__kind__ === "RateLimitExceeded") {
        toast.error("Çok hızlı gönderiyorsun!");
      } else {
        toast.error("Mesaj gönderilemedi.");
      }
      setInputValue(content);
    } else {
      // Register the sent message as ephemeral immediately
      const sentMsg = result.Ok as ChatMessage;
      if (sentMsg?.id && !seenMsgIds.current.has(sentMsg.id)) {
        seenMsgIds.current.add(sentMsg.id);
        expiresAtMap.current.set(
          sentMsg.id,
          Date.now() + EPHEMERAL_SECS * 1000,
        );
      }
      setSendCooldown(true);
      setTimeout(() => setSendCooldown(false), 600);
      const msgs: ChatMessage[] = await actor.getDirectMessagesWithUser(
        matchResult.partner_id,
      );
      const sorted = [...msgs]
        .filter((m) => !deletedIds.current.has(m.id))
        .sort((a, b) => Number(a.timestamp - b.timestamp));
      registerEphemeral(sorted);
      setMessages(sorted);
    }
  }, [
    inputValue,
    sendCooldown,
    isSending,
    actor,
    matchResult,
    registerEphemeral,
  ]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ---- Voice recording ----
  const startRecording = async () => {
    if (!micSupported) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/ogg";
      const mr = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        for (const t of stream.getTracks()) t.stop();
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        const url = URL.createObjectURL(blob);
        setAudioPreviewUrl(url);
        setRecordState("preview");
        if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      };
      mr.start(250);
      setRecordElapsed(0);
      setRecordState("recording");
      recordTimerRef.current = setInterval(() => {
        setRecordElapsed((p) => {
          if (p >= 59) {
            stopRecording();
            return 60;
          }
          return p + 1;
        });
      }, 1000);
    } catch {
      toast.error("Mikrofon erişimi reddedildi.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
  };

  const cancelRecording = () => {
    stopRecording();
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioPreviewUrl(null);
    setAudioBlob(null);
    setRecordState("idle");
  };

  const sendVoiceMessage = async () => {
    if (!audioBlob || !actor || !matchResult || !storageClientRef.current) {
      toast.error("Ses gönderilemedi. Depolama hazır değil.");
      return;
    }
    setIsSending(true);
    try {
      const arrayBuf = await audioBlob.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      const sc = storageClientRef.current;
      const { hash } = await sc.putFile(bytes);
      const content = `voice:${hash}`;
      const result = await actor.sendMessage(content, matchResult.partner_id);
      if (result.__kind__ === "Ok") {
        const sentMsg = result.Ok as ChatMessage;
        if (sentMsg?.id && !seenMsgIds.current.has(sentMsg.id)) {
          seenMsgIds.current.add(sentMsg.id);
          expiresAtMap.current.set(
            sentMsg.id,
            Date.now() + EPHEMERAL_SECS * 1000,
          );
        }
        // cache url
        const url = await sc.getDirectURL(hash);
        voiceUrlCache.current.set(hash, url);
        setVoiceUrls(new Map(voiceUrlCache.current));

        const msgs: ChatMessage[] = await actor.getDirectMessagesWithUser(
          matchResult.partner_id,
        );
        const sorted = [...msgs]
          .filter((m) => !deletedIds.current.has(m.id))
          .sort((a, b) => Number(a.timestamp - b.timestamp));
        registerEphemeral(sorted);
        setMessages(sorted);
      } else {
        toast.error("Ses mesajı gönderilemedi.");
      }
    } catch {
      toast.error("Ses yüklenirken hata oluştu.");
    } finally {
      setIsSending(false);
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
      setAudioPreviewUrl(null);
      setAudioBlob(null);
      setRecordState("idle");
    }
  };

  const handleVoiceEnded = useCallback(
    async (msgId: string) => {
      if (deletedIds.current.has(msgId)) return;
      deletedIds.current.add(msgId);
      expiresAtMap.current.delete(msgId);
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      if (actor) {
        try {
          await actor.deleteMessage(msgId);
        } catch {
          // best effort
        }
      }
      toast("🔥 Ses mesajı silindi", { duration: 2000 });
    },
    [actor],
  );

  const stopProp = (e: React.SyntheticEvent) => e.stopPropagation();

  const distanceKm =
    matchResult?.distance_km != null
      ? Math.round(matchResult.distance_km)
      : null;

  return (
    <motion.div
      initial={{ opacity: 0, x: "100%" }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: "100%" }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="fixed inset-0 z-50 flex"
      data-ocid="random.panel"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="flex-1 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <motion.dialog
        open
        aria-label="Rastgele Sohbet"
        className="relative w-full max-w-lg flex flex-col hero-bg border-l border-white/10 shadow-2xl p-0 m-0 h-full"
        onClick={stopProp}
        onKeyDown={stopProp}
        style={{ background: "none" }}
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
              <Shuffle className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-white font-bold text-base leading-none">
                Rastgele Sohbet
              </h2>
              <p className="text-white/40 text-xs mt-0.5">Yabancılarla konuş</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
            data-ocid="random.close_button"
          >
            <X className="w-4 h-4 text-white/70" />
          </button>
        </header>

        <div className="flex-1 flex flex-col min-h-0">
          <AnimatePresence mode="wait">
            {(state === "idle" || state === "timeout") && (
              <motion.div
                key="idle"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="flex-1 flex flex-col items-center justify-center px-8 text-center gap-6"
              >
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-purple-600/30 to-blue-600/30 border border-purple-500/30 flex items-center justify-center">
                  <Shuffle className="w-9 h-9 text-purple-300" />
                </div>

                <div>
                  <h3 className="text-white font-bold text-2xl mb-2">
                    Yabancıyla Konuş
                  </h3>
                  <p className="text-white/50 text-sm leading-relaxed">
                    Rastgele bir yabancıyla anonim sohbet başlat. Konum izni
                    verirsen yakındaki kullanıcılar önceliklenir.
                  </p>
                </div>

                {state === "timeout" && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-300 text-sm"
                    data-ocid="random.error_state"
                  >
                    Eşleşme bulunamadı. Tekrar dene.
                  </motion.div>
                )}

                <button
                  type="button"
                  onClick={() => setUseLocation((v) => !v)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                    useLocation
                      ? "bg-blue-500/20 border-blue-400/40 text-blue-300"
                      : "bg-white/5 border-white/10 text-white/50 hover:border-white/20 hover:text-white/70"
                  }`}
                  data-ocid="random.toggle"
                >
                  <MapPin
                    className={`w-4 h-4 ${
                      useLocation ? "text-blue-400" : "text-white/40"
                    }`}
                  />
                  <span className="text-sm font-medium">
                    Konum ile yakındakileri bul
                  </span>
                  <div
                    className={`ml-auto w-9 h-5 rounded-full transition-colors flex items-center ${
                      useLocation ? "bg-blue-500" : "bg-white/20"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white shadow transition-transform mx-0.5 ${
                        useLocation ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </div>
                </button>

                <Button
                  onClick={handleFind}
                  className="w-full max-w-xs h-12 rounded-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold border-0 shadow-lg shadow-purple-500/20 gap-2"
                  data-ocid="random.primary_button"
                >
                  <Zap className="w-4 h-4" />
                  {state === "timeout" ? "Tekrar Dene" : "Yabancı Bul"}
                </Button>
              </motion.div>
            )}

            {state === "locating" && (
              <motion.div
                key="locating"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="flex-1 flex flex-col items-center justify-center gap-4"
                data-ocid="random.loading_state"
              >
                <Navigation className="w-10 h-10 text-blue-400 animate-pulse" />
                <p className="text-white/70 text-sm">Konum alınıyor...</p>
              </motion.div>
            )}

            {state === "searching" && (
              <motion.div
                key="searching"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-2"
              >
                <RadarAnimation active />
                <h3 className="text-white font-bold text-xl">
                  Yabancı aranıyor...
                </h3>
                {coords && (
                  <p className="text-blue-300/70 text-xs flex items-center gap-1 mt-1">
                    <MapPin className="w-3 h-3" />
                    Konuma yakın kullanıcılar önceliklendiriliyor
                  </p>
                )}
                <div className="mt-4 w-16 h-16 flex items-center justify-center">
                  <span className="text-white font-mono text-3xl font-bold tabular-nums">
                    {countdown}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    clearAll();
                    if (actor) await actor.leaveMatchQueue(userIdRef.current);
                    setState("idle");
                  }}
                  className="text-white/30 hover:text-white/60 mt-2"
                  data-ocid="random.cancel_button"
                >
                  İptal
                </Button>
              </motion.div>
            )}

            {state === "connected" && matchResult && (
              <motion.div
                key="connected"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex-1 flex flex-col min-h-0"
              >
                {/* Partner header */}
                <div className="px-5 py-3 border-b border-white/10 flex items-center gap-3">
                  <Avatar className="w-8 h-8">
                    <AvatarFallback className="text-xs bg-purple-500/20 text-purple-200 font-mono">
                      {partnerUser
                        ? getInitials(partnerUser.anonymous_id)
                        : "??"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold text-sm font-mono truncate">
                      {partnerUser?.anonymous_id ??
                        matchResult.partner_id.slice(0, 12)}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                      <span className="text-green-400 text-xs">Bağlı</span>
                      {distanceKm !== null && (
                        <span className="inline-flex items-center gap-1 bg-green-500/10 border border-green-500/20 rounded-full px-2 py-0.5 text-green-300 text-[10px]">
                          <MapPin className="w-2.5 h-2.5" />~{distanceKm} km
                          uzakta
                        </span>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDisconnect}
                    className="text-red-400/70 hover:text-red-400 hover:bg-red-500/10 gap-1 text-xs"
                    data-ocid="random.delete_button"
                  >
                    <PhoneOff className="w-3.5 h-3.5" />
                    Bağlantıyı Kes
                  </Button>
                </div>

                {/* 🔥 Ultra Gizli badge */}
                <div className="px-5 py-2 flex items-center justify-center">
                  <span className="inline-flex items-center gap-1.5 bg-black/40 border border-orange-500/30 backdrop-blur-sm rounded-full px-3 py-1 text-orange-300 text-[11px] font-semibold tracking-wide">
                    🔥 Ultra Gizli — Mesajlar {EPHEMERAL_SECS} saniye sonra
                    silinir
                  </span>
                </div>

                {/* Messages */}
                <div
                  ref={scrollRef}
                  className="flex-1 overflow-y-auto px-4 py-4"
                  style={{ scrollBehavior: "smooth" }}
                >
                  {messages.length === 0 ? (
                    <div
                      className="flex flex-col items-center justify-center h-full gap-3 text-center"
                      data-ocid="random.empty_state"
                    >
                      <Shuffle className="w-8 h-8 text-white/20" />
                      <p className="text-white/30 text-sm">
                        Eşleştin! İlk mesajı sen gönder 👋
                      </p>
                    </div>
                  ) : (
                    <AnimatePresence initial={false}>
                      {messages.map((msg, idx) => {
                        const isOwn = msg.sender_id === user.user_id;
                        const label = isOwn
                          ? "Sen"
                          : (partnerUser?.anonymous_id ??
                            matchResult.partner_id.slice(0, 8));
                        const remaining = remainingMap.get(msg.id);
                        const isVoice = isVoiceContent(msg.content);
                        const voiceHash = isVoice
                          ? parseVoiceHash(msg.content)
                          : null;
                        const voiceSrc = voiceHash
                          ? (voiceUrls.get(voiceHash) ?? null)
                          : null;

                        return (
                          <motion.div
                            key={msg.id ?? idx}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            transition={{ duration: 0.2 }}
                            className={`flex gap-2 mb-3 ${
                              isOwn ? "flex-row-reverse" : "flex-row"
                            }`}
                            data-ocid={`random.item.${idx + 1}`}
                          >
                            {!isOwn && (
                              <Avatar className="w-7 h-7 shrink-0 mt-0.5">
                                <AvatarFallback className="text-[10px] bg-purple-500/20 text-purple-200 font-mono">
                                  {partnerUser
                                    ? getInitials(partnerUser.anonymous_id)
                                    : "??"}
                                </AvatarFallback>
                              </Avatar>
                            )}
                            <div
                              className={`flex flex-col gap-0.5 max-w-[72%] ${
                                isOwn ? "items-end" : "items-start"
                              }`}
                            >
                              {!isOwn && (
                                <span className="text-white/40 text-[10px] font-mono px-1">
                                  {label}
                                </span>
                              )}
                              <div className="relative">
                                {isVoice && voiceSrc ? (
                                  <VoiceBubble
                                    src={voiceSrc}
                                    isOwn={isOwn}
                                    onEnded={
                                      !isOwn
                                        ? () => handleVoiceEnded(msg.id)
                                        : undefined
                                    }
                                  />
                                ) : isVoice ? (
                                  <div
                                    className={`px-3 py-2 rounded-2xl text-sm ${
                                      isOwn
                                        ? "btn-blue-gradient text-white rounded-tr-sm"
                                        : "bg-white/10 text-white/60 rounded-tl-sm border border-white/10"
                                    }`}
                                  >
                                    <Mic className="w-4 h-4 inline mr-1 opacity-60" />
                                    Yükleniyor...
                                  </div>
                                ) : (
                                  <div
                                    className={`px-3 py-2 rounded-2xl text-sm leading-relaxed break-words ${
                                      isOwn
                                        ? "btn-blue-gradient text-white rounded-tr-sm"
                                        : "bg-white/10 text-white/90 rounded-tl-sm border border-white/10"
                                    }`}
                                  >
                                    {msg.content}
                                  </div>
                                )}
                                {remaining !== undefined && (
                                  <CountdownRing remaining={remaining} />
                                )}
                              </div>
                              <span className="text-white/25 text-[10px] px-1">
                                {formatTime(msg.timestamp)}
                              </span>
                            </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  )}
                </div>

                {/* Voice preview bar */}
                <AnimatePresence>
                  {recordState === "preview" && audioPreviewUrl && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="mx-4 mb-2 px-4 py-3 bg-black/40 border border-white/10 rounded-2xl flex items-center gap-3"
                    >
                      <Mic className="w-4 h-4 text-orange-400 shrink-0" />
                      <audio
                        src={audioPreviewUrl}
                        controls
                        className="flex-1 h-7"
                        style={{
                          filter: "invert(1) brightness(0.85)",
                          colorScheme: "dark",
                        }}
                      >
                        <track kind="captions" />
                      </audio>
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          onClick={sendVoiceMessage}
                          disabled={isSending}
                          className="h-7 px-3 rounded-full bg-gradient-to-r from-purple-600 to-blue-600 border-0 text-xs"
                          data-ocid="random.submit_button"
                        >
                          Gönder
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={cancelRecording}
                          className="h-7 px-3 rounded-full text-white/50 text-xs"
                          data-ocid="random.cancel_button"
                        >
                          İptal
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Recording indicator */}
                <AnimatePresence>
                  {recordState === "recording" && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="mx-4 mb-2 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3"
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
                      <span className="text-red-300 text-sm font-mono">
                        Kaydediliyor... {formatElapsed(recordElapsed)}
                      </span>
                      <Button
                        size="sm"
                        onClick={stopRecording}
                        className="ml-auto h-7 px-3 rounded-full bg-red-600 hover:bg-red-500 border-0 text-xs"
                      >
                        Durdur
                      </Button>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Input row */}
                <div className="px-4 py-4 border-t border-white/10">
                  <div className="flex items-center gap-2">
                    {micSupported && recordState === "idle" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={startRecording}
                        className="shrink-0 rounded-full w-10 h-10 border border-white/20 text-white/50 hover:text-red-400 hover:border-red-400/40 transition-colors"
                        data-ocid="random.upload_button"
                      >
                        <Mic className="w-4 h-4" />
                      </Button>
                    )}
                    {recordState === "recording" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={stopRecording}
                        className="shrink-0 rounded-full w-10 h-10 border border-red-500/50 text-red-400 animate-pulse"
                      >
                        <MicOff className="w-4 h-4" />
                      </Button>
                    )}
                    <Input
                      ref={inputRef}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={
                        sendCooldown ? "Biraz bekle..." : "Mesaj yaz..."
                      }
                      disabled={sendCooldown || recordState !== "idle"}
                      maxLength={500}
                      className="bg-white/10 border-white/20 text-white placeholder:text-white/30 focus-visible:ring-purple-500/40 rounded-full"
                      data-ocid="random.input"
                    />
                    <Button
                      size="icon"
                      onClick={handleSend}
                      disabled={
                        !inputValue.trim() ||
                        sendCooldown ||
                        isSending ||
                        recordState !== "idle"
                      }
                      className="shrink-0 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 border-0 hover:opacity-90 disabled:opacity-30"
                      data-ocid="random.submit_button"
                    >
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.dialog>
    </motion.div>
  );
}
