import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Check,
  Copy,
  Fingerprint,
  Loader2,
  LogOut,
  MessageSquare,
  Shield,
  Shuffle,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { toast } from "sonner";
import { type User, UserStatus } from "../backend";
import ChatPanel from "./ChatPanel";
import RandomChatPanel from "./RandomChatPanel";

function formatDate(ns: bigint) {
  const ms = Number(ns) / 1_000_000;
  return new Date(ms).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatRelative(ns: bigint) {
  const ms = Number(ns) / 1_000_000;
  const diff = Date.now() - ms;
  if (diff < 60000) return "Just now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

interface Props {
  user: User;
  userCount: bigint;
  isUpdatingStatus: boolean;
  onToggleStatus: () => void;
  onShowLanding: () => void;
  onRetry: () => void;
  isIIUser: boolean;
  onLogout?: () => void;
}

export default function Dashboard({
  user,
  userCount,
  isUpdatingStatus,
  onToggleStatus,
  onShowLanding,
  isIIUser,
  onLogout,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [randomOpen, setRandomOpen] = useState(false);
  const isOnline = user.status === UserStatus.Online;

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(user.anonymous_id);
      setCopied(true);
      toast.success("ID copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy. Please copy manually.");
    }
  };

  return (
    <div className="min-h-screen bg-background font-sans">
      {/* Header */}
      <header className="hero-bg border-b border-white/10 sticky top-0 z-40">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg btn-blue-gradient flex items-center justify-center">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold text-xl tracking-tight">
              AnonID
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-white/10 rounded-full px-3 py-1">
              <Users className="w-3.5 h-3.5 text-white/60" />
              <span className="text-white/70 text-xs">
                {userCount.toString()} users
              </span>
            </div>
            {/* Rastgele Sohbet button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setRandomOpen(true)}
              className="text-white/70 hover:text-white hover:bg-white/10 gap-2"
              data-ocid="dashboard.open_modal_button"
            >
              <Shuffle className="w-4 h-4" />
              <span className="hidden sm:inline">Rastgele</span>
            </Button>
            {/* Messages button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setChatOpen(true)}
              className="text-white/70 hover:text-white hover:bg-white/10 gap-2"
              data-ocid="dashboard.secondary_button"
            >
              <MessageSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Messages</span>
            </Button>
            {isIIUser ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={onLogout}
                className="text-white/60 hover:text-white hover:bg-white/10 gap-2"
                data-ocid="dashboard.delete_button"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Disconnect</span>
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={onShowLanding}
                className="text-white/60 hover:text-white hover:bg-white/10 gap-2"
                data-ocid="dashboard.link"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Hero ID display */}
      <section className="hero-bg hero-dots py-16 px-6">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center"
          >
            <div className="flex items-center justify-center gap-2 mb-4">
              <p className="text-white/50 text-xs font-semibold tracking-[0.25em] uppercase">
                Your Secure Anonymous ID
              </p>
              {isIIUser && (
                <span className="inline-flex items-center gap-1 bg-blue-500/20 border border-blue-400/30 rounded-full px-2 py-0.5 text-blue-300 text-xs font-semibold">
                  <Fingerprint className="w-3 h-3" />
                  Internet Identity
                </span>
              )}
            </div>
            <div className="inline-flex items-center gap-4 mb-6">
              <h1
                className="text-white font-extrabold tracking-tight"
                style={{
                  fontSize: "clamp(36px, 6vw, 64px)",
                  letterSpacing: "-0.02em",
                }}
                data-ocid="dashboard.card"
              >
                {user.anonymous_id}
              </h1>
              <button
                type="button"
                onClick={copyId}
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors border border-white/20"
                aria-label="Copy ID"
                data-ocid="dashboard.primary_button"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-success" />
                ) : (
                  <Copy className="w-4 h-4 text-white/70" />
                )}
              </button>
            </div>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isOnline ? "bg-success" : "bg-white/30"
                  }`}
                />
                <span
                  className={`text-sm font-semibold ${
                    isOnline ? "text-success" : "text-white/50"
                  }`}
                >
                  {isOnline ? "ONLINE" : "OFFLINE"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 transition-colors border border-white/20 rounded-full px-3 py-1 text-white/70 hover:text-white text-xs font-medium"
                data-ocid="hero.open_modal_button"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Open Chat
              </button>
              {/* Rastgele Sohbet hero button */}
              <button
                type="button"
                onClick={() => setRandomOpen(true)}
                className="inline-flex items-center gap-1.5 bg-purple-600/20 hover:bg-purple-600/30 transition-colors border border-purple-500/30 rounded-full px-3 py-1 text-purple-300 hover:text-purple-200 text-xs font-medium"
                data-ocid="hero.secondary_button"
              >
                <span className="relative flex w-2 h-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-400" />
                </span>
                Yabancıyla Konuş
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Stat cards */}
      <section className="bg-background px-6 py-12">
        <div className="max-w-5xl mx-auto">
          <div className="grid sm:grid-cols-3 gap-5 mb-8">
            {/* Status card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="bg-white rounded-2xl p-6 card-shadow"
              data-ocid="status.card"
            >
              <p className="text-[#6B7280] text-xs font-semibold tracking-[0.2em] uppercase mb-3">
                Status
              </p>
              <div className="flex items-center gap-3 mb-4">
                <span
                  className={`w-3 h-3 rounded-full ${
                    isOnline ? "bg-success" : "bg-gray-300"
                  }`}
                />
                <span className="text-[#101418] font-bold text-xl">
                  {isOnline ? "ONLINE" : "OFFLINE"}
                </span>
              </div>
              <Button
                onClick={onToggleStatus}
                disabled={isUpdatingStatus}
                size="sm"
                className={`w-full rounded-full text-white border-0 font-semibold ${
                  isOnline
                    ? "bg-gray-500 hover:bg-gray-600"
                    : "btn-blue-gradient hover:opacity-90"
                } transition-all`}
                data-ocid="status.toggle"
              >
                {isUpdatingStatus ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : isOnline ? (
                  <WifiOff className="w-4 h-4 mr-2" />
                ) : (
                  <Wifi className="w-4 h-4 mr-2" />
                )}
                {isOnline ? "Go Offline" : "Go Online"}
              </Button>
            </motion.div>

            {/* Join Date card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="bg-white rounded-2xl p-6 card-shadow"
              data-ocid="joindate.card"
            >
              <p className="text-[#6B7280] text-xs font-semibold tracking-[0.2em] uppercase mb-3">
                Join Date
              </p>
              <p className="text-[#101418] font-bold text-xl mb-1">
                {formatDate(user.created_at)}
              </p>
              <p className="text-[#6B7280] text-sm">Member since</p>
            </motion.div>

            {/* Last Active card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="bg-white rounded-2xl p-6 card-shadow"
              data-ocid="lastactive.card"
            >
              <p className="text-[#6B7280] text-xs font-semibold tracking-[0.2em] uppercase mb-3">
                Last Active
              </p>
              <p className="text-[#101418] font-bold text-xl mb-1">
                {formatRelative(user.last_active)}
              </p>
              <p className="text-[#6B7280] text-sm">Activity timestamp</p>
            </motion.div>
          </div>

          {/* Account Details */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="bg-white rounded-2xl p-6 card-shadow"
          >
            <p className="text-[#6B7280] text-xs font-semibold tracking-[0.2em] uppercase mb-4">
              Account Details
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <p className="text-[#6B7280] text-xs mb-1">Anonymous ID</p>
                <div className="flex items-center gap-2">
                  <p className="text-[#101418] font-bold text-lg font-mono">
                    {user.anonymous_id}
                  </p>
                  <button
                    type="button"
                    onClick={copyId}
                    className="p-1 rounded hover:bg-gray-100 transition-colors"
                    aria-label="Copy anonymous ID"
                    data-ocid="id.primary_button"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-success" />
                    ) : (
                      <Copy className="w-4 h-4 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <p className="text-[#6B7280] text-xs mb-1">System User ID</p>
                <p className="text-[#101418] font-mono text-sm truncate opacity-60">
                  {user.user_id}
                </p>
              </div>
              <div>
                <p className="text-[#6B7280] text-xs mb-1">Session Type</p>
                {isIIUser ? (
                  <Badge className="bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-100 gap-1">
                    <Fingerprint className="w-3 h-3" />
                    Internet Identity
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="gap-1">
                    <Shield className="w-3 h-3" />
                    Anonymous
                  </Badge>
                )}
              </div>
            </div>
          </motion.div>

          {/* Privacy notice / Logout */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="mt-6 text-center"
          >
            {isIIUser ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onLogout}
                className="gap-2 text-red-500 border-red-200 hover:bg-red-50 hover:border-red-300"
                data-ocid="account.delete_button"
              >
                <LogOut className="w-4 h-4" />
                Disconnect Internet Identity
              </Button>
            ) : (
              <p className="text-muted-foreground text-sm inline-flex items-center gap-2">
                <Shield className="w-4 h-4" />
                Your session is stored locally. No personal data is collected.
              </p>
            )}
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer-bg py-8 px-6 mt-auto">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded btn-blue-gradient flex items-center justify-center">
              <Shield className="w-3 h-3 text-white" />
            </div>
            <span className="text-white/50 text-sm">AnonID</span>
          </div>
          <p className="text-white/30 text-sm">
            &copy; {new Date().getFullYear()}. Built with ❤️ using{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(typeof window !== "undefined" ? window.location.hostname : "")}`}
              className="text-white/50 hover:text-white/70 transition-colors"
              target="_blank"
              rel="noopener noreferrer"
            >
              caffeine.ai
            </a>
          </p>
          <Button
            variant="ghost"
            size="sm"
            onClick={isIIUser ? onLogout : onShowLanding}
            className="text-white/40 hover:text-white/70 hover:bg-white/5 gap-2"
            data-ocid="footer.secondary_button"
          >
            <LogOut className="w-4 h-4" />
            {isIIUser ? "Disconnect" : "View Landing"}
          </Button>
        </div>
      </footer>

      {/* Chat Panel */}
      <AnimatePresence>
        {chatOpen && (
          <ChatPanel user={user} onClose={() => setChatOpen(false)} />
        )}
      </AnimatePresence>

      {/* Random Chat Panel */}
      <AnimatePresence>
        {randomOpen && (
          <RandomChatPanel user={user} onClose={() => setRandomOpen(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
