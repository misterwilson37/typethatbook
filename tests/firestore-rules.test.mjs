// firestore-rules.test.mjs v2.1.0 — Round 21 (Hammond). REWRITTEN SEED.
//
// v2.1.0 — Round 46 (Rem-Sho), ROADMAP item 24. Four new cases under 'student
//          access' cover firestore.rules v2.8.0's typing_sessions owner
//          UPDATE — the rule session-log.js v1.7.0's idempotent resend needs.
//          Needs the emulator; `npm test` cannot see a rules denial. Run
//          `npm run test:rules` before deploying either change.
//
// ⚠️ THE OLD HEADER SAID "I COULD NOT RUN THIS." IT WAS FALSE FOR FOUR ROUNDS.
// The Firebase emulator runs fine — java plus a jar from storage.googleapis.com.
// That copied sentence is the most expensive line in this repo: because nobody
// ran this file, Round 20 designed a §3.1 fix around per-source document ids
// that firestore.rules v2.5.0 DENIES, and it was one session from student
// write failures at two schools. See HANDOFF §0.-5.A and §0.-5.B.
//
// Run:  npm run test:rules
//   or  npx firebase emulators:exec --only firestore --project demo-ttb \
//           "npx mocha tests/firestore-rules.test.mjs --timeout 20000"
//
// ⚠️ WHAT v2.0.0 CHANGED, AND WHY IT WAS 14 RED: this file was written for rules
// v1.1.0, when a person's role lived in their AUTH TOKEN. Rules v2.x read it from
// a `staff/{uid}` DOCUMENT via staffDoc(), and v2.3.0 made `active: true`
// mandatory. So `authenticatedContext(uid, { role: 'teacher' })` produced a
// context the rules treat as a STUDENT, and every staff assertion failed with
// "Property active is undefined on object". The rules were never broken. THE
// TEST WAS. Three specific repairs:
//
//   1. Every persona now gets a real staff document with active: true.
//   2. TEACHER_EMS was serving TWO personas — 'building' scope and 'own_classes'
//      scope — which worked only while the difference lived in a token. It
//      cannot work against a document: one uid, one readScope. Split into
//      TEACHER_EMS and CLASS_TEACHER.
//   3. Class membership moved to classes/{id}.teacherUids; the old seed left it
//      undefined, which is a rules-side "Property teacherUids is undefined".
//
// ⚠️ AND ONE ASSERTION WAS SIMPLY WRONG. The token-less block bundled three
// reads into one `it()`, so a failure could not be localised. Split (below), it
// resolves cleanly: books/{id} is `allow read: if true` ON PURPOSE — a guest
// must be able to read a book before signing in, which is the whole anonymous
// path in game.js. Student data and classes ARE correctly denied. The old
// assertion asserted a policy this project does not have.
//
// ⚠️ THIS FILE IS THE BROAD SECURITY SUITE. For the narrow questions a design
// decision currently rests on — the roster sweep, the per-source shape, the
// owner read — see rules-probe.test.mjs, which is deliberately small.
//
import { initializeTestEnvironment, assertFails, assertSucceeds }
    from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, query, where, deleteDoc,
         serverTimestamp, deleteField }
    from 'firebase/firestore';
import { readFileSync } from 'fs';
import assert from 'assert';

let env;

// ── Cast of characters ──
const EMS = 'ems', HMS = 'hms';                 // two buildings
const JAKE = 'uid_jake';                        // super_admin
// ⚠️ ROADMAP 65 — a SECOND super_admin, since "does a super_admin outrank a
// FELLOW super_admin" is a different question from "does a super_admin
// outrank a teacher," and the app runs with two of these accounts for real.
const OTHER_SUPER = 'uid_other_super';          // a second super_admin
const TEACHER_EMS = 'uid_teacher_ems';          // teacher at EMS
const TEACHER_HMS = 'uid_teacher_hms';          // teacher at HMS
const KID_EMS = 'uid_kid_ems';                  // student at EMS
const KID_HMS = 'uid_kid_hms';                  // student at HMS

const asJake       = () => env.authenticatedContext(JAKE, { role: 'super_admin', schoolIds: [EMS, HMS], email: 'jake@x.net' });
const asOtherSuper = () => env.authenticatedContext(OTHER_SUPER, { role: 'super_admin', schoolIds: [EMS, HMS], email: 'other_super@x.net' });
// readScope is per-person. A teacher defaults to 'own_classes'; a building_admin
// grants 'building' when they want that teacher to see the whole school.
const asTeacherEms = () => env.authenticatedContext(TEACHER_EMS,
    { role: 'teacher', schoolIds: [EMS], readScope: 'building', email: 't_ems@x.net' });
// ⚠️ CLASS_TEACHER IS A SEPARATE UID AS OF v2.0.0. It used to be TEACHER_EMS with
// a different token claim. One uid cannot hold two readScopes once the scope
// lives in a document — the staff doc wins and the persona silently collapses
// into whichever was written last.
const CLASS_TEACHER = 'uid_teacher_class_ems';
const asClassTeacher = () => env.authenticatedContext(CLASS_TEACHER,
    { role: 'teacher', schoolIds: [EMS], readScope: 'own_classes', classIds: ['c_ems'], email: 't_class@x.net' });
const asOtherClassTeacher = () => env.authenticatedContext('uid_other_ems',
    { role: 'teacher', schoolIds: [EMS], readScope: 'own_classes', classIds: ['c_other'], email: 'other@x.net' });
const asBldgAdminEms = () => env.authenticatedContext('uid_ba_ems',
    { role: 'building_admin', schoolIds: [EMS], email: 'ba_ems@x.net' });
const asTeacherHms = () => env.authenticatedContext(TEACHER_HMS, { role: 'teacher', schoolIds: [HMS], email: 't_hms@x.net' });
const asKidEms     = () => env.authenticatedContext(KID_EMS, { email: 'kid_ems@x.net' });
const asKidHms     = () => env.authenticatedContext(KID_HMS, { email: 'kid_hms@x.net' });
const asAnon       = () => env.unauthenticatedContext();

before(async () => {
    env = await initializeTestEnvironment({
        projectId: 'demo-ttb',
        firestore: { rules: readFileSync(new URL('../firebase/firestore.rules', import.meta.url), 'utf8') },
    });
});
after(async () => { await env.cleanup(); });

beforeEach(async () => {
    await env.clearFirestore();
    // Seed with rules disabled.
    await env.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        await setDoc(doc(db, 'schools', EMS), { name: 'Ellis MS' });
        await setDoc(doc(db, 'schools', HMS), { name: 'Hendersonville MS' });
        await setDoc(doc(db, 'users', KID_EMS), { classId: 'c_ems', schoolId: EMS });
        await setDoc(doc(db, 'users', KID_HMS), { classId: 'c_hms', schoolId: HMS });
        await setDoc(doc(db, 'users', KID_EMS, 'stats', 'time_tracking'), { secondsToday: 100 });
        // ⚠️ teacherUids IS THE SOURCE OF CLASS MEMBERSHIP as of rules v2.x —
        // teachesClass() reads it. Leaving it undefined errors the rule.
        await setDoc(doc(db, 'classes', 'c_ems'), { name: '3rd Period', schoolId: EMS, dailySeconds: 600, teacherUids: [CLASS_TEACHER, TEACHER_EMS] });
        await setDoc(doc(db, 'classes', 'c_other'), { name: '4th Period', schoolId: EMS, dailySeconds: 600, teacherUids: ['uid_other_ems'] });
        await setDoc(doc(db, 'typing_logs', 'uid_kid_other_2026-07-30'), { uid: 'uid_kid_other', schoolId: EMS, classId: 'c_other', date: '2026-07-30', seconds: 300 });
        await setDoc(doc(db, 'classes', 'c_hms'), { name: '1st Period', schoolId: HMS, dailySeconds: 600, teacherUids: [TEACHER_HMS] });
        await setDoc(doc(db, 'typing_logs', `${KID_EMS}_2026-07-30`), { uid: KID_EMS, schoolId: EMS, classId: 'c_ems', date: '2026-07-30', seconds: 300 });
        await setDoc(doc(db, 'typing_logs', `${KID_HMS}_2026-07-30`), { uid: KID_HMS, schoolId: HMS, classId: 'c_hms', date: '2026-07-30', seconds: 300 });
        // ⚠️ STAFF DOCUMENTS, NOT TOKEN CLAIMS, AND `active: true` IS MANDATORY
        // (rules v2.3.0). A missing `active` does not read as false — it reads as
        // undefined and the rule errors out, which is what produced fourteen
        // failures that looked like broken rules.
        await setDoc(doc(db, 'staff', JAKE),
            { role: 'super_admin', active: true, schoolIds: [EMS, HMS], readScope: 'building' });
        await setDoc(doc(db, 'staff', OTHER_SUPER),
            { role: 'super_admin', active: true, schoolIds: [EMS, HMS], readScope: 'building' });
        await setDoc(doc(db, 'staff', TEACHER_EMS),
            { role: 'teacher', active: true, schoolIds: [EMS], readScope: 'building' });
        await setDoc(doc(db, 'staff', CLASS_TEACHER),
            { role: 'teacher', active: true, schoolIds: [EMS], readScope: 'own_classes', classIds: ['c_ems'] });
        await setDoc(doc(db, 'staff', TEACHER_HMS),
            { role: 'teacher', active: true, schoolIds: [HMS], readScope: 'building' });
        await setDoc(doc(db, 'staff', 'uid_ba_ems'),
            { role: 'building_admin', active: true, schoolIds: [EMS] });
        await setDoc(doc(db, 'staff', 'uid_other_ems'),
            { role: 'teacher', active: true, schoolIds: [EMS], readScope: 'own_classes', classIds: ['c_other'] });
        await setDoc(doc(db, 'leaderboard', KID_EMS), { initials: 'AB', bestWPM: 40, leaderboardOptOut: false });
        await setDoc(doc(db, 'books', 'b1'), { title: 'Test' });
        await setDoc(doc(db, 'settings', 'goals'), { dailySeconds: 600 });
    });
});

// ═══════════════════════════ the boundary that matters ═══════════════════════
describe('building isolation', () => {
    it('teacher reads a log from their OWN building', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(getDoc(doc(db, 'typing_logs', `${KID_EMS}_2026-07-30`)));
    });

    it('teacher CANNOT read a log from another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(getDoc(doc(db, 'typing_logs', `${KID_HMS}_2026-07-30`)));
    });

    it('teacher CANNOT read another building via a scoped query', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(getDocs(query(collection(db, 'typing_logs'), where('schoolId', '==', HMS))));
    });

    it('teacher CANNOT list typing_logs unscoped', async () => {
        // This is the one that breaks lessons-admin.js pre-v1.5.0.
        const db = asTeacherEms().firestore();
        await assertFails(getDocs(collection(db, 'typing_logs')));
    });

    it('teacher CAN query their own building', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(getDocs(query(collection(db, 'typing_logs'), where('schoolId', '==', EMS))));
    });

    it('super_admin can list typing_logs unscoped', async () => {
        const db = asJake().firestore();
        await assertSucceeds(getDocs(collection(db, 'typing_logs')));
    });

    it('teacher reads a student user doc in their building but not elsewhere', async () => {
        await assertSucceeds(getDoc(doc(asTeacherEms().firestore(), 'users', KID_EMS)));
        await assertFails(getDoc(doc(asTeacherEms().firestore(), 'users', KID_HMS)));
    });
});

// ═════════════════ per-person read scope (the v1.1.0 model) ═════════════════
describe('readScope', () => {
    beforeEach(async () => {
        await env.withSecurityRulesDisabled(async (ctx) => {
            const db = ctx.firestore();
            await setDoc(doc(db, 'classes', 'c_other'), { name: 'Someone else', schoolId: EMS, teacherUids: ['uid_other_ems'] });
            await setDoc(doc(db, 'typing_logs', 'uid_kid2_2026-07-30'),
                { uid: 'uid_kid2', schoolId: EMS, classId: 'c_other', date: '2026-07-30', seconds: 100 });
        });
    });

    it("own_classes teacher reads their OWN class's logs", async () => {
        await assertSucceeds(getDoc(doc(asClassTeacher().firestore(), 'typing_logs', `${KID_EMS}_2026-07-30`)));
    });

    it("own_classes teacher CANNOT read a colleague's class in the same building", async () => {
        // This is the whole point of the setting.
        await assertFails(getDoc(doc(asClassTeacher().firestore(), 'typing_logs', 'uid_kid2_2026-07-30')));
    });

    it('own_classes teacher can query by their own classId', async () => {
        await assertSucceeds(getDocs(query(collection(asClassTeacher().firestore(), 'typing_logs'),
            where('classId', '==', 'c_ems'))));
    });

    it("own_classes teacher CANNOT query a colleague's classId", async () => {
        await assertFails(getDocs(query(collection(asClassTeacher().firestore(), 'typing_logs'),
            where('classId', '==', 'c_other'))));
    });

    it('own_classes teacher CANNOT query the whole building', async () => {
        await assertFails(getDocs(query(collection(asClassTeacher().firestore(), 'typing_logs'),
            where('schoolId', '==', EMS))));
    });

    it("building-scope teacher CAN read a colleague's class", async () => {
        await assertSucceeds(getDoc(doc(asTeacherEms().firestore(), 'typing_logs', 'uid_kid2_2026-07-30')));
    });

    it('building_admin reads the whole building without needing classIds', async () => {
        const db = asBldgAdminEms().firestore();
        await assertSucceeds(getDoc(doc(db, 'typing_logs', 'uid_kid2_2026-07-30')));
        await assertSucceeds(getDocs(query(collection(db, 'typing_logs'), where('schoolId', '==', EMS))));
    });

    it('building_admin still cannot reach another building', async () => {
        await assertFails(getDoc(doc(asBldgAdminEms().firestore(), 'typing_logs', `${KID_HMS}_2026-07-30`)));
    });
});

// ══════════ the escalation this model created, and the rule that closes it ══════════
describe('class ownership', () => {
    beforeEach(async () => {
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), 'classes', 'c_other'),
                { name: 'Someone else', schoolId: EMS, teacherUids: ['uid_other_ems'] });
        });
    });

    it("a teacher CANNOT add themselves to a colleague's class", async () => {
        // Without this rule, claim.classIds being derived from teacherUids means
        // any teacher could self-serve their way into any class in the building.
        await assertFails(setDoc(doc(asClassTeacher().firestore(), 'classes', 'c_other'),
            { name: 'Someone else', schoolId: EMS, teacherUids: ['uid_other_ems', TEACHER_EMS] }));
    });

    it('a teacher CAN edit a class they already teach', async () => {
        // ⚠️ v2.11.0 — MUST NOT TOUCH teacherUids. This case used to pass a
        // payload that removed CLASS_TEACHER from the list, which is the
        // exact self-service move ROADMAP 62 closes — it was proving the gap
        // it should have been guarding against. Rewritten to change a field
        // an ordinary edit actually touches, teacherUids held constant.
        await assertSucceeds(setDoc(doc(asClassTeacher().firestore(), 'classes', 'c_ems'),
            { name: 'Renamed', schoolId: EMS, teacherUids: [CLASS_TEACHER, TEACHER_EMS] }));
    });

    // ⚠️⚠️ ROADMAP 62 — v2.11.0. Together these four pin the new boundary:
    // an admin may reassign who teaches a class; a teacher, even one
    // currently on it, may not — not by adding a colleague, not by
    // dropping one, not even by dropping themselves.
    it('a teacher CANNOT change teacherUids on a class they teach — adding someone', async () => {
        await assertFails(setDoc(doc(asClassTeacher().firestore(), 'classes', 'c_ems'),
            { name: '3rd Period', schoolId: EMS, teacherUids: [CLASS_TEACHER, TEACHER_EMS, 'uid_other_ems'] }));
    });

    it('a teacher CANNOT change teacherUids on a class they teach — dropping a colleague', async () => {
        await assertFails(setDoc(doc(asClassTeacher().firestore(), 'classes', 'c_ems'),
            { name: '3rd Period', schoolId: EMS, teacherUids: [CLASS_TEACHER] }));
    });

    it('a teacher CANNOT remove themselves from teacherUids either', async () => {
        await assertFails(setDoc(doc(asClassTeacher().firestore(), 'classes', 'c_ems'),
            { name: '3rd Period', schoolId: EMS, teacherUids: [TEACHER_EMS] }));
    });

    it('building_admin CAN reassign teacherUids for a class in their building', async () => {
        await assertSucceeds(setDoc(doc(asBldgAdminEms().firestore(), 'classes', 'c_ems'),
            { name: '3rd Period', schoolId: EMS, teacherUids: [TEACHER_EMS, 'uid_other_ems'] }));
    });

    it('a teacher must put themselves on a class they create', async () => {
        const db = asClassTeacher().firestore();
        await assertFails(setDoc(doc(db, 'classes', 'c_orphan'), { name: 'Orphan', schoolId: EMS }));
        // ⚠️ MUST BE THE ACTING UID. The rule is `request.auth.uid in
        // request.resource.data.teacherUids` — naming a DIFFERENT teacher is
        // exactly the case it refuses. This read TEACHER_EMS until v2.0.0, which
        // only passed while the two personas shared one uid.
        await assertSucceeds(setDoc(doc(db, 'classes', 'c_mine2'),
            { name: 'Mine', schoolId: EMS, teacherUids: [CLASS_TEACHER] }));
    });

    it('a class with no schoolId cannot be created', async () => {
        await assertFails(setDoc(doc(asClassTeacher().firestore(), 'classes', 'c_nada'),
            { name: 'No building', teacherUids: [TEACHER_EMS] }));
    });

    it("building_admin CAN edit any class in their building", async () => {
        await assertSucceeds(setDoc(doc(asBldgAdminEms().firestore(), 'classes', 'c_other'),
            { name: 'Reassigned', schoolId: EMS, teacherUids: ['uid_other_ems'] }));
    });

    it('building_admin cannot touch a class in another building', async () => {
        await assertFails(setDoc(doc(asBldgAdminEms().firestore(), 'classes', 'c_hms'),
            { name: 'Nope', schoolId: HMS }));
    });
});

// ═══════════════════ staff records are function-only ═══════════════════
describe('staff records', () => {
    // ⚠️⚠️ ROADMAP 65 — REWRITTEN. The old version of this block asserted
    // "NOBODY can write a staff record from a client — not even super_admin,"
    // and it was WRONG: it passed only because its sample payload was
    // missing `readScope`, which the rule requires regardless of who's
    // writing — a shape failure, not a policy one. Verified against the
    // actual rule with a COMPLETE payload before rewriting anything: a
    // super_admin's write to a colleague succeeds. Jake, 2026-09-06: "super
    // admin should be able to edit everything" — confirmed true for anyone
    // OTHER than themselves; self-edit stays blocked for every role,
    // including super_admin, on purpose (see below).
    it('super_admin CAN write a complete, valid staff record for someone else', async () => {
        await assertSucceeds(setDoc(doc(asJake().firestore(), 'staff', TEACHER_EMS),
            { role: 'teacher', schoolIds: [EMS, HMS], readScope: 'building' }, { merge: true }));
    });
    it('super_admin CANNOT touch their OWN record — not even to add a building', async () => {
        // ⚠️ Jake, 2026-09-06: not about "widening reach" (a super_admin
        // already has none to widen) — about ACCIDENTAL NARROWING with no
        // recovery path except the Firebase console. This is what makes a
        // SECOND super_admin able to fix a mistake instead.
        await assertFails(setDoc(doc(asJake().firestore(), 'staff', JAKE),
            { role: 'super_admin', schoolIds: [EMS, HMS, 'a_third_school'], readScope: 'building' }, { merge: true }));
    });
    // ⚠️⚠️ THE BACKSTOP Jake described: "another superadmin being the one to
    // narrow the reach isn't a bad backstop — especially considering that I
    // have two accounts working superadmin right now." This is that
    // scenario, run for real, not assumed from reading the rule.
    it('super_admin CAN edit — including NARROW — a FELLOW super_admin', async () => {
        await assertSucceeds(setDoc(doc(asJake().firestore(), 'staff', OTHER_SUPER),
            { role: 'super_admin', schoolIds: [EMS], readScope: 'building' }, { merge: true }));
    });
    it('building_admin CANNOT edit a super_admin at all — not even to narrow them', async () => {
        await assertFails(setDoc(doc(asBldgAdminEms().firestore(), 'staff', JAKE),
            { role: 'super_admin', schoolIds: [EMS], readScope: 'building' }, { merge: true }));
    });
    it('building_admin CANNOT promote a colleague to building_admin', async () => {
        await assertFails(setDoc(doc(asBldgAdminEms().firestore(), 'staff', TEACHER_EMS),
            { role: 'building_admin', schoolIds: [EMS], readScope: 'building' }, { merge: true }));
    });
    it('building_admin CAN edit a teacher\u2019s record in their own building', async () => {
        await assertSucceeds(setDoc(doc(asBldgAdminEms().firestore(), 'staff', TEACHER_EMS),
            { role: 'teacher', schoolIds: [EMS], readScope: 'building' }, { merge: true }));
    });
    it('staff can read staff records; students cannot', async () => {
        await assertSucceeds(getDoc(doc(asTeacherEms().firestore(), 'staff', TEACHER_EMS)));
        await assertFails(getDoc(doc(asKidHms().firestore(), 'staff', TEACHER_EMS)));
    });
    it('a person can read their own staff record even without a role', async () => {
        await assertSucceeds(getDoc(doc(asKidEms().firestore(), 'staff', KID_EMS)));
    });
});

// ═══════════════════════════ students ═══════════════════════════
describe('student access', () => {
    it('student reads and writes their own data', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(getDoc(doc(db, 'users', KID_EMS)));
        await assertSucceeds(setDoc(doc(db, 'users', KID_EMS, 'progress', 'b1'), { chapter: 2 }));
    });

    it('student CANNOT read another student', async () => {
        const db = asKidEms().firestore();
        await assertFails(getDoc(doc(db, 'users', KID_HMS)));
        await assertFails(getDoc(doc(db, 'users', KID_HMS, 'stats', 'time_tracking')));
    });

    it('student writes their OWN daily log', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(setDoc(doc(db, 'typing_logs', `${KID_EMS}_2026-07-31`),
            { uid: KID_EMS, schoolId: EMS, date: '2026-07-31', seconds: 60 }));
    });

    it("student CANNOT forge another student's log", async () => {
        const db = asKidEms().firestore();
        // Right doc id, wrong uid in the payload.
        await assertFails(setDoc(doc(db, 'typing_logs', `${KID_EMS}_2026-07-31`),
            { uid: KID_HMS, schoolId: EMS, date: '2026-07-31', seconds: 60 }));
        // Wrong doc id entirely.
        await assertFails(setDoc(doc(db, 'typing_logs', `${KID_HMS}_2026-07-31`),
            { uid: KID_HMS, schoolId: HMS, date: '2026-07-31', seconds: 60 }));
    });

    it('student CANNOT read another student\'s typing log', async () => {
        await assertFails(getDoc(doc(asKidEms().firestore(), 'typing_logs', `${KID_HMS}_2026-07-30`)));
    });

    // ⚠️ Round 46 (Rem-Sho), ROADMAP item 24 — the writer half. session-log.js
    // v1.7.0 makes the queue flush idempotent by deriving a stable document id
    // and calling setDoc() (an UPDATE once the id already exists) instead of
    // addDoc(). Before firestore.rules v2.8.0 that update was isSuper()-only,
    // so a real student resend would be DENIED and retry forever. These four
    // cases are the ones that would have caught that silently, since none of
    // them show up in `npm test` — only the emulator sees rule denials.
    it('student CAN update their OWN typing_sessions doc (the resend path)', async () => {
        const db = asKidEms().firestore();
        const ref = doc(db, 'typing_sessions', `${KID_EMS}|first|library|pinocchio`);
        const base = { uid: KID_EMS, seconds: 70, sprints: [{ a: 1 }],
                        expiresAt: new Date(Date.now() + 1000) };
        await assertSucceeds(setDoc(ref, base));                    // create
        // The resend: same id, superset payload — exactly what a second flush
        // of an unflushed queue derives and writes.
        await assertSucceeds(setDoc(ref, { ...base, seconds: 150,
                                            sprints: [{ a: 1 }, { a: 2 }] }));
    });

    it("student CANNOT update another student's typing_sessions doc", async () => {
        const hmsDb = asKidHms().firestore();
        const ref = doc(hmsDb, 'typing_sessions', `${KID_HMS}|first|library|x`);
        await assertSucceeds(setDoc(ref, { uid: KID_HMS, seconds: 60, sprints: [{ a: 1 }],
                                            expiresAt: new Date(Date.now() + 1000) }));
        const db = asKidEms().firestore();
        await assertFails(setDoc(doc(db, 'typing_sessions', `${KID_HMS}|first|library|x`),
            { uid: KID_HMS, seconds: 999, sprints: [{ a: 1 }], expiresAt: new Date(Date.now() + 1000) }));
    });

    it('student CANNOT update typing_sessions with an out-of-range value', async () => {
        const db = asKidEms().firestore();
        const ref = doc(db, 'typing_sessions', `${KID_EMS}|first|library|y`);
        const base = { uid: KID_EMS, seconds: 60, sprints: [{ a: 1 }],
                        expiresAt: new Date(Date.now() + 1000) };
        await assertSucceeds(setDoc(ref, base));
        // A resend must pass the SAME clamps as create — seconds beyond a day
        // is exactly the forged-value case the create rule already refuses.
        await assertFails(setDoc(ref, { ...base, seconds: 999999 }));
    });

    // ═════════════════════════════════════════════════════════════════════════
    // firestore.rules v2.9.0 — STAFF MAY REMOVE A RUN, WITHIN THEIR OWN SCOPE
    // ═════════════════════════════════════════════════════════════════════════
    //
    // ⚠️⚠️ I COULD NOT RUN THESE. No Firebase CLI and no emulator in the
    // environment they were written in, so every case below is UNEXECUTED.
    // `npm run test:rules` is the command; run it before trusting a single one.
    // The file's own header carries this warning for four earlier rounds and
    // the reason has not changed: only the emulator sees a rule denial, and a
    // denied write from reports.html looks to the teacher like a button that
    // does nothing.
    //
    // WHY THEY EXIST: reports.html v2.33.0 ships a per-run ✕ that edits a
    // session's `sprints[]` array. v2.8.0 allowed that update to isSuper() and
    // the owner only — so it worked for Jake, who is super_admin, and would have
    // been DENIED SILENTLY for every building admin and teacher. ⚠️ The round
    // that shipped the button asserted in writing that no rules change was
    // needed, having checked exactly one privileged account. Jake caught it.
    // **A permission checked against one privileged account is not checked**,
    // and the four cases below are the shape of that lesson.
    //
    // ⚠️ CASES 2–5 ARE THE ONES THAT MATTER. Case 1 proves the feature works;
    // the rest prove it cannot become a write-anything power. If a future round
    // relaxes one of the three clamps, exactly one of these should go red — if
    // none does, the clamp was never load-bearing and this suite is decorative.
    it('v2.9.0: a teacher CAN remove a run from a session in their own class', async () => {
        const ref = `typing_sessions/${KID_EMS}|first|school|u1_l1`;
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), ref), {
                uid: KID_EMS, schoolId: EMS, classId: 'c_ems', date: '2026-08-26',
                seconds: 120, chars: 400, mistakes: 20, wpm: 40, accuracy: 95,
                sprintCount: 2, sprints: [{ a: 1 }, { a: 2 }],
                expiresAt: new Date(Date.now() + 100000),
            });
        });
        const db = asClassTeacher().firestore();
        await assertSucceeds(updateDoc(doc(db, ref), {
            sprints: [{ a: 1 }], sprintCount: 1,
            seconds: 60, chars: 200, mistakes: 10, wpm: 40, accuracy: 95,
        }));
    });

    it('v2.9.0: a teacher CANNOT touch a session in a class they do not teach', async () => {
        const ref = `typing_sessions/${KID_HMS}|first|school|u1_l2`;
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), ref), {
                uid: KID_HMS, schoolId: HMS, classId: 'c_hms', date: '2026-08-26',
                seconds: 120, chars: 400, mistakes: 20, wpm: 40, accuracy: 95,
                sprintCount: 2, sprints: [{ a: 1 }, { a: 2 }],
                expiresAt: new Date(Date.now() + 100000),
            });
        });
        // An EMS teacher reaching into an HMS class. Scope is judged on the
        // EXISTING document, so there is nothing the caller can send to widen it.
        const db = asClassTeacher().firestore();
        await assertFails(updateDoc(doc(db, ref), {
            sprints: [{ a: 1 }], sprintCount: 1, seconds: 60, chars: 200,
            mistakes: 10, wpm: 40, accuracy: 95,
        }));
    });

    it('v2.9.0: ⚠️ staff CANNOT ADD a run — the list must strictly shrink', async () => {
        const ref = `typing_sessions/${KID_EMS}|first|school|u1_l3`;
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), ref), {
                uid: KID_EMS, schoolId: EMS, classId: 'c_ems', date: '2026-08-26',
                seconds: 60, chars: 200, mistakes: 10, wpm: 40, accuracy: 95,
                sprintCount: 1, sprints: [{ a: 1 }],
                expiresAt: new Date(Date.now() + 100000),
            });
        });
        const db = asClassTeacher().firestore();
        // This is the clamp that makes widening the rule safe at all: the staff
        // branch is a DELETE expressed as an update, and there is no shape of it
        // a client can use to append.
        await assertFails(updateDoc(doc(db, ref), {
            sprints: [{ a: 1 }, { a: 2 }], sprintCount: 2, seconds: 120,
            chars: 400, mistakes: 10, wpm: 40, accuracy: 95,
        }));
        // Same size, rewritten upward — refused by the seconds/chars clamps even
        // though the size test alone would not catch it.
        await assertFails(updateDoc(doc(db, ref), {
            sprints: [{ a: 9 }], sprintCount: 1, seconds: 600,
            chars: 9999, mistakes: 0, wpm: 200, accuracy: 100,
        }));
    });

    it('v2.9.0: ⚠️ staff CANNOT move a session between scopes or past its TTL', async () => {
        const ref = `typing_sessions/${KID_EMS}|first|school|u1_l4`;
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), ref), {
                uid: KID_EMS, schoolId: EMS, classId: 'c_ems', date: '2026-08-26',
                seconds: 120, chars: 400, mistakes: 20, wpm: 40, accuracy: 95,
                sprintCount: 2, sprints: [{ a: 1 }, { a: 2 }],
                expiresAt: new Date(Date.now() + 100000),
            });
        });
        const db = asClassTeacher().firestore();
        // hasOnly() names seven rollup fields. Every one of these rides along
        // with an otherwise-legal shrink, which is exactly how a scope escape
        // would arrive in practice.
        for (const rider of [{ classId: 'c_hms' }, { schoolId: HMS },
                             { uid: KID_HMS }, { date: '2026-08-27' },
                             { expiresAt: new Date(Date.now() + 99999999) }]) {
            await assertFails(updateDoc(doc(db, ref), {
                sprints: [{ a: 1 }], sprintCount: 1, seconds: 60, chars: 200,
                mistakes: 10, wpm: 40, accuracy: 95, ...rider,
            }));
        }
    });

    it('v2.9.0: a teacher CAN delete a session in their class (the last-run path)', async () => {
        const ref = `typing_sessions/${KID_EMS}|first|school|u1_l5`;
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), ref), {
                uid: KID_EMS, schoolId: EMS, classId: 'c_ems', date: '2026-08-26',
                seconds: 60, chars: 200, mistakes: 10, wpm: 40, accuracy: 95,
                sprintCount: 1, sprints: [{ a: 1 }],
                expiresAt: new Date(Date.now() + 100000),
            });
        });
        // ⚠️ EASY TO MISS AND THE REASON delete WAS WIDENED TOO: reports.html
        // falls back to deleting the document when the LAST run goes, because a
        // zero-run rollup is a ghost row the day recalculation ignores. Left at
        // isSuper(), the button would work for a teacher until the run happened
        // to be the final one — a bug that appears only on the tidiest days.
        const db = asClassTeacher().firestore();
        await assertSucceeds(deleteDoc(doc(db, ref)));
    });

    it('v2.9.0: a student STILL cannot delete their own session', async () => {
        // The widening is staff-scoped. This is the regression guard on the
        // case immediately below, which predates it.
        const ref = `typing_sessions/${KID_EMS}|first|school|u1_l6`;
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), ref), {
                uid: KID_EMS, schoolId: EMS, classId: 'c_ems', date: '2026-08-26',
                seconds: 60, chars: 200, mistakes: 10, wpm: 40, accuracy: 95,
                sprintCount: 1, sprints: [{ a: 1 }],
                expiresAt: new Date(Date.now() + 100000),
            });
        });
        await assertFails(deleteDoc(doc(asKidEms().firestore(), ref)));
    });

    it('student CANNOT delete their own typing_sessions doc', async () => {
        const db = asKidEms().firestore();
        const ref = doc(db, 'typing_sessions', `${KID_EMS}|first|library|z`);
        await assertSucceeds(setDoc(ref, { uid: KID_EMS, seconds: 60, sprints: [{ a: 1 }],
                                            expiresAt: new Date(Date.now() + 1000) }));
        await assertFails(deleteDoc(ref));
    });

    it('student CANNOT edit books, lessons, or settings', async () => {
        const db = asKidEms().firestore();
        await assertFails(setDoc(doc(db, 'books', 'b1'), { title: 'Hacked' }));
        await assertFails(setDoc(doc(db, 'settings', 'goals'), { dailySeconds: 0 }));
    });

    it('student reads books, lessons, settings, and their class', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(getDoc(doc(db, 'books', 'b1')));
        await assertSucceeds(getDoc(doc(db, 'settings', 'goals')));
        await assertSucceeds(getDoc(doc(db, 'classes', 'c_ems')));
    });
});

// ═══════════════════════════ leaderboard ═══════════════════════════
describe('leaderboard', () => {
    it('any signed-in student can read it', async () => {
        await assertSucceeds(getDocs(collection(asKidEms().firestore(), 'leaderboard')));
    });
    it('a student can write only their own row', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(setDoc(doc(db, 'leaderboard', KID_EMS), { initials: 'AB', bestWPM: 50, leaderboardOptOut: false }));
        await assertFails(setDoc(doc(db, 'leaderboard', KID_HMS), { bestWPM: 999 }));
    });
    it('anonymous users are shut out', async () => {
        await assertFails(getDocs(collection(asAnon().firestore(), 'leaderboard')));
    });
});

// ═══════════════════════════ privilege escalation ═══════════════════════════
describe('privilege escalation', () => {
    it('a teacher CANNOT grant themselves another school', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(setDoc(doc(db, 'staff', TEACHER_EMS), { role: 'teacher', schoolIds: [EMS, HMS] }));
    });
    it('a teacher CANNOT make themselves super_admin', async () => {
        await assertFails(setDoc(doc(asTeacherEms().firestore(), 'staff', TEACHER_EMS), { role: 'super_admin', schoolIds: [EMS] }));
    });
    it('an own_classes teacher CANNOT widen their own scope', async () => {
        await assertFails(setDoc(doc(asClassTeacher().firestore(), 'staff', TEACHER_EMS),
            { role: 'teacher', schoolIds: [EMS], readScope: 'building' }));
    });
    it('a student CANNOT create a staff record', async () => {
        await assertFails(setDoc(doc(asKidEms().firestore(), 'staff', KID_EMS), { role: 'super_admin', schoolIds: [EMS] }));
    });
    it('a teacher CANNOT create a class in another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(setDoc(doc(db, 'classes', 'c_new'), { name: 'Sneaky', schoolId: HMS }));
    });
    // ⚠️ THIS ASSERTION USED TO OMIT teacherUids AND EXPECT SUCCESS. It was
    // asserting a policy this project does not have: a plain teacher must put
    // themselves on a class they create, or they would make a class they cannot
    // then read. The rule is right; the test was wrong. Both halves are asserted
    // now so the requirement is visible rather than incidental.
    it('a teacher CAN create a class in their own building — WITH themselves on it', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(setDoc(doc(db, 'classes', 'c_new_orphan'), { name: 'Mine', schoolId: EMS }));
        await assertSucceeds(setDoc(doc(db, 'classes', 'c_new'),
            { name: 'Mine', schoolId: EMS, teacherUids: [TEACHER_EMS] }));
    });
    it('a teacher CANNOT move their class to another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(setDoc(doc(db, 'classes', 'c_ems'), { name: '3rd Period', schoolId: HMS }));
    });
    it('a student CANNOT create a class', async () => {
        await assertFails(setDoc(doc(asKidEms().firestore(), 'classes', 'c_x'), { name: 'x', schoolId: EMS }));
    });
    it('a teacher CANNOT create a school', async () => {
        await assertFails(setDoc(doc(asTeacherEms().firestore(), 'schools', 'new'), { name: 'Fake' }));
    });
    it('nobody can touch practice_limits', async () => {
        await assertFails(getDoc(doc(asJake().firestore(), 'practice_limits', KID_EMS)));
        await assertFails(setDoc(doc(asKidEms().firestore(), 'practice_limits', KID_EMS), { count: 0 }));
    });
});

// ═══════════════════════ admin time correction ═══════════════════════
// reports.html lets staff adjust a student's recorded seconds. This is the path
// my first draft of the rules broke.
describe('time correction (reports.html)', () => {
    it('teacher can correct a student in their building', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(setDoc(doc(db, 'users', KID_EMS, 'stats', 'time_tracking'),
            { secondsToday: 50 }, { merge: true }));
    });
    it('teacher CANNOT correct a student in another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(setDoc(doc(db, 'users', KID_HMS, 'stats', 'time_tracking'),
            { secondsToday: 50 }, { merge: true }));
    });
    it('super_admin can correct anyone', async () => {
        const db = asJake().firestore();
        await assertSucceeds(setDoc(doc(db, 'users', KID_HMS, 'stats', 'time_tracking'),
            { secondsToday: 50 }, { merge: true }));
    });
});

// ═══════════════ grade reconstruction (ROADMAP 15, reports.html) ═══════════════
// ⚠️⚠️ THE ⚑ BUTTON WRITES TO A STUDENT'S lessonProgress, AND UNTIL rules v2.7.0
// NOTHING IN THIS FILE COULD. The rule was `request.auth.uid == uid` with no
// staff branch, so the feature would have failed permission-denied for every
// student except Jake's own account — the one account that never needed it.
// Rule 9: the rule change shipped in the same round as the button.
describe('grade reconstruction (lessonProgress)', () => {
    it('teacher can write lessonProgress for a student in their building', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(setDoc(doc(db, 'users', KID_EMS, 'lessonProgress', 'u1_l1'),
            { runGrades: { '0': 'A' }, runGradesFrom: { '0': 'sessions' } }, { merge: true }));
    });
    it('teacher CANNOT write lessonProgress for a student in another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(setDoc(doc(db, 'users', KID_HMS, 'lessonProgress', 'u1_l1'),
            { runGrades: { '0': 'A' } }, { merge: true }));
    });
    it('super_admin can write anyone\u2019s lessonProgress', async () => {
        const db = asJake().firestore();
        await assertSucceeds(setDoc(doc(db, 'users', KID_HMS, 'lessonProgress', 'u1_l1'),
            { runGrades: { '0': 'A' } }, { merge: true }));
    });
    it('\u26a0 THE STAFF BRANCH IS lessonProgress ONLY \u2014 not profile', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(setDoc(doc(db, 'users', KID_EMS, 'profile', 'main'),
            { displayName: 'changed' }, { merge: true }));
    });
    it('\u26a0 ...and not progress', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(setDoc(doc(db, 'users', KID_EMS, 'progress', 'book1'),
            { pos: 5 }, { merge: true }));
    });
    it('a student still writes their own lessonProgress', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(setDoc(doc(db, 'users', KID_EMS, 'lessonProgress', 'u1_l1'),
            { runGrades: { '0': 'B' } }, { merge: true }));
    });
    it('\u26a0 a student CANNOT write another student\u2019s lessonProgress', async () => {
        const db = asKidEms().firestore();
        await assertFails(setDoc(doc(db, 'users', KID_HMS, 'lessonProgress', 'u1_l1'),
            { runGrades: { '0': 'A' } }, { merge: true }));
    });
});

// ═══════════════════════ roster pre-assignment ═══════════════════════
describe('pendingClassAssignments', () => {
    beforeEach(async () => {
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), 'pendingClassAssignments', 'kid_ems@x.net'), { classId: 'c_ems' });
        });
    });
    it('a student consumes their own invitation', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(getDoc(doc(db, 'pendingClassAssignments', 'kid_ems@x.net')));
        await assertSucceeds(deleteDoc(doc(db, 'pendingClassAssignments', 'kid_ems@x.net')));
    });
    it("a student CANNOT read someone else's invitation", async () => {
        await assertFails(getDoc(doc(asKidHms().firestore(), 'pendingClassAssignments', 'kid_ems@x.net')));
    });
    it('staff can create invitations', async () => {
        await assertSucceeds(setDoc(doc(asTeacherEms().firestore(), 'pendingClassAssignments', 'new@x.net'), { classId: 'c_ems' }));
    });
});

// ═══════════════════════ anonymous and unknown ═══════════════════════
describe('unauthenticated and role-less users', () => {
    // NB: unauthenticatedContext() is NOT the same as Firebase Anonymous Auth.
    // An anonymous-auth user HAS a request.auth and passes signedIn(), which is
    // what lets anonymous students read books in game.js. This block covers the
    // genuinely token-less case.
    // ⚠️ THIS USED TO BE ONE `it()` WITH THREE READS IN IT, AND IT FAILED. A
    // bundled assertion cannot tell you WHICH read broke the policy, and this one
    // sat recorded as an open unknown until it was split. Split, the answer is
    // benign: books are public BY DESIGN and the other two are correctly denied.
    // ⚠️ KEEP THEM SEPARATE. Re-bundling them re-creates the unknown.
    it('books are readable WITHOUT a token — deliberate, not a hole', async () => {
        // firestore.rules: match /books/{bookId} { allow read: if true; }
        // A signed-out child must be able to open a book before they have an
        // account; that is the entire anonymous path in game.js. The text of a
        // public-domain book is not the thing being protected here.
        await assertSucceeds(getDoc(doc(asAnon().firestore(), 'books', 'b1')));
    });
    it('a token-less request CANNOT read a student daily log', async () => {
        await assertFails(getDoc(doc(asAnon().firestore(), 'typing_logs', `${KID_EMS}_2026-07-30`)));
    });
    it('a token-less request CANNOT list classes', async () => {
        await assertFails(getDocs(collection(asAnon().firestore(), 'classes')));
    });
    it('a signed-in user with no staff role gets no staff powers', async () => {
        const db = asKidEms().firestore();
        await assertFails(getDoc(doc(db, 'staff', TEACHER_EMS)));
        await assertFails(getDocs(query(collection(db, 'typing_logs'), where('schoolId', '==', EMS))));
    });
});

// ⭐ Round 164 (rules v2.18.0) — "Wipe today". Staff stamping the change marker may
// also name the day and the wipe, on the SERVER clock, for their own students only.
describe('wipe today stamp (users/{uid})', () => {
    const DAY = '2026-11-11';
    it('a teacher may stamp a wipe on a student in their building', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(updateDoc(doc(db, 'users', KID_EMS), {
            logsChangedAt: serverTimestamp(), logsChangedDay: DAY,
            wipeAt: serverTimestamp(), wipeDay: DAY }));
    });
    it('and a plain correction may name its day', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(updateDoc(doc(db, 'users', KID_EMS), {
            logsChangedAt: serverTimestamp(), logsChangedDay: DAY }));
    });
    it('⚠️ but never a wipe stamped with a client clock', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), {
            logsChangedAt: serverTimestamp(), wipeAt: new Date('2099-01-01'), wipeDay: DAY }));
    });
    it('⚠️ and nothing else may ride along with it', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), {
            logsChangedAt: serverTimestamp(), wipeAt: serverTimestamp(), wipeDay: DAY,
            classId: 'c_other' }));
    });
    it('⚠️ a malformed day is refused', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), {
            logsChangedAt: serverTimestamp(), wipeAt: serverTimestamp(), wipeDay: 'today' }));
    });
    it('⚠️ and never on a student in another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_HMS), {
            logsChangedAt: serverTimestamp(), wipeAt: serverTimestamp(), wipeDay: DAY }));
    });
});

// ⭐ Round 166 (rules v2.19.0) — requirement percentages on users/{uid}.
describe('requirement percentages (users/{uid})', () => {
    it('a teacher may set a student\'s speed and accuracy percentages', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(updateDoc(doc(db, 'users', KID_EMS), { reqSpeedPct: 70, reqAccPct: 90 }));
    });
    it('⚠️ but only whole numbers from 25 to 200', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { reqSpeedPct: 10 }));
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { reqAccPct: 500 }));
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { reqSpeedPct: 70.5 }));
    });
    it('⚠️ and never for a student in another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_HMS), { reqSpeedPct: 70 }));
    });
    it('⚠️⚠️ a student may not set their own', async () => {
        const db = asKidEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { reqSpeedPct: 25 }));
    });
    it('…while the student\'s ordinary writes still work', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(updateDoc(doc(db, 'users', KID_EMS), { lastLockDay: 3 }));
    });
    // ⭐ Round 172 (rules v2.22.0) — the idle wait.
    it('a teacher may set a student\'s idle wait, with the other two or alone', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(updateDoc(doc(db, 'users', KID_EMS), { reqSpeedPct: 70, reqAccPct: 90, reqIdlePct: 400 }));
        await assertSucceeds(updateDoc(doc(db, 'users', KID_EMS), { reqIdlePct: 1000 }));
    });
    it('⚠️ idle wait: whole numbers from 100 to 1000 only', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { reqIdlePct: 50 }));
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { reqIdlePct: 1500 }));
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { reqIdlePct: 250.5 }));
    });
    it('⚠️ idle wait: never for a student in another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_HMS), { reqIdlePct: 300 }));
    });
    it('⚠️⚠️ a student may not set their own idle wait', async () => {
        const db = asKidEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { reqIdlePct: 1000 }));
    });
});

// ⭐ Round 168 (rules v2.20.0) — "this student's lesson records changed".
describe('progress stamp (users/{uid})', () => {
    it('a teacher may stamp progressChangedAt alone', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(updateDoc(doc(db, 'users', KID_EMS), { progressChangedAt: serverTimestamp() }));
    });
    it('or with a minutes stamp', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(updateDoc(doc(db, 'users', KID_EMS), {
            logsChangedAt: serverTimestamp(), logsChangedDay: '2026-11-10', progressChangedAt: serverTimestamp() }));
    });
    it('⚠️ never on a client clock', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { progressChangedAt: new Date('2099-01-01') }));
    });
    it('⚠️ and a day with no stamp at all is refused', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_EMS), { logsChangedDay: '2026-11-10' }));
    });
    it('⚠️ never for another building', async () => {
        const db = asTeacherEms().firestore();
        await assertFails(updateDoc(doc(db, 'users', KID_HMS), { progressChangedAt: serverTimestamp() }));
    });
});

// ⭐ Round 171 (rules v2.21.0) — a student's own write may not lower a day.
describe('day floor (typing_logs)', () => {
    const ID = `${KID_EMS}_2026-12-01`;
    beforeEach(async () => {
        await env.withSecurityRulesDisabled(async (ctx) => {
            await setDoc(doc(ctx.firestore(), 'typing_logs', ID), {
                uid: KID_EMS, schoolId: EMS, classId: 'c_ems', date: '2026-12-01',
                secondsLibrary: 776, charsLibrary: 2400, mistakesLibrary: 150,
                secondsSchool: 300, charsSchool: 900, mistakesSchool: 20 });
        });
    });
    it('a student may raise their own day', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(setDoc(doc(db, 'typing_logs', ID),
            { uid: KID_EMS, date: '2026-12-01', secondsLibrary: 800, charsLibrary: 2500, mistakesLibrary: 151 }, { merge: true }));
    });
    it('…or rewrite it unchanged', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(setDoc(doc(db, 'typing_logs', ID),
            { uid: KID_EMS, date: '2026-12-01', secondsLibrary: 776, charsLibrary: 2400, mistakesLibrary: 150 }, { merge: true }));
    });
    it('⚠️ THE 12-01 WRITE: an unread tab\'s 0/0/0 is refused', async () => {
        const db = asKidEms().firestore();
        await assertFails(setDoc(doc(db, 'typing_logs', ID),
            { uid: KID_EMS, date: '2026-12-01', secondsLibrary: 0, charsLibrary: 0, mistakesLibrary: 0 }, { merge: true }));
    });
    it('⚠️ and so is a few minutes written over the whole day', async () => {
        const db = asKidEms().firestore();
        await assertFails(setDoc(doc(db, 'typing_logs', ID),
            { uid: KID_EMS, date: '2026-12-01', secondsLibrary: 45, charsLibrary: 2600, mistakesLibrary: 160 }, { merge: true }));
    });
    it('⚠️ chars alone dropping is refused too', async () => {
        const db = asKidEms().firestore();
        await assertFails(setDoc(doc(db, 'typing_logs', ID),
            { uid: KID_EMS, date: '2026-12-01', secondsLibrary: 900, charsLibrary: 10, mistakesLibrary: 150 }, { merge: true }));
    });
    it('⚠️ a student may not delete a field to get around it', async () => {
        const db = asKidEms().firestore();
        await assertFails(updateDoc(doc(db, 'typing_logs', ID), { secondsSchool: deleteField() }));
    });
    it('a field the day does not hold yet is free (a first Arcade write)', async () => {
        const db = asKidEms().firestore();
        await assertSucceeds(setDoc(doc(db, 'typing_logs', ID),
            { uid: KID_EMS, date: '2026-12-01', secondsArcade: 30, charsArcade: 0, mistakesArcade: 0 }, { merge: true }));
    });
    it('staff may still lower a day (wipe, delete a run, set the time)', async () => {
        const db = asTeacherEms().firestore();
        await assertSucceeds(updateDoc(doc(db, 'typing_logs', ID), { secondsLibrary: 0, charsLibrary: 0, mistakesLibrary: 0 }));
    });
});
