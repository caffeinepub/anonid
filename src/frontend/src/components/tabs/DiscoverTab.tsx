import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Ghost, MessageSquare } from "lucide-react";
import { motion } from "motion/react";
import { useMemo } from "react";
import { UserStatus } from "../../backend";
import { useAllUsers } from "../../hooks/useQueries";

interface Props {
  currentUserId: string;
  onStartChat: (userId: string) => void;
}

function getInitials(anonymousId: string) {
  const digits = anonymousId.replace(/\D/g, "");
  return digits.slice(-2) || "??";
}

export default function DiscoverTab({ currentUserId, onStartChat }: Props) {
  const { data: allUsers = [], isLoading } = useAllUsers(true);

  const onlineUsers = useMemo(
    () =>
      allUsers
        .filter(
          (u) => u.status === UserStatus.Online && u.user_id !== currentUserId,
        )
        .slice(0, 20),
    [allUsers, currentUserId],
  );

  if (isLoading) {
    return (
      <div
        className="h-full flex items-center justify-center"
        data-ocid="discover.loading_state"
      >
        <div className="w-8 h-8 rounded-full border-2 border-white/10 border-t-indigo-400 animate-spin" />
      </div>
    );
  }

  if (onlineUsers.length === 0) {
    return (
      <div
        className="h-full flex flex-col items-center justify-center gap-4 px-8 text-center"
        data-ocid="discover.empty_state"
      >
        <Ghost className="w-12 h-12 text-white/15" />
        <p className="text-white/30 text-sm">No one online right now</p>
        <p className="text-white/20 text-xs">Share your ID to invite others</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="px-4 py-4">
        <div className="flex items-center gap-2 mb-4">
          <span className="w-2 h-2 rounded-full bg-green-400 shadow-sm shadow-green-400/50" />
          <span className="text-white/50 text-xs font-medium">
            {onlineUsers.length} online now
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {onlineUsers.map((u, idx) => (
            <motion.button
              key={u.user_id}
              type="button"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04, duration: 0.2 }}
              onClick={() => onStartChat(u.user_id)}
              className="group relative flex flex-col items-center gap-3 p-4 rounded-2xl bg-zinc-900/80 border border-white/6 hover:border-indigo-400/30 hover:bg-zinc-800/80 transition-all text-left active:scale-95"
              data-ocid={`discover.item.${idx + 1}`}
            >
              <div className="relative">
                <Avatar className="w-12 h-12">
                  <AvatarFallback className="bg-indigo-500/20 text-indigo-200 font-mono text-sm font-bold">
                    {getInitials(u.anonymous_id)}
                  </AvatarFallback>
                </Avatar>
                <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-green-400 border-2 border-zinc-900 shadow-sm shadow-green-400/50" />
              </div>

              <div className="text-center min-w-0 w-full">
                <p className="text-white font-mono text-xs font-semibold truncate">
                  {u.anonymous_id}
                </p>
                <p className="text-green-400 text-[10px] mt-0.5">Online</p>
              </div>

              <div className="flex items-center gap-1 mt-auto px-3 py-1.5 rounded-full bg-indigo-500/15 border border-indigo-400/20 group-hover:bg-indigo-500/25 transition-colors">
                <MessageSquare className="w-3 h-3 text-indigo-300" />
                <span className="text-indigo-300 text-[10px] font-medium">
                  Message
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
