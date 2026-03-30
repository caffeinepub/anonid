import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Globe, Loader2, MessageSquare, Send, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { ChatMessage, User } from "../backend";
import { UserStatus } from "../backend";
import {
  useAllUsers,
  useDirectMessages,
  useGlobalMessages,
  useMyMessages,
  useSendMessage,
} from "../hooks/useQueries";

type ChatView = { type: "global" } | { type: "dm"; partnerId: string };

interface Props {
  user: User;
  onClose: () => void;
  initialView?: ChatView;
}

function formatTime(ns: bigint) {
  const ms = Number(ns) / 1_000_000;
  return new Date(ms).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getInitials(anonymousId: string) {
  const digits = anonymousId.replace(/\D/g, "");
  return digits.slice(-2) || "?";
}

function MessageBubble({
  message,
  isOwn,
  senderLabel,
}: {
  message: ChatMessage;
  isOwn: boolean;
  senderLabel: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={`flex gap-2 mb-3 ${isOwn ? "flex-row-reverse" : "flex-row"}`}
    >
      {!isOwn && (
        <Avatar className="w-7 h-7 shrink-0 mt-0.5">
          <AvatarFallback className="text-[10px] bg-white/10 text-white/70 font-mono">
            {getInitials(senderLabel)}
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
            {senderLabel}
          </span>
        )}
        <div
          className={`px-3 py-2 rounded-2xl text-sm leading-relaxed break-words ${
            isOwn
              ? "btn-blue-gradient text-white rounded-tr-sm"
              : "bg-white/10 text-white/90 rounded-tl-sm border border-white/10"
          }`}
        >
          {message.content}
        </div>
        <span className="text-white/25 text-[10px] px-1">
          {formatTime(message.timestamp)}
        </span>
      </div>
    </motion.div>
  );
}

export default function ChatPanel({ user, onClose, initialView }: Props) {
  const [view, setView] = useState<ChatView>(initialView ?? { type: "global" });
  const [inputValue, setInputValue] = useState("");
  const [rateLimitCooldown, setRateLimitCooldown] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesLengthRef = useRef(0);

  const isGlobal = view.type === "global";
  const partnerId = view.type === "dm" ? view.partnerId : null;

  const { data: globalMessages = [], isLoading: globalLoading } =
    useGlobalMessages(isGlobal);
  const { data: dmMessages = [], isLoading: dmLoading } = useDirectMessages(
    partnerId,
    !isGlobal,
  );
  const { data: myMessages = [] } = useMyMessages(true);
  const { data: allUsers = [] } = useAllUsers(true);
  const sendMessage = useSendMessage();

  const userMap = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of allUsers) {
      map.set(u.user_id, u);
    }
    return map;
  }, [allUsers]);

  const onlineUsers = useMemo(
    () =>
      allUsers.filter(
        (u) => u.status === UserStatus.Online && u.user_id !== user.user_id,
      ),
    [allUsers, user.user_id],
  );

  // Derive conversation partners from my sent/received messages
  const dmPartnerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const msg of myMessages) {
      if (msg.sender_id === user.user_id && msg.receiver_id) {
        ids.add(msg.receiver_id);
      } else if (msg.receiver_id === user.user_id) {
        ids.add(msg.sender_id);
      }
    }
    return Array.from(ids);
  }, [myMessages, user.user_id]);

  const dmList = useMemo(
    () => dmPartnerIds.map((id) => userMap.get(id)).filter(Boolean) as User[],
    [dmPartnerIds, userMap],
  );

  const messages = isGlobal ? globalMessages : dmMessages;
  const isLoading = isGlobal ? globalLoading : dmLoading;

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length !== messagesLengthRef.current) {
      messagesLengthRef.current = messages.length;
      const el = scrollRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
  });

  const handleSend = useCallback(async () => {
    const content = inputValue.trim();
    if (!content || rateLimitCooldown || sendMessage.isPending) return;

    if (content.length > 500) {
      toast.error("Message too long (max 500 chars)");
      return;
    }

    setInputValue("");

    const result = await sendMessage.mutateAsync({
      content,
      receiverId: partnerId,
    });

    if (result.__kind__ === "Err") {
      const err = result.Err;
      if (err.__kind__ === "RateLimitExceeded") {
        toast.error("Slow down! You're sending too fast.");
        setRateLimitCooldown(true);
        setTimeout(() => setRateLimitCooldown(false), 3000);
      } else if (err.__kind__ === "MessageTooLong") {
        toast.error("Message too long (max 500 chars)");
      } else if (err.__kind__ === "UserNotFound") {
        toast.error("User not found.");
      } else {
        toast.error("Failed to send message.");
      }
      setInputValue(content);
    }
  }, [inputValue, rateLimitCooldown, sendMessage, partnerId]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const openDm = (targetUserId: string) => {
    setView({ type: "dm", partnerId: targetUserId });
    setInputValue("");
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const currentPartner = partnerId ? userMap.get(partnerId) : null;

  const stopProp = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <motion.div
      initial={{ opacity: 0, x: "100%" }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: "100%" }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="fixed inset-0 z-50 flex"
      data-ocid="chat.panel"
    >
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="flex-1 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <motion.dialog
        open
        aria-label="Chat"
        className="relative w-full max-w-3xl flex flex-col hero-bg border-l border-white/10 shadow-2xl p-0 m-0 h-full"
        onClick={stopProp}
        onKeyDown={stopProp}
        style={{ background: "none" }}
      >
        {/* Header */}
        <header className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg btn-blue-gradient flex items-center justify-center">
              <MessageSquare className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-white font-bold text-base leading-none">
                Messages
              </h2>
              <p className="text-white/40 text-xs mt-0.5">
                {onlineUsers.length} online
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
            data-ocid="chat.close_button"
          >
            <X className="w-4 h-4 text-white/70" />
          </button>
        </header>

        {/* Body */}
        <div className="flex flex-1 min-h-0">
          {/* Sidebar */}
          <aside className="w-52 shrink-0 border-r border-white/10 flex flex-col">
            <button
              type="button"
              onClick={() => setView({ type: "global" })}
              className={`flex items-center gap-2.5 px-4 py-3 text-sm font-medium transition-colors ${
                isGlobal
                  ? "bg-white/10 text-white border-r-2 border-blue-400"
                  : "text-white/50 hover:text-white hover:bg-white/5"
              }`}
              data-ocid="chat.tab"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span>Global</span>
              {isGlobal && (
                <span className="ml-auto w-2 h-2 rounded-full bg-blue-400" />
              )}
            </button>

            <Separator className="bg-white/10" />

            {/* Online users */}
            <div className="px-3 py-2">
              <p className="text-white/30 text-[10px] font-semibold tracking-widest uppercase mb-1.5">
                Online
              </p>
              <ScrollArea className="h-36">
                {onlineUsers.length === 0 ? (
                  <p className="text-white/25 text-xs px-1">No one online</p>
                ) : (
                  onlineUsers.map((u) => (
                    <button
                      key={u.user_id}
                      type="button"
                      onClick={() => openDm(u.user_id)}
                      className={`w-full flex items-center gap-2 px-1 py-1.5 rounded-lg text-left transition-colors ${
                        partnerId === u.user_id
                          ? "bg-white/10 text-white"
                          : "text-white/60 hover:text-white hover:bg-white/5"
                      }`}
                      data-ocid="chat.button"
                    >
                      <span className="relative shrink-0">
                        <Avatar className="w-6 h-6">
                          <AvatarFallback className="text-[9px] bg-white/10 text-white/70 font-mono">
                            {getInitials(u.anonymous_id)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-green-400 border border-[#0b1220]" />
                      </span>
                      <span className="text-xs font-mono truncate">
                        {u.anonymous_id}
                      </span>
                    </button>
                  ))
                )}
              </ScrollArea>
            </div>

            {dmList.length > 0 && (
              <>
                <Separator className="bg-white/10" />
                <div className="px-3 py-2 flex-1">
                  <p className="text-white/30 text-[10px] font-semibold tracking-widest uppercase mb-1.5">
                    DMs
                  </p>
                  <ScrollArea className="h-full">
                    {dmList.map((u, idx) => (
                      <button
                        key={u.user_id}
                        type="button"
                        onClick={() => openDm(u.user_id)}
                        className={`w-full flex items-center gap-2 px-1 py-1.5 rounded-lg text-left transition-colors ${
                          partnerId === u.user_id
                            ? "bg-white/10 text-white"
                            : "text-white/50 hover:text-white hover:bg-white/5"
                        }`}
                        data-ocid={`chat.item.${idx + 1}`}
                      >
                        <Avatar className="w-6 h-6 shrink-0">
                          <AvatarFallback className="text-[9px] bg-white/10 text-white/60 font-mono">
                            {getInitials(u.anonymous_id)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs font-mono truncate">
                          {u.anonymous_id}
                        </span>
                      </button>
                    ))}
                  </ScrollArea>
                </div>
              </>
            )}
          </aside>

          {/* Main chat area */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="px-5 py-3 border-b border-white/10 flex items-center gap-2">
              {isGlobal ? (
                <>
                  <Globe className="w-4 h-4 text-blue-400" />
                  <span className="text-white font-semibold text-sm">
                    Global Chat
                  </span>
                  <Badge
                    variant="secondary"
                    className="ml-auto bg-white/10 text-white/50 border-0 text-[10px]"
                  >
                    {globalMessages.length} messages
                  </Badge>
                </>
              ) : (
                <>
                  <Avatar className="w-6 h-6">
                    <AvatarFallback className="text-[9px] bg-white/10 text-white/70 font-mono">
                      {currentPartner
                        ? getInitials(currentPartner.anonymous_id)
                        : "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-white font-semibold text-sm font-mono">
                    {currentPartner?.anonymous_id ?? partnerId}
                  </span>
                  {currentPartner?.status === UserStatus.Online && (
                    <span className="w-2 h-2 rounded-full bg-green-400" />
                  )}
                  <button
                    type="button"
                    onClick={() => setView({ type: "global" })}
                    className="ml-auto text-white/30 hover:text-white/60 text-xs transition-colors"
                    data-ocid="chat.secondary_button"
                  >
                    Back to Global
                  </button>
                </>
              )}
            </div>

            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-5 py-4"
              style={{ scrollBehavior: "smooth" }}
            >
              {isLoading ? (
                <div
                  className="flex items-center justify-center h-full"
                  data-ocid="chat.loading_state"
                >
                  <Loader2 className="w-6 h-6 text-white/30 animate-spin" />
                </div>
              ) : messages.length === 0 ? (
                <div
                  className="flex flex-col items-center justify-center h-full gap-3 text-center"
                  data-ocid="chat.empty_state"
                >
                  <MessageSquare className="w-10 h-10 text-white/20" />
                  <p className="text-white/30 text-sm">
                    {isGlobal
                      ? "No messages yet. Say hello!"
                      : "Start a private conversation."}
                  </p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {messages.map((msg) => {
                    const isOwn = msg.sender_id === user.user_id;
                    const sender = userMap.get(msg.sender_id);
                    const senderLabel =
                      sender?.anonymous_id ?? msg.sender_id.slice(0, 8);
                    return (
                      <MessageBubble
                        key={msg.id}
                        message={msg}
                        isOwn={isOwn}
                        senderLabel={senderLabel}
                      />
                    );
                  })}
                </AnimatePresence>
              )}
            </div>

            <div className="px-4 py-4 border-t border-white/10">
              <div className="flex items-center gap-2">
                <Avatar className="w-7 h-7 shrink-0">
                  <AvatarFallback className="text-[9px] bg-blue-500/30 text-blue-200 font-mono">
                    {getInitials(user.anonymous_id)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 relative">
                  <Input
                    ref={inputRef}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      rateLimitCooldown
                        ? "Cooling down…"
                        : isGlobal
                          ? "Message everyone…"
                          : `Message ${currentPartner?.anonymous_id ?? "…"}…`
                    }
                    disabled={rateLimitCooldown}
                    maxLength={500}
                    className="bg-white/10 border-white/20 text-white placeholder:text-white/30 focus-visible:ring-blue-500/40 rounded-full pr-10"
                    data-ocid="chat.input"
                  />
                  <span
                    className={`absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono ${
                      inputValue.length > 450 ? "text-red-400" : "text-white/20"
                    }`}
                  >
                    {inputValue.length > 400 ? `${inputValue.length}/500` : ""}
                  </span>
                </div>
                <Button
                  size="icon"
                  onClick={handleSend}
                  disabled={
                    !inputValue.trim() ||
                    rateLimitCooldown ||
                    sendMessage.isPending
                  }
                  className="shrink-0 rounded-full btn-blue-gradient border-0 hover:opacity-90 disabled:opacity-30"
                  data-ocid="chat.submit_button"
                >
                  {sendMessage.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
              {rateLimitCooldown && (
                <p
                  className="text-red-400/70 text-xs mt-2 px-1"
                  data-ocid="chat.error_state"
                >
                  Rate limit hit — wait a moment before sending again.
                </p>
              )}
            </div>
          </div>
        </div>
      </motion.dialog>
    </motion.div>
  );
}
