import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface ChatMessage {
    id: string;
    receiver_id?: string;
    content: string;
    sender_id: string;
    timestamp: bigint;
}
export type SendMessageError = {
    __kind__: "RateLimitExceeded";
    RateLimitExceeded: bigint;
} | {
    __kind__: "NotAuthenticated";
    NotAuthenticated: null;
} | {
    __kind__: "MessageTooLong";
    MessageTooLong: null;
} | {
    __kind__: "UserNotFound";
    UserNotFound: null;
};
export interface User {
    status: UserStatus;
    anonymous_id: string;
    created_at: bigint;
    last_active: bigint;
    user_id: string;
}
export interface AnonymousUser {
    anonymous_id: string;
    is_authenticated: boolean;
}
export interface MatchResult {
    partner_id: string;
    distance_km: number | null;
}
export enum UserStatus {
    Online = "Online",
    Offline = "Offline"
}
export interface backendInterface {
    deleteUser(userId: string): Promise<boolean>;
    getAllMessages(): Promise<Array<ChatMessage>>;
    getAllMessagesByReceiver(): Promise<Array<ChatMessage>>;
    getAllMessagesBySender(): Promise<Array<ChatMessage>>;
    getAllUsers(): Promise<Array<User>>;
    getAuthenticatedUser(anonymousId: string): Promise<User>;
    getConversationPartners(userId: string): Promise<Array<string>>;
    getDirectMessages(userId: string, otherUserId: string): Promise<Array<ChatMessage>>;
    getDirectMessagesWithUser(otherUserId: string): Promise<Array<ChatMessage>>;
    getGlobalMessages(limit: bigint): Promise<Array<ChatMessage>>;
    getMyUser(): Promise<User | null>;
    getUser(userId: string): Promise<User | null>;
    getUserByAnonymousId(anonymousId: string): Promise<User | null>;
    getUserCount(): Promise<bigint>;
    getUserStatus(userId: string): Promise<UserStatus>;
    registerOrGetUserByPrincipal(): Promise<User>;
    registerUser(): Promise<User>;
    sendMessage(userId: string, content: string, receiverId: string | null): Promise<{
        __kind__: "Ok";
        Ok: ChatMessage;
    } | {
        __kind__: "Err";
        Err: SendMessageError;
    }>;
    switchMyUserToAnonymousUser(): Promise<AnonymousUser>;
    updateStatus(userId: string, status: UserStatus): Promise<boolean>;
    updateLocation(userId: string, lat: number, lng: number): Promise<boolean>;
    joinMatchQueue(userId: string, lat: number | null, lng: number | null): Promise<MatchResult | null>;
    checkMatch(userId: string): Promise<MatchResult | null>;
    leaveMatchQueue(userId: string): Promise<void>;
    endRandomChat(userId: string, partnerId: string): Promise<void>;
    deleteMessage(msgId: string): Promise<boolean>;
}
