import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { UserStatus } from "../backend";
import { useActor } from "./useActor";

export function useGetUser(userId: string | null) {
  const { actor, isFetching } = useActor();
  return useQuery({
    queryKey: ["user", userId],
    queryFn: async () => {
      if (!actor || !userId) return null;
      return actor.getUser(userId);
    },
    enabled: !!actor && !isFetching && !!userId,
    retry: 2,
  });
}

export function useGetMyUser(enabled: boolean) {
  const { actor, isFetching } = useActor();
  return useQuery({
    queryKey: ["myUser"],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getMyUser();
    },
    enabled: !!actor && !isFetching && enabled,
    retry: 2,
  });
}

export function useGetUserCount() {
  const { actor, isFetching } = useActor();
  return useQuery({
    queryKey: ["userCount"],
    queryFn: async () => {
      if (!actor) return BigInt(0);
      return actor.getUserCount();
    },
    enabled: !!actor && !isFetching,
    refetchInterval: 30000,
  });
}

export function useRegisterUser() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Not connected");
      return actor.registerUser();
    },
    onSuccess: (user) => {
      qc.setQueryData(["user", user.user_id], user);
      qc.invalidateQueries({ queryKey: ["userCount"] });
    },
  });
}

export function useRegisterOrGetUserByPrincipal() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Not connected");
      return actor.registerOrGetUserByPrincipal();
    },
    onSuccess: (user) => {
      qc.setQueryData(["myUser"], user);
      qc.invalidateQueries({ queryKey: ["userCount"] });
    },
  });
}

export function useUpdateStatus() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      status,
    }: { userId: string; status: UserStatus }) => {
      if (!actor) throw new Error("Not connected");
      return actor.updateStatus(userId, status);
    },
    onSuccess: (_result, { userId, status }) => {
      qc.setQueryData(["user", userId], (old: any) =>
        old ? { ...old, status } : old,
      );
      qc.setQueryData(["myUser"], (old: any) =>
        old ? { ...old, status } : old,
      );
    },
  });
}

// ─── Chat hooks ──────────────────────────────────────────────────────────────

export function useGlobalMessages(enabled: boolean) {
  const { actor, isFetching } = useActor();
  return useQuery({
    queryKey: ["globalMessages"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getGlobalMessages(BigInt(100));
    },
    enabled: !!actor && !isFetching && enabled,
    refetchInterval: enabled ? 2000 : false,
  });
}

export function useDirectMessages(
  otherUserId: string | null,
  enabled: boolean,
) {
  const { actor, isFetching } = useActor();
  return useQuery({
    queryKey: ["directMessages", otherUserId],
    queryFn: async () => {
      if (!actor || !otherUserId) return [];
      return actor.getDirectMessagesWithUser(otherUserId);
    },
    enabled: !!actor && !isFetching && enabled && !!otherUserId,
    refetchInterval: enabled ? 3000 : false,
  });
}

// Derive conversation partners from sent/received messages
export function useMyMessages(enabled: boolean) {
  const { actor, isFetching } = useActor();
  return useQuery({
    queryKey: ["myMessages"],
    queryFn: async () => {
      if (!actor) return [];
      const [sent, received] = await Promise.all([
        actor.getAllMessagesBySender(),
        actor.getAllMessagesByReceiver(),
      ]);
      return [...sent, ...received];
    },
    enabled: !!actor && !isFetching && enabled,
    refetchInterval: enabled ? 5000 : false,
  });
}

export function useAllUsers(enabled: boolean) {
  const { actor, isFetching } = useActor();
  return useQuery({
    queryKey: ["allUsers"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getAllUsers();
    },
    enabled: !!actor && !isFetching && enabled,
    refetchInterval: enabled ? 10000 : false,
  });
}

export function useSendMessage() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      content,
      receiverId,
    }: {
      content: string;
      receiverId: string | null;
    }) => {
      if (!actor) throw new Error("Not connected");
      return actor.sendMessage(content, receiverId);
    },
    onSuccess: (result, { receiverId }) => {
      if (result.__kind__ === "Ok") {
        if (!receiverId) {
          qc.invalidateQueries({ queryKey: ["globalMessages"] });
        } else {
          qc.invalidateQueries({
            queryKey: ["directMessages", receiverId],
          });
          qc.invalidateQueries({ queryKey: ["myMessages"] });
        }
      }
    },
  });
}
