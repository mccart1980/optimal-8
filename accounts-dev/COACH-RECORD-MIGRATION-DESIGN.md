# Moving older kept-programme records to the signed format, and keeping live programmes honest

Status: **design only. Nothing in this note is built or switched on.** Cycle 5, for joint review.

## The problem in one paragraph

Since Cycle 4 every kept programme carries a keyed signature. A record without one is refused, always, and start-up never signs anything. That closed a real hole (an altered record could be "verified" after a restart). It also means records made before the change cannot be opened: in the Cycle 4 audit, 0 of 23 kept programmes made by the Cycle 3 candidate opened on the Cycle 4 candidate. No real athlete has such records today, because the service is a stand-in with invented accounts. A real service would. This note says how to move them without re-opening the hole.

## What must be true afterwards

1. A record is accepted only if it can be traced to something the service itself wrote and has kept safe since. "It looks like an old record" is never enough.
2. Moving records is one deliberate, named, recorded operation run by an operator. It never happens at start-up, on read, or as a side effect.
3. It is all-or-nothing per run and can be put back exactly as it was.
4. A record that cannot be traced stays refused, is counted, and is reported. It is never deleted by the move.
5. An athlete never loses a programme that was genuinely theirs because of the move. The coach never regains access because of it.
6. Live (accepted, active) programmes get the same guarantee as kept ones: what the athlete trains from is what was reviewed and accepted.

## Where trust can honestly come from

An older record has no signature, so trust has to come from somewhere else that an attacker with write access to the kept-programme table could not also have forged. In order of strength:

| Source | What it proves | Use |
|---|---|---|
| A. The assignment's stored plan and digest (`coach_assignment_plans`), still present | The kept copy matches the exact programme that was reviewed and accepted | Sign the kept record |
| B. A history entry written at acceptance that carries the plan reference, start date and digest | The athlete accepted a programme with this digest | Sign only if the kept record's own digest matches it |
| C. A signed backup taken before the change, verified with the backup's own key | The record existed in this form at that time | Sign, and record the backup's identity |
| D. Nothing | Nothing | Stay refused |

Rule: a record is moved only on A, or B, or C. Two agreeing sources are recorded but not required. The kept record's manifest digest is recomputed from its content in every case; a stored digest is never taken on trust.

Why not "sign everything that has no signature yet": that is exactly the Cycle 4 defect. A row planted or edited before the move would come out signed.

## The operation

One command, run by an operator, never by the app:

```
migrate-kept-records --plan            # reads only; writes a report
migrate-kept-records --apply <reportId> --operator <name>
migrate-kept-records --rollback <runId> --operator <name>
```

**Plan (read-only).** For every unsigned kept record: recompute the digest, look for sources A, B, C, and classify it `traceable` (with the source) or `untraceable` (with the reason). Write a report: counts, and for each record its id, athlete, classification and source, plus a fingerprint of the whole unsigned set (a hash over the ids and recomputed digests, sorted). Nothing is changed.

**Apply.** Requires the report id. Inside one database transaction:

1. Recompute the fingerprint of the unsigned set. If it differs from the report's, stop: something changed since the plan was reviewed.
2. Copy every row about to change into `kept_record_migration_backup(run, id, row_json)`.
3. For each `traceable` record, check its source again, then write the signature.
4. Write one row to `kept_record_migrations(run, at, operator, report, fingerprint, signed, refused, code_commit)`.
5. Verify every newly signed record with the normal read path. Any failure rolls the whole transaction back.

If the process dies at any point the transaction never commits and nothing has changed.

**Rollback.** Inside one transaction: restore every row from `kept_record_migration_backup` for that run, check the restored set's fingerprint equals the one recorded at apply, and mark the run rolled back. Records signed by that run go back to unsigned and are refused again, which is the safe state.

**Untraceable records** are left exactly as they are. The athlete's "programmes I keep" list already shows a damaged record as unavailable with a way to delete it; the same wording covers these. They are listed in the report so an operator can investigate from backups.

## Keys

- The signing key stays derived from the service key as now. The move does not introduce a second way to sign.
- Changing the service key is a separate operation with its own design: sign with the new key while the old one can still verify, then retire the old one. It must not be folded into this move.

## Live programme integrity

Today an accepted programme is checked on read: source commit and manifest digest must match the stored plan, or the read is refused. That is sound. Three gaps to close when this is built:

1. **The phone's copy.** When a programme is applied to the phone's calendar, the phone keeps the digest it applied. On every sync the phone should compare that digest with the service's for the same assignment and stop, with a plain message, if they differ. Neither side silently wins.
2. **Amendments.** An amendment is a new assignment that names its base assignment and base digest. Accepting it already checks the base is still the active one. The check should also be made when the amendment is applied to the phone, so an amendment cannot land on a calendar that has moved on.
3. **Athlete confirmations (new in Cycle 5).** The athlete's confirmation of their own abilities is stored against the assignment. It should be included in what the kept-record signature covers, so a kept programme carries proof that the athlete, not the coach, vouched for what it relies on.

## Tests that must exist before this is switched on

- A planted unsigned record with no source stays refused after plan, apply and restart.
- An altered record whose stored digest was also altered stays refused (the digest is recomputed).
- A genuine older record with source A opens after apply, and is refused again after rollback.
- Apply with a changed set since the plan stops and changes nothing.
- A crash injected after step 3 leaves the database exactly as before.
- Two applies of the same report: the second does nothing and says so.
- The coach's access to a former athlete is unchanged by any of the above.
- The nine-variant restart attack from the Cycle 4 audit still passes, unchanged.

## What this is not

It is not a way to open records nobody can vouch for, and it does not run by itself. If no trustworthy source exists for a record, the right outcome is that it stays closed and the athlete is told so plainly.
