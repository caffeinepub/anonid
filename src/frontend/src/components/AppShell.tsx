import { MessageSquare, Shuffle, User, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { User as UserType } from "../backend";
import ChatPanel from "./ChatPanel";
import RandomChatPanel from "./RandomChatPanel";
import DiscoverTab from "./tabs/DiscoverTab";
import ProfileTab from "./tabs/ProfileTab";

type Tab = "chat" | "random" | "discover" | "profile";

interface Props {
  user: UserType;
  userCount: bigint;
  isUpdatingStatus: boolean;
  onToggleStatus: () => void;
  onShowLanding: () => void;
  onRetry: () => void;
  isIIUser: boolean;
  onLogout: () => void;
}

const TAB_LABELS: Record<Tab, string> = {
  chat: "Chat",
  random: "Random",
  discover: "Discover",
  profile: "Profile",
};

export default function AppShell({
  user,
  userCount,
  isUpdatingStatus,
  onToggleStatus,
  onShowLanding,
  isIIUser,
  onLogout,
}: Props) {
  const [activeTab, setActiveTab] = useState<Tab>("discover");
  const [dmTarget, setDmTarget] = useState<string | null>(null);

  function handleStartChat(userId: string) {
    setDmTarget(userId);
    setActiveTab("chat");
  }

  function handleCloseChat() {
    setActiveTab("discover");
    setDmTarget(null);
  }

  function handleCloseRandom() {
    setActiveTab("discover");
  }

  const isFullscreen = activeTab === "chat" || activeTab === "random";

  return (
    <div className="min-h-screen hero-bg flex items-center justify-center">
      <div className="relative w-full max-w-md mx-auto h-screen flex flex-col overflow-hidden">
        {/* Top bar */}
        {!isFullscreen && (
          <header className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-white/8 bg-black/40 backdrop-blur-sm">
            <h1 className="text-white font-bold text-base tracking-tight">
              {TAB_LABELS[activeTab]}
            </h1>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-green-400 shadow-sm shadow-green-400/50" />
              <span className="text-white/40 text-xs font-mono">
                {user.anonymous_id.slice(-7)}
              </span>
            </div>
          </header>
        )}

        {/* Tab content */}
        <main className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            {activeTab === "discover" && (
              <motion.div
                key="discover"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="h-full"
              >
                <DiscoverTab
                  currentUserId={user.user_id}
                  onStartChat={handleStartChat}
                />
              </motion.div>
            )}

            {activeTab === "profile" && (
              <motion.div
                key="profile"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="h-full"
              >
                <ProfileTab
                  user={user}
                  userCount={userCount}
                  isUpdatingStatus={isUpdatingStatus}
                  onToggleStatus={onToggleStatus}
                  onShowLanding={onShowLanding}
                  isIIUser={isIIUser}
                  onLogout={onLogout}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Chat panel — full screen overlay */}
          <AnimatePresence>
            {activeTab === "chat" && (
              <ChatPanel
                key={dmTarget ?? "chat"}
                user={user}
                onClose={handleCloseChat}
                initialView={
                  dmTarget
                    ? { type: "dm", partnerId: dmTarget }
                    : { type: "global" }
                }
              />
            )}
          </AnimatePresence>

          {/* Random panel — full screen overlay */}
          <AnimatePresence>
            {activeTab === "random" && (
              <RandomChatPanel user={user} onClose={handleCloseRandom} />
            )}
          </AnimatePresence>
        </main>

        {/* Bottom navigation */}
        {!isFullscreen && (
          <nav
            className="shrink-0 flex items-stretch bg-zinc-900/95 border-t border-white/8 backdrop-blur-md"
            data-ocid="nav.panel"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            {(
              [
                {
                  id: "chat" as Tab,
                  icon: MessageSquare,
                  label: "Chat",
                  ocid: "nav.chat.link",
                },
                {
                  id: "random" as Tab,
                  icon: Shuffle,
                  label: "Random",
                  ocid: "nav.random.link",
                },
                {
                  id: "discover" as Tab,
                  icon: Users,
                  label: "Discover",
                  ocid: "nav.discover.link",
                },
                {
                  id: "profile" as Tab,
                  icon: User,
                  label: "Profile",
                  ocid: "nav.profile.link",
                },
              ] as const
            ).map(({ id, icon: Icon, label, ocid }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="flex-1 flex flex-col items-center justify-center gap-1 py-3 min-h-[56px] transition-all relative"
                  data-ocid={ocid}
                >
                  {isActive && (
                    <motion.div
                      layoutId="nav-indicator"
                      className="absolute inset-x-2 top-0 h-0.5 rounded-b-full bg-indigo-400"
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 35,
                      }}
                    />
                  )}
                  <motion.div
                    animate={{
                      scale: isActive ? 1.15 : 1,
                      color: isActive ? "#818cf8" : "rgba(255,255,255,0.35)",
                    }}
                    transition={{ duration: 0.18 }}
                  >
                    <Icon className="w-5 h-5" />
                  </motion.div>
                  <span
                    className="text-[10px] font-medium tracking-wide transition-colors"
                    style={{
                      color: isActive ? "#818cf8" : "rgba(255,255,255,0.35)",
                    }}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </div>
  );
}
