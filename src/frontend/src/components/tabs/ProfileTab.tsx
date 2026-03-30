import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Copy, LogOut, Share2, Trash2, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { UserStatus } from "../../backend";
import type { User } from "../../backend";
import { useGetUserCount } from "../../hooks/useQueries";

interface Props {
  user: User;
  userCount: bigint;
  isUpdatingStatus: boolean;
  onToggleStatus: () => void;
  onShowLanding: () => void;
  isIIUser: boolean;
  onLogout: () => void;
}

export default function ProfileTab({
  user,
  isUpdatingStatus,
  onToggleStatus,
  onShowLanding,
  isIIUser,
  onLogout,
}: Props) {
  const [copying, setCopying] = useState(false);
  const { data: liveCount } = useGetUserCount();

  const isOnline = user.status === UserStatus.Online;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(user.anonymous_id);
      setCopying(true);
      toast.success("Copied!");
      setTimeout(() => setCopying(false), 1500);
    } catch {
      toast.error("Copy failed");
    }
  }

  async function handleShare() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "My AnonID",
          text: user.anonymous_id,
        });
      } catch {
        // user cancelled or not supported
        handleCopy();
      }
    } else {
      handleCopy();
    }
  }

  const userCountDisplay = liveCount ? Number(liveCount).toLocaleString() : "…";

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-5 py-6 space-y-6">
        {/* ID Card */}
        <div className="rounded-2xl bg-zinc-900/80 border border-white/8 p-6 text-center">
          <p className="text-white/30 text-xs font-medium uppercase tracking-widest mb-3">
            Your Anonymous ID
          </p>
          <p
            className="text-white font-mono text-4xl font-bold tracking-wider leading-none"
            data-ocid="profile.card"
          >
            {user.anonymous_id}
          </p>

          <div className="flex items-center justify-center gap-2 mt-5">
            <Button
              onClick={handleCopy}
              size="sm"
              className="gap-2 rounded-full bg-white/10 hover:bg-white/20 border-0 text-white text-xs h-9"
              data-ocid="profile.primary_button"
            >
              <Copy className="w-3.5 h-3.5" />
              {copying ? "Copied!" : "Copy"}
            </Button>
            <Button
              onClick={handleShare}
              size="sm"
              className="gap-2 rounded-full bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/25 text-indigo-300 text-xs h-9"
              data-ocid="profile.secondary_button"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </Button>
          </div>
        </div>

        {/* Status toggle */}
        <div className="rounded-2xl bg-zinc-900/80 border border-white/8 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span
                className={`w-2.5 h-2.5 rounded-full transition-colors ${
                  isOnline
                    ? "bg-green-400 shadow-sm shadow-green-400/60"
                    : "bg-white/20"
                }`}
              />
              <div>
                <p className="text-white text-sm font-medium">
                  {isOnline ? "Online" : "Offline"}
                </p>
                <p className="text-white/30 text-xs">
                  {isOnline ? "Visible to others" : "Hidden from Discover"}
                </p>
              </div>
            </div>
            <Switch
              checked={isOnline}
              onCheckedChange={onToggleStatus}
              disabled={isUpdatingStatus}
              className="data-[state=checked]:bg-green-500"
              data-ocid="profile.switch"
            />
          </div>
        </div>

        {/* Settings */}
        <div className="rounded-2xl bg-zinc-900/80 border border-white/8 overflow-hidden">
          <p className="text-white/25 text-[10px] font-semibold tracking-widest uppercase px-5 pt-4 pb-2">
            Settings
          </p>

          {isIIUser && (
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-5 py-4 hover:bg-white/5 transition-colors border-t border-white/6"
              data-ocid="profile.secondary_button"
            >
              <LogOut className="w-4 h-4 text-white/40" />
              <span className="text-white/70 text-sm">
                Disconnect Internet Identity
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onShowLanding}
            className="w-full flex items-center gap-3 px-5 py-4 hover:bg-white/5 transition-colors border-t border-white/6"
            data-ocid="profile.delete_button"
          >
            <Trash2 className="w-4 h-4 text-red-400/60" />
            <span className="text-red-400/70 text-sm">Leave / Reset</span>
          </button>
        </div>

        {/* User count */}
        <div className="flex items-center justify-center gap-2 py-2">
          <Users className="w-3.5 h-3.5 text-white/20" />
          <span className="text-white/25 text-xs">
            {userCountDisplay} users worldwide
          </span>
        </div>

        {/* Footer */}
        <p className="text-center text-white/15 text-xs pb-2">
          © {new Date().getFullYear()}. Built with love using{" "}
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(typeof window !== "undefined" ? window.location.hostname : "")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-white/30 transition-colors"
          >
            caffeine.ai
          </a>
        </p>
      </div>
    </div>
  );
}
