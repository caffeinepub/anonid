# AnonID — Mobile-First UI Overhaul

## Current State
- App has Landing, Dashboard, ChatPanel, RandomChatPanel components
- Dashboard is a desktop-style layout with a messages button
- No bottom navigation exists
- Backend supports: user listing (getAllUsers), messaging, random chat matching, status toggle

## Requested Changes (Diff)

### Add
- Mobile-first bottom navigation bar: Chat | Random | Discover | Profile
- Discover tab: grid of online users with anonymous IDs, tap to start DM
- Profile tab: show user's +777 ID with copy/share button, online/offline toggle, simple settings section
- ID sharing: native share + clipboard copy with feedback toast
- Quick chat: tapping any user card in Discover immediately opens DM chat view

### Modify
- Dashboard component replaced by a new AppShell with bottom nav routing to 4 tabs
- Chat tab shows existing ChatPanel (DMs + global)
- Random tab shows existing RandomChatPanel
- Dark mode enforced globally via CSS (bg-black / zinc-950 palette)
- Minimal design: no sidebar, no top heavy headers — just a slim top bar with current tab title

### Remove
- Old Dashboard layout (cards, sidebar-style layout)
- "Messages" button pattern replaced by direct bottom-nav tab

## Implementation Plan
1. Create `AppShell.tsx` with bottom nav (4 tabs: chat, random, discover, profile)
2. Create `DiscoverTab.tsx` - fetches all users, filters online, shows user cards with anonymous ID, tap → open DM
3. Create `ProfileTab.tsx` - shows +777 ID, copy/share button, online toggle, minimal settings
4. Wrap existing ChatPanel and RandomChatPanel as Chat and Random tabs
5. Update App.tsx to use AppShell instead of Dashboard when user is logged in
6. Apply dark theme globally in index.css (zinc-950 background, white text)
