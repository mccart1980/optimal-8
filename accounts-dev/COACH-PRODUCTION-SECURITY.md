# Coach Mode — what a real service must have before it is switched on

Status on 27 December 2026: Coach Mode runs only against the development
stand-in in this folder. That stand-in listens on this machine only, refuses
every other address, and holds invented accounts. Nothing below is met by the
stand-in merely because its tests pass. Each line is a gate: it needs its own
evidence before any coach feature reaches a real person.

The words "must" and "must not" are requirements. "Now" describes the
stand-in as it is at this commit.

## 1. Who is signing in

1. Email addresses must be verified before an account can coach or be coached.
   Now: not verified.
2. Passwords must be stored with a slow, salted method and compared in
   constant time. Now: scrypt with a per-account salt and a constant-time
   comparison, including for unknown addresses.
3. A sign-in must expire and must be revocable from the account. Now: seven
   days, stored as a hash of the token; no list of signed-in phones and no
   "sign out everywhere".
4. Attempt limits must survive a restart and be shared between servers.
   Now: eight a minute per route and account, held in memory only.
5. Account recovery must not let anyone take over a coach or athlete account
   by controlling an email address alone for a short time. Now: no recovery.

## 2. Age

1. The stand-in accepts a self-reported age and keeps under-18s out of every
   coaching link. A typed age is not proof.
2. Before release there must be a decision, taken with legal advice, on age
   assurance and on whether under-18s are ever allowed. If they are, a
   guardian route and the UK Children's Code apply, and none of the present
   screens are suitable as they stand.

## 3. Joining, declining and blocking

1. An invitation must be single-use, expire, and work only for the athlete it
   was made for. Now: yes; stored as a hash; 43-character random code.
2. A coach must not be able to find out whether an account exists. Now: the
   development invitation takes an account ID and answers differently for an
   unknown one. The real service must invite by a code or link the coach
   hands over, never by looking up an account.
3. A coach must not be able to find out that an athlete has blocked their
   team. Now: a blocked invitation gets the same answer as a successful one
   and is simply not stored. The real service must also make the two cases
   take the same time and leave the same trace for the coach.
4. Declining and blocking must need no reason and must always be available.
   Now: yes.
5. Invitations per coach must be limited so they cannot be used to pester.
   Now: only the general attempt limit.

## 4. What a coach can see

1. Joining shares only the roster entry and the programmes that coach
   proposes. Workout reports and workout results are shared one at a time by
   the athlete's own choice. Food targets are a separate consent.
2. There must be no setting that shares automatically. Now: each kind is
   either "ask me each time" or "never"; there is no "always".
3. Turning a kind to "never" must remove what was already shared and refuse
   new items. Now: yes, and the coach is shown "not shared", never a zero.
4. A workout with no report must never be shown as missed. Now: the coach's
   views say "no reports".
5. Individual sets, readiness answers, pain or health answers, notes and
   photos must never be sent to a coach. Now: there is no route that sends
   them.
6. When a link ends, by either side or by the coach closing their account,
   the coach's access must end at once and must not return if the athlete
   later continues a kept programme. Now: yes; covered by the access and
   state-matrix tests.

## 5. Kept programme records

1. A kept programme is the athlete's private copy of a programme they
   accepted. It must open exactly as accepted or not at all.
2. A plain checksum is not enough. Anyone able to write to the database can
   change a programme and recompute a plain checksum, and the change would
   pass. Now: each record carries a keyed signature (HMAC-SHA-256, marked
   with its key version) over the athlete, the origin, the start date and
   the programme text. The key is derived from the service secret, so a
   database write alone cannot forge it. There is no unsigned mode: the
   record store will not start without a key. A record that fails is
   isolated and can only be deleted.
3. Nothing may be signed automatically. Now: a record is signed at the
   moment the athlete accepts, and nowhere else in normal running. Start-up
   signs nothing and recreates nothing. A record with no signature, an older
   plain checksum, or a signature that does not match is refused, and stays
   refused across restarts. (Found in cross-audit on 28 December 2026:
   start-up used to sign anything that looked like an older record, so an
   altered record became "verified" after a restart. Tested now on a
   database file, through one and two restarts.)
4. Records made before signing existed may be signed only by an explicit,
   one-off operator step. Now: the operator takes a fingerprint of the exact
   unsigned records from a copy they trust and passes it in. The step signs
   only if the database still holds exactly those records, runs at most once,
   refuses a database that already holds signed records, refuses if its own
   record of an earlier run has been altered, and never signs a record that
   fails its other checks. In production this step must also be logged
   outside the database and approved by a second person.
5. The real service must keep the key in a managed key store, never in the
   database or the code, and have a tested way to change keys and re-sign.
6. A keyed signature does not stop an old, validly signed record being put
   back. The real service must add a version counter per record and an
   append-only log held separately from the main database.
7. The same applies to programmes while a link is live: they must be
   protected to the same standard before release. Now: live programmes are
   checked by a plain digest only.

## 6. Storage, transport and the phone

1. All traffic must use HTTPS. Now: the app refuses any address that is not
   HTTPS, apart from this machine during development.
2. Backups must be encrypted so the service cannot read them without the
   key. Now: AES-256-GCM with a key supplied at start-up; key handling in
   production is undecided.
3. The sign-in token must live in the phone's secure storage and must not be
   handed to screens. Now: screens receive operations only.
4. An answer that arrives after the screen has moved on must be dropped.
   Now: the sharing, kept-programme, invitation, progress and history panels
   do this, including "continue". The other coach panels must be checked.

## 7. Every request

1. Each route must check, on the server, that the caller is the coach of
   that team or the athlete concerned, and nothing more. Now: 92 access
   checks and a 24-case state matrix pass on the stand-in. They must be run
   again against the real service, and the 92 must be added to the
   automated run (today they are run by hand).
2. Unknown fields must be refused. Now: the routes added in Cycles 3 and 4
   refuse them. Older routes must be checked one by one.
3. A repeated request must give the same answer and must not double
   anything. Now: tested for continue, move and stop. The rest must be
   tested before release.

## 8. Records of what happened

1. The athlete must be able to read their own history of sharing and
   programme decisions. Now: yes.
2. A coach must not be able to read the service's audit log. Now: there is
   no route to it.
3. After an athlete leaves, their history must stop identifying the team.
   Now: yes.
4. There must be a stated period for keeping audit entries and a way to
   remove them when it ends. Now: undecided.

## 9. People's rights and the law (UK)

1. A data protection impact assessment must be completed before release.
   Training, nutrition and anything health-related needs particular care.
2. There must be a published privacy notice, a lawful basis for each kind of
   data, and a record of each consent with its date.
3. An athlete must be able to export and delete their data. Deleting an
   account must remove their records and end their links. Now: account
   deletion cascades in the stand-in; export of coaching data does not exist.
4. Coaches handle athletes' data. Their duties must be set out in terms they
   accept.
5. There must be a way to report a coach or an athlete, and someone
   responsible for acting on it.

## 10. Running it

1. Independent security testing must be completed and its findings closed.
2. Monitoring, alerts, tested backups and a written plan for a data incident,
   including the 72-hour reporting duty, must exist.
3. No personal data may appear in logs.
4. Costs must be approved by the owner before any paid service is used.

## Not decided

- Where the real service will run and who operates it.
- Age assurance and whether under-18s are ever allowed.
- Key storage and rotation.
- How long audit entries are kept.
- Whether continuing a kept programme is switched on. It stays off until it
  has been proven on the phone.
