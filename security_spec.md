# Security Specification for SafeAura Firestore Database

## 1. Data Invariants
- A user can only read, create, or modify their own User Profile matching their authenticated ID (`request.auth.uid`).
- A user can only register, access, modify, or delete emergency contacts stored under their own user path `/users/{userId}/contacts/`.
- A user can only query or write chat history messages that reside in their own user subcollection `/users/{userId}/chats/`.
- Chronological safety logs under `/users/{userId}/logs/` are owned by that user only; no other authenticated user may read or write to them.
- Global tracking collections like `calls`, `sms_logs`, and `locations` can only be queried or appended to by the authenticated owner of those records (`resource.data.userId == request.auth.uid` or `request.resource.data.userId == request.auth.uid`).
- Non-owners are strictly prevented from gaining read/write access to PII fields (`email`, `phone`, `name`) in user profiles and trusted contacts.

## 2. Dirty Dozen payloads designed to fail (PERMISSION_DENIED)
1. Write user profile with mismatched ID (`request.auth.uid = "user_A"`, but path is `users/user_B`).
2. Write user profile containing arbitrary admin role toggle (`isAdmin: true`).
3. Read user profile of another user without credentials (`request.auth = null`).
4. Read trusted emergency contacts of another user.
5. Create a trusted contact under `/users/user_A/contacts` where `userId` is set to `user_B`.
6. Update a contact's `userId` field to switch its owner.
7. Query chatbots globally (`onSnapshot` request without matching `userId` filter).
8. Append a chat message under user A's path pretending to be the system assistant arbitrarily.
9. Inject an oversized string (e.g. 1MB payload) into the phone number of a contact.
10. Retrieve the total database call history or SMS logs of another user without any `where("userId", "==", request.auth.uid)` clause.
11. Update a timestamp field like `createdAt` with a client-supplied past/future timestamp instead of `request.time`.
12. Attempt to create user credentials or profiles with spoofed or unverified email state.

## 3. Operations Guarded
Each collection is mapped inside `firestore.rules` using the Master Gate patterns to provide robust Zero-Trust attribute-based access controls.
