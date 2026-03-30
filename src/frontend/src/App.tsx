import { Toaster } from "@/components/ui/sonner";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { UserStatus } from "./backend";
import AppShell from "./components/AppShell";
import LandingPage from "./components/LandingPage";
import { useInternetIdentity } from "./hooks/useInternetIdentity";
import {
  useGetMyUser,
  useGetUser,
  useGetUserCount,
  useRegisterOrGetUserByPrincipal,
  useRegisterUser,
  useUpdateStatus,
} from "./hooks/useQueries";

const STORAGE_KEY = "anonid_user_id";
const II_SESSION_KEY = "anonid_ii_session";

export default function App() {
  const {
    identity,
    login,
    clear,
    isLoggingIn,
    isInitializing: isIIInitializing,
  } = useInternetIdentity();

  const isIIIdentity =
    !!identity && identity.getPrincipal().toString() !== "2vxsx-fae";

  const [userId, setUserId] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEY),
  );
  const [showLanding, setShowLanding] = useState(false);

  // Anonymous flow
  const {
    data: anonUser,
    isLoading: anonUserLoading,
    isError: anonUserError,
    refetch: anonRefetch,
  } = useGetUser(isIIIdentity ? null : userId);

  // II flow
  const {
    data: iiUser,
    isLoading: iiUserLoading,
    refetch: iiRefetch,
  } = useGetMyUser(isIIIdentity);

  const { data: userCount } = useGetUserCount();
  const registerMutation = useRegisterUser();
  const registerOrGetByPrincipalMutation = useRegisterOrGetUserByPrincipal();
  const updateStatusMutation = useUpdateStatus();

  // Keep a stable ref to the mutateAsync so we can call it from the effect
  // without adding the unstable mutation object to deps
  const iiRegisterRef = useRef(registerOrGetByPrincipalMutation.mutateAsync);
  iiRegisterRef.current = registerOrGetByPrincipalMutation.mutateAsync;

  // Auto-register II user when identity is available but no user yet
  useEffect(() => {
    if (
      isIIIdentity &&
      !isIIInitializing &&
      !iiUserLoading &&
      iiUser === null
    ) {
      iiRegisterRef
        .current()
        .then(() => {
          localStorage.setItem(II_SESSION_KEY, "true");
          toast.success("Welcome! Logged in with Internet Identity.");
        })
        .catch(() => {
          toast.error("Failed to register with Internet Identity.");
        });
    }
  }, [isIIIdentity, isIIInitializing, iiUserLoading, iiUser]);

  // If stored anon userId but user not found (canister reset), clear and show landing
  useEffect(() => {
    if (
      !isIIIdentity &&
      userId &&
      !anonUserLoading &&
      !anonUser &&
      !anonUserError
    ) {
      localStorage.removeItem(STORAGE_KEY);
      setUserId(null);
    }
  }, [isIIIdentity, userId, anonUser, anonUserLoading, anonUserError]);

  const handleJoin = useCallback(async () => {
    try {
      const newUser = await registerMutation.mutateAsync();
      localStorage.setItem(STORAGE_KEY, newUser.user_id);
      setUserId(newUser.user_id);
      setShowLanding(false);
      toast.success("Welcome! Your anonymous ID is ready.");
    } catch {
      toast.error("Failed to register. Please try again.");
    }
  }, [registerMutation]);

  const handleIILogin = useCallback(async () => {
    try {
      await login();
    } catch {
      toast.error("Internet Identity login failed.");
    }
  }, [login]);

  const handleLogout = useCallback(() => {
    clear();
    localStorage.removeItem(II_SESSION_KEY);
    setShowLanding(false);
  }, [clear]);

  const handleToggleStatus = useCallback(async () => {
    const user = isIIIdentity ? iiUser : anonUser;
    if (!user) return;
    const newStatus =
      user.status === UserStatus.Online
        ? UserStatus.Offline
        : UserStatus.Online;
    try {
      await updateStatusMutation.mutateAsync({
        userId: user.user_id,
        status: newStatus,
      });
      toast.success(`Status updated to ${newStatus}`);
    } catch {
      toast.error("Failed to update status.");
    }
  }, [isIIIdentity, iiUser, anonUser, updateStatusMutation]);

  const activeUser = isIIIdentity ? iiUser : anonUser;

  const isInitializing =
    isIIInitializing ||
    (!isIIIdentity && !!userId && anonUserLoading) ||
    (isIIIdentity && iiUserLoading);

  const isRegisteringII = registerOrGetByPrincipalMutation.isPending;
  const isLoggedIn = !!activeUser && !showLanding;
  const isJoining = registerMutation.isPending;

  return (
    <>
      <Toaster position="top-right" />
      <AnimatePresence mode="wait">
        {isInitializing || isRegisteringII ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="min-h-screen hero-bg flex items-center justify-center"
            data-ocid="app.loading_state"
          >
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 rounded-full border-2 border-white/20 border-t-white animate-spin" />
              <p className="text-white/60 text-sm tracking-wide">
                {isRegisteringII
                  ? "Connecting with Internet Identity…"
                  : "Restoring your session…"}
              </p>
            </div>
          </motion.div>
        ) : isLoggedIn && activeUser ? (
          <motion.div
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <AppShell
              user={activeUser}
              userCount={userCount ?? BigInt(0)}
              isUpdatingStatus={updateStatusMutation.isPending}
              onToggleStatus={handleToggleStatus}
              onShowLanding={() => setShowLanding(true)}
              onRetry={isIIIdentity ? iiRefetch : anonRefetch}
              isIIUser={isIIIdentity}
              onLogout={handleLogout}
            />
          </motion.div>
        ) : (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <LandingPage
              onJoin={handleJoin}
              isJoining={isJoining}
              userCount={userCount ?? BigInt(0)}
              onIILogin={handleIILogin}
              isIILoggingIn={isLoggingIn}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
