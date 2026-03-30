import Map "mo:core/Map";
import Int "mo:core/Int";
import List "mo:core/List";
import Float "mo:core/Float";
import Nat "mo:core/Nat";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Text "mo:core/Text";
import Time "mo:core/Time";


actor {
  type User = {
    user_id : Text;
    anonymous_id : Text;
    created_at : Int;
    last_active : Int;
    status : UserStatus;
  };

  type ChatMessage = {
    id : Text;
    sender_id : Text;
    receiver_id : ?Text;
    content : Text;
    timestamp : Int;
  };

  type SendMessageError = {
    #UserNotFound;
    #RateLimitExceeded : Nat;
    #NotAuthenticated;
    #MessageTooLong;
  };

  type Location = {
    lat : Float;
    lng : Float;
  };

  type MatchResult = {
    partner_id : Text;
    distance_km : ?Float;
  };

  module ChatMessage {
    public func compare(a : ChatMessage, b : ChatMessage) : { #equal; #less; #greater } {
      Int.compare(a.timestamp, b.timestamp);
    };
  };

  module User {
    public func compare(a : User, b : User) : { #equal; #less; #greater } {
      Text.compare(a.user_id, b.user_id);
    };
  };

  type UserStatus = {
    #Online;
    #Offline;
  };

  public type AnonymousUser = {
    anonymous_id : Text;
    is_authenticated : Bool;
  };

  let users = Map.empty<Text, User>();
  let anonymousIds = Map.empty<Text, Text>();
  let principalUsers = Map.empty<Text, Text>();

  let messages = Map.empty<Text, ChatMessage>();
  var globalMessages = List.empty<ChatMessage>();
  let messagesByConversation = Map.empty<Text, List.List<ChatMessage>>();
  let userRateLimits = Map.empty<Text, List.List<Int>>();

  // --- Location ---
  let userLocations = Map.empty<Text, Location>();

  // --- Matching queue: (userId, joinedAt, ?location) ---
  var matchQueue = List.empty<(Text, Int, ?Location)>();
  // Active matches: userId -> MatchResult
  let activeMatches = Map.empty<Text, MatchResult>();

  let messageLimit = 500;
  let queueTimeoutNs : Int = 10_000_000_000; // 10 seconds
  let nearbyRadiusKm : Float = 50.0;

  var userCounter = 0;
  var messageCounter = 0;

  func generateUUID() : Text {
    let timestamp = Time.now();
    let uuid = timestamp.toText() # "_" # userCounter.toText();
    userCounter += 1;
    uuid;
  };

  func generateMsgId() : Text {
    let timestamp = Time.now();
    let id = timestamp.toText() # "_msg_" # messageCounter.toText();
    messageCounter += 1;
    id;
  };

  func generateAnonymousId() : Text {
    let timestamp = Int.abs(Time.now());
    let digits = timestamp % 10000000;
    let part1 : Nat = 100 + (digits / 10000);
    let part2 : Nat = 1000 + (digits % 10000);
    "+777 " # part1.toText() # " " # part2.toText();
  };

  func generateUniqueAnonymousId() : Text {
    var anonId = generateAnonymousId();
    while (anonymousIds.containsKey(anonId)) {
      anonId := generateAnonymousId();
    };
    anonId;
  };

  func createNewUser() : User {
    let userId = generateUUID();
    let anonymousId = generateUniqueAnonymousId();
    let now = Time.now();
    let user : User = {
      user_id = userId;
      anonymous_id = anonymousId;
      created_at = now;
      last_active = now;
      status = #Offline;
    };
    users.add(userId, user);
    anonymousIds.add(anonymousId, userId);
    user;
  };

  public shared func registerUser() : async User {
    createNewUser();
  };

  public shared ({ caller }) func registerOrGetUserByPrincipal() : async User {
    let principalText = caller.toText();
    switch (principalUsers.get(principalText)) {
      case (?userId) {
        switch (users.get(userId)) {
          case (?user) {
            let updatedUser : User = { user with last_active = Time.now() };
            users.add(userId, updatedUser);
            updatedUser;
          };
          case (null) {
            let newUser = createNewUser();
            principalUsers.add(principalText, newUser.user_id);
            newUser;
          };
        };
      };
      case (null) {
        let newUser = createNewUser();
        principalUsers.add(principalText, newUser.user_id);
        newUser;
      };
    };
  };

  public shared ({ caller }) func getMyUser() : async ?User {
    let principalText = caller.toText();
    switch (principalUsers.get(principalText)) {
      case (?userId) {
        switch (users.get(userId)) {
          case (?user) {
            let updatedUser : User = { user with last_active = Time.now() };
            users.add(userId, updatedUser);
            ?updatedUser;
          };
          case (null) { null };
        };
      };
      case (null) { null };
    };
  };

  public shared func getUser(userId : Text) : async ?User {
    switch (users.get(userId)) {
      case (null) { null };
      case (?user) {
        let updatedUser : User = { user with last_active = Time.now() };
        users.add(userId, updatedUser);
        ?updatedUser;
      };
    };
  };

  public shared func updateStatus(userId : Text, status : UserStatus) : async Bool {
    switch (users.get(userId)) {
      case (null) { false };
      case (?user) {
        let updatedUser : User = { user with status; last_active = Time.now() };
        users.add(userId, updatedUser);
        true;
      };
    };
  };

  public query func getUserCount() : async Nat { users.size() };

  public query func getAllUsers() : async [User] {
    users.values().toArray().sort();
  };

  // ---- Location ----

  public shared func updateLocation(userId : Text, lat : Float, lng : Float) : async Bool {
    switch (users.get(userId)) {
      case (null) { false };
      case (?_user) {
        userLocations.add(userId, { lat; lng });
        true;
      };
    };
  };

  // Haversine distance in km
  func haversineKm(a : Location, b : Location) : Float {
    let r : Float = 6371.0;
    let pi : Float = 3.14159265358979;
    let dLat = (b.lat - a.lat) * pi / 180.0;
    let dLng = (b.lng - a.lng) * pi / 180.0;
    let sinDLat = Float.sin(dLat / 2.0);
    let sinDLng = Float.sin(dLng / 2.0);
    let aLat = Float.cos(a.lat * pi / 180.0);
    let bLat = Float.cos(b.lat * pi / 180.0);
    let h = sinDLat * sinDLat + aLat * bLat * sinDLng * sinDLng;
    let c = 2.0 * Float.arctan2(Float.sqrt(h), Float.sqrt(1.0 - h));
    r * c;
  };

  // ---- Matching Queue ----

  func purgeStaleQueue() {
    let now = Time.now();
    let fresh = List.empty<(Text, Int, ?Location)>();
    for ((uid, joinedAt, loc) in matchQueue.values()) {
      if (now - joinedAt <= queueTimeoutNs) {
        fresh.add((uid, joinedAt, loc));
      };
    };
    matchQueue := fresh;
  };

  // Join queue with optional location. Returns MatchResult if matched immediately.
  public shared func joinMatchQueue(userId : Text, lat : ?Float, lng : ?Float) : async ?MatchResult {
    // If already matched, return existing match
    switch (activeMatches.get(userId)) {
      case (?result) { return ?result };
      case (null) {};
    };

    purgeStaleQueue();

    // Build my location
    let myLoc : ?Location = switch (lat, lng) {
      case (?la, ?ln) { ?{ lat = la; lng = ln } };
      case _ { userLocations.get(userId) };
    };

    // Store location if provided
    switch (myLoc) {
      case (?loc) { userLocations.add(userId, loc) };
      case (null) {};
    };

    // Remove self from queue if already present
    let withoutSelf = List.empty<(Text, Int, ?Location)>();
    for ((uid, t, l) in matchQueue.values()) {
      if (uid != userId) { withoutSelf.add((uid, t, l)) };
    };
    matchQueue := withoutSelf;

    // Try to find best match: prefer nearby if locations available
    var bestUid : ?Text = null;
    var bestDist : ?Float = null;
    var bestIdx : Nat = 0;
    var idx : Nat = 0;

    let qArr = matchQueue.values().toArray();
    for ((uid, _t, candidateLoc) in qArr.vals()) {
      if (not activeMatches.containsKey(uid)) {
        switch (myLoc, candidateLoc) {
          case (?myL, ?candL) {
            let dist = haversineKm(myL, candL);
            switch (bestDist) {
              case (?bd) {
                if (dist < bd) {
                  bestUid := ?uid;
                  bestDist := ?dist;
                  bestIdx := idx;
                };
              };
              case (null) {
                bestUid := ?uid;
                bestDist := ?dist;
                bestIdx := idx;
              };
            };
          };
          case _ {
            if (bestUid == null) {
              bestUid := ?uid;
              bestDist := null;
              bestIdx := idx;
            };
          };
        };
      };
      idx += 1;
    };

    switch (bestUid) {
      case (?partnerId) {
        // Build results
        let myResult : MatchResult = { partner_id = partnerId; distance_km = bestDist };
        let partnerResult : MatchResult = { partner_id = userId; distance_km = bestDist };
        activeMatches.add(userId, myResult);
        activeMatches.add(partnerId, partnerResult);

        // Remove partner from queue
        let remaining = List.empty<(Text, Int, ?Location)>();
        for ((uid, t, l) in matchQueue.values()) {
          if (uid != partnerId) { remaining.add((uid, t, l)) };
        };
        matchQueue := remaining;

        ?myResult;
      };
      case (null) {
        // No match, join queue
        matchQueue.add((userId, Time.now(), myLoc));
        null;
      };
    };
  };

  // Poll for match result
  public query func checkMatch(userId : Text) : async ?MatchResult {
    activeMatches.get(userId);
  };

  // Leave queue
  public shared func leaveMatchQueue(userId : Text) : async () {
    let without = List.empty<(Text, Int, ?Location)>();
    for ((uid, t, l) in matchQueue.values()) {
      if (uid != userId) { without.add((uid, t, l)) };
    };
    matchQueue := without;
  };

  // End random chat session
  public shared func endRandomChat(userId : Text, partnerId : Text) : async () {
    activeMatches.remove(userId);
    activeMatches.remove(partnerId);
    let without = List.empty<(Text, Int, ?Location)>();
    for ((uid, t, l) in matchQueue.values()) {
      if (uid != userId and uid != partnerId) { without.add((uid, t, l)) };
    };
    matchQueue := without;
  };

  // ---- Chat ----

  func getConversationKey(id1 : Text, id2 : Text) : Text {
    if (id1 < id2) { id1 # "|" # id2 } else { id2 # "|" # id1 };
  };

  func checkRateLimit(userId : Text, isNewUser : Bool) : Bool {
    let now = Time.now();
    let windowNs : Int = 3_000_000_000;
    let newUserWindowNs : Int = 10_000_000_000;
    let maxMsgs : Nat = if (isNewUser) 1 else 5;
    let window : Int = if (isNewUser) newUserWindowNs else windowNs;

    let recent = switch (userRateLimits.get(userId)) {
      case (?ts) { ts };
      case (null) { List.empty<Int>() };
    };

    let filtered = List.empty<Int>();
    for (t in recent.values()) {
      if (now - t < window) { filtered.add(t) };
    };

    if (filtered.size() >= maxMsgs) {
      return false;
    };

    filtered.add(now);
    userRateLimits.add(userId, filtered);
    true;
  };

  public shared func sendMessage(
    userId : Text,
    content : Text,
    receiverId : ?Text,
  ) : async { #Ok : ChatMessage; #Err : SendMessageError } {
    if (content.size() == 0 or content.size() > 500) {
      return #Err(#MessageTooLong);
    };
    switch (users.get(userId)) {
      case (null) { #Err(#UserNotFound) };
      case (?user) {
        let now = Time.now();
        let oneHourNs : Int = 3_600_000_000_000;
        let isNewUser = now - user.created_at < oneHourNs;

        if (not checkRateLimit(userId, isNewUser)) {
          return #Err(#RateLimitExceeded(3));
        };

        let msg : ChatMessage = {
          id = generateMsgId();
          sender_id = userId;
          receiver_id = receiverId;
          content;
          timestamp = now;
        };

        messages.add(msg.id, msg);

        switch (receiverId) {
          case (?recvId) {
            let key = getConversationKey(userId, recvId);
            let convo = switch (messagesByConversation.get(key)) {
              case (?l) { l };
              case (null) { List.empty<ChatMessage>() };
            };
            convo.add(msg);
            messagesByConversation.add(key, convo);
          };
          case (null) {
            globalMessages.add(msg);
          };
        };

        #Ok(msg);
      };
    };
  };

  public query func getGlobalMessages(limit : Nat) : async [ChatMessage] {
    let all = globalMessages.values().toArray();
    let size = all.size();
    if (size <= limit) { all }
    else {
      let start = size - limit;
      let result = List.empty<ChatMessage>();
      var i = start;
      while (i < size) {
        result.add(all[i]);
        i += 1;
      };
      result.values().toArray();
    };
  };

  public query func getDirectMessages(userId : Text, otherUserId : Text) : async [ChatMessage] {
    let key = getConversationKey(userId, otherUserId);
    switch (messagesByConversation.get(key)) {
      case (?convo) { convo.values().toArray() };
      case (null) { [] };
    };
  };

  public query func getConversationPartners(userId : Text) : async [Text] {
    let partners = List.empty<Text>();
    for ((key, _) in messagesByConversation.entries()) {
      let parts = key.split(#char '|');
      switch (parts.next()) {
        case (?id1) {
          switch (parts.next()) {
            case (?id2) {
              if (id1 == userId) { partners.add(id2) }
              else if (id2 == userId) { partners.add(id1) };
            };
            case (null) {};
          };
        };
        case (null) {};
      };
    };
    partners.values().toArray();
  };

  public shared func deleteUser(userId : Text) : async Bool {
    users.remove(userId);
    true;
  };

  public shared func getUserByAnonymousId(anonymousId : Text) : async ?User {
    switch (anonymousIds.get(anonymousId)) {
      case (?userId) { users.get(userId) };
      case (null) { null };
    };
  };

  public shared ({ caller }) func switchMyUserToAnonymousUser() : async AnonymousUser {
    let principalText = caller.toText();
    switch (principalUsers.get(principalText)) {
      case (?userId) {
        principalUsers.remove(principalText);
        switch (users.get(userId)) {
          case (?user) { { anonymous_id = user.anonymous_id; is_authenticated = false } };
          case (null) {
            let newUser = createNewUser();
            { anonymous_id = newUser.anonymous_id; is_authenticated = false };
          };
        };
      };
      case (null) {
        let newUser = createNewUser();
        { anonymous_id = newUser.anonymous_id; is_authenticated = false };
      };
    };
  };

  public shared ({ caller }) func getAuthenticatedUser(anonymousId : Text) : async User {
    switch (anonymousIds.get(anonymousId)) {
      case (?userId) {
        switch (users.get(userId)) {
          case (?user) { user };
          case (null) { Runtime.trap("User not found") };
        };
      };
      case (null) { Runtime.trap("Anonymous user not found") };
    };
  };

  public shared func getUserStatus(userId : Text) : async UserStatus {
    switch (users.get(userId)) {
      case (?user) { user.status };
      case (null) { Runtime.trap("User not found") };
    };
  };

  public shared func getAllMessages() : async [ChatMessage] {
    messages.values().toArray();
  };


  // Delete a message by id (for ephemeral messages and voice auto-delete)
  public shared func deleteMessage(msgId : Text) : async Bool {
    switch (messages.get(msgId)) {
      case (null) { false };
      case (?msg) {
        messages.remove(msgId);
        // Remove from global messages
        let newGlobal = List.empty<ChatMessage>();
        for (m in globalMessages.values()) {
          if (m.id != msgId) { newGlobal.add(m) };
        };
        globalMessages := newGlobal;
        // Remove from conversation if DM
        switch (msg.receiver_id) {
          case (?recvId) {
            let key = getConversationKey(msg.sender_id, recvId);
            switch (messagesByConversation.get(key)) {
              case (?convo) {
                let newConvo = List.empty<ChatMessage>();
                for (m in convo.values()) {
                  if (m.id != msgId) { newConvo.add(m) };
                };
                messagesByConversation.add(key, newConvo);
              };
              case (null) {};
            };
          };
          case (null) {};
        };
        true;
      };
    };
  };
};
