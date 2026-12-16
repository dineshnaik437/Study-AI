# StudyAI Security Specification (Phase 0)

## 1. Data Invariants

1. **Owner-Scoped Isolation**: Every `StudyMaterial`, `Flashcard`, `QuizAttempt`, and `StudyPlan` document must include an `ownerId` matching `request.auth.uid`, and `users/{userId}` may only be read or written by the authenticated user whose `uid` equals `userId` with `request.auth.token.email_verified == true`.
2. **Immutable Ownership & Creation Time**: On `update`, `ownerId`, `id`, and `createdAt` cannot be altered (`incoming().ownerId == existing().ownerId`, `incoming().id == existing().id`, `incoming().createdAt == existing().createdAt`).
3. **Referential Integrity**: A `Flashcard` or `QuizAttempt` must reference a `materialId` that exists in `/materials/{materialId}` and belongs to the same `request.auth.uid`.
4. **Volumetric Bounds**: All document IDs match `^[a-zA-Z0-9_-]+$` and `<= 128` chars; `extractedText` is bounded to `20..120000` chars; arrays (`detectedTopics`, `weakTopics`, `results`, `days`, `completedTaskIds`) are bounded in size to prevent resource exhaustion.
5. **Terminal Quiz Attempts**: A `QuizAttempt` is an immutable evaluation record (`allow update: if false`).
6. **Temporal Integrity**: `createdAt` and `updatedAt` are validated against `request.time`.

## 2. "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)

1. **Cross-Owner Material Read/List**: User B attempts `get` or `list` on `/materials` without `where('ownerId', '==', uidB)`.
2. **Identity Spoofing on Create**: User A attempts to create `/materials/mat_1` with `ownerId: "user_B"`.
3. **Shadow / Ghost Field Injection**: User A creates `/materials/mat_1` with an extra undeclared key `isAdmin: true`.
4. **Unverified Email Bypass**: User with `email_verified: false` attempts to write `/users/{uid}`.
5. **ID Poisoning Attack**: User A attempts to create `/materials/bad..id..with..1500chars` exceeding 128 chars or failing `^[a-zA-Z0-9_-]+$`.
6. **Denial of Wallet Payload**: User A submits `extractedText` with 500,000 characters (> 120,000 limit).
7. **Orphaned Flashcard Creation**: User A attempts to create `/flashcards/fc_1` pointing to a non-existent `materialId: "mat_missing"`.
8. **Cross-Owner Material Hijack**: User A attempts to create `/flashcards/fc_1` pointing to User B's `materialId`.
9. **Owner Transfer on Update**: User A updates `/materials/mat_1` attempting to mutate `ownerId` or `createdAt`.
10. **Quiz Attempt Score Tampering**: User A attempts to `update` `/quizAttempts/qa_1` to change `scorePercent` from `40` to `100`.
11. **Timestamp Forgery**: User A creates `/studyPlans/sp_1` with backdated `createdAt` not matching `request.time`.
12. **PII Blanket Read**: User B attempts `get` on `/users/{userA_uid}` to harvest User A's email address.
