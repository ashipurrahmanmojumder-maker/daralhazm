# DEPLOY-12E Media migration review and rehearsal

## Development baseline verified on December 8, 2026

Neon maps endpoint `ep-lucky-pine-bbofj4f1` to development branch `br-spring-cell-bbh5y9vs` in project `plain-sky-08034655`. The validated pooled and direct URLs resolve to that development compute. Prisma used the direct endpoint for status. PostgreSQL reports 18.7 and database `neondb`. There are 34 application tables and one Prisma history table.

All 15 local migration SHA-256 checksums matched the corresponding database records. All 15 were complete, with zero failed, incomplete or rolled-back entries. Prisma schema validation passed, migration status was up to date, and the read-only live schema diff reported no differences.

| Existing data | Rows |
| --- | ---: |
| User, verified administrator | 1 |
| Session | 5 |
| PasswordResetToken | 2 |
| ThemeSetting | 1 |
| Remaining 30 application tables, including Product, CloudinaryImage, Category, Collection, HeroSlide, Promotion, Order, Invoice and Payment | 0 each |

## Statement review

| Statement group | Finding |
| --- | --- |
| Transaction and lock timeout | `BEGIN` and `COMMIT` wrap the DDL. A five-second local lock timeout bounds lock acquisition. Table locks remain until commit. The timeout does not bound index build time. |
| Enum and registry | The lifecycle enum and `MediaAsset` are additive and start empty. The text ID has a primary key and Prisma generates UUIDs. Registry identity is unique per cloud and provider asset ID, and per cloud and public ID. The development cloud and purpose namespace are checked. Metadata checks require a versioned URL corresponding to the exact record, positive dimensions/version, an allowed format, a SHA-256 digest and a byte count within the upload limit. The optional uploader FK clears on user deletion. |
| Gallery columns | Existing image URLs and public IDs remain. Nullable position, alt fields and registry FK allow preexisting rows to survive without a backfill. Assigned positions require a product and a nonnegative value. Positions are unique per product and can be deferred in a reorder transaction. English and Arabic text uses UTF-8-compatible `VARCHAR(300)`. The media FK restricts registry removal while a gallery reference remains. |
| Featured image | The optional FK matches the product ID and gallery image ID together. Its referenced unique key is nondeferrable. The FK itself is initially deferred to allow linked gallery and product updates in one transaction and rejects a cross-product selection at commit. Legacy featured indexes remain in place. |
| Placement references | The desktop and mobile hero, category, collection, promotion, gift-set slot, about hero and brand story, contact hero and logo each get nullable registry references. Existing URL and JSON fields remain available. `ON DELETE RESTRICT` protects each directly referenced registry row. |
| Indexes and defaults | Placement, uploader, and gallery-FK indexes support reference checks. The featured image index supports lookup by image. The digest index supports duplicate lookup and does not establish uniqueness of the file contents. Lifecycle and timestamp defaults match the candidate Prisma schema. `updatedAt` maintenance is a Prisma writer responsibility. |

The SQL contains no data changes, drops or destructive rewrites. Legacy order is unrecoverable from UUIDs alone. Backfill requires an approved source of truth, and existing featured indexes must remain in use until their mappings are verified. The registry's cloud check deliberately limits this migration to development. The SQL protects declared foreign-key references. It cannot account for media embedded in legacy JSON or text and does not implement application-level retirement locking, dispatch or Cloudinary deletion. Provider deletion remains out of scope.

The [review SQL](./DEPLOY-12D_media_migration.review.sql) and [candidate Prisma patch](./DEPLOY-12E_media_schema.review.patch) are outside the migration tree. The patch applies to the exact local baseline, validates with Prisma 6.19.3 and produces an additive offline Prisma diff. PostgreSQL check constraints and deferral semantics are hand-authored. Prisma's comparison may omit those details, so inspect `pg_constraint` and `pg_indexes` directly during rehearsal. An empty post-migration Prisma diff is a rehearsal requirement.

## Free-plan capacity and branch

The previous `migration-test` branch ID `br-quiet-boat-bbhf4u9s` returned HTTP 404 and is absent from the active branch list. Plan a new schema-only child branch named `media-migration-test` from development. No root branch or existing database needs to be modified.

Neon identifies the organization as Free. The project reports three active branches against the ten-branch allowance, 4,861 compute-unit seconds, about 1.35 CU-hours, and 2.1 MB public transfer. The three branch metadata summaries report approximately 99.5 MB logical storage in aggregate. That sum is an estimate, since Neon accounts for shared branch storage differently. The detailed project consumption API is unavailable on Free. A single 0.25 CU compute for two hours uses about 0.5 CU-hours. Budget one branch slot and up to 50 MB of additional rehearsal storage. The observed headroom supports the rehearsal. Recheck plan, project usage and branch count just before creation. [Neon Free plan limits](https://neon.com/docs/introduction/plans)

## Rehearsal procedure after explicit approval

1. Create only `media-migration-test` as a schema-only child of the verified development branch. Set a 24-hour expiration and one 0.25 CU compute. Stop if the account cannot provide a schema-only branch under Free or if the branch, parent or endpoint cannot be unambiguously verified.
2. Provision a fresh database named `media_rehearsal` **only on that disposable branch** after confirming its branch ID and direct host. A schema-only clone of `neondb` may already contain schema objects, so do not use it for replay. Provision the empty database through the scoped Neon interface, then verify `current_database()`, PostgreSQL version, an empty application catalog, and absence of copied data. Set both Prisma URL variables to the exact TLS direct endpoint and `media_rehearsal` database. Keep URLs out of command-line arguments, logs and `.env.local`.
3. Stage the current schema, the lock file and exact 15 migration directories under the ignored `.tmp/media-migration-test` path. The staging config must read only the verified process URL, with no dotenv fallback. Its `schema` and `migrations.path` point at the staged copies. Run `pnpm exec prisma validate --config .tmp/media-migration-test/prisma.config.ts`, then `pnpm exec prisma migrate deploy --config .tmp/media-migration-test/prisma.config.ts`. Compare all 15 checksums, check 34 application tables and require an empty baseline diff.
4. Insert only synthetic legacy fixtures on the disposable database before migration 16. Include two products with differently ordered images, a featured legacy index, a published hero, a category, collection, promotion and homepage content. Record stable IDs, counts and canonical fixture values so they can be compared afterward. Use fake asset IDs and URLs. No Cloudinary operations are necessary.
5. Reverify the staged target. Apply the candidate schema patch to the staged schema and add the reviewed SQL as `20261208120000_media_asset_registry/migration.sql` in the staged migration path. Record its checksum. Confirm `prisma migrate status` reports exactly one pending migration, then run `prisma migrate deploy` once using the isolated config. Confirm 16 completed records, all checksums, zero failures and 35 application tables. Verify that preexisting fixture fields and IDs survived.
6. Use committed synthetic changes across separate connections to prove reorder and featured selection persist. Verify duplicate positions, negative and unowned positions, cross-product featured references, foreign namespaces, mismatched URLs, and duplicate provider IDs are rejected. Confirm both localized descriptions round-trip and inspect desktop and mobile banner, collection, gift-set and other placement references. Attempt to remove a referenced registry fixture inside a rollback-scoped transaction and expect foreign-key rejection. Keep provider deletion disabled. Legacy JSON and rich-text reference protection must pass separate application tests before deletion can be considered.
7. Run `pnpm exec prisma migrate diff --from-schema-datasource .tmp/media-migration-test/schema.prisma --to-schema-datamodel .tmp/media-migration-test/schema.prisma --exit-code` with the isolated process URLs and isolated `--config` for the installed Prisma CLI. Require exit 0. Compare constraint definitions, deferred behavior and indexes against the review SQL through read-only catalog queries. Allow no unexplained drift.

## Recovery and decision

Capture the verified endpoint, baseline checksums and a pre-migration timestamp. If migration 16 fails, stop and preserve the Prisma error, history and catalog. PostgreSQL should roll back the transaction's DDL, but Prisma can retain a failed migration record. Verify the catalog before further actions. Do not resolve, reset, or edit historical migrations as an automatic retry. Preserve the disposable branch for review until its approved expiration. A new isolated replay or recovery action requires approval. If the change applies but fails the fixture tests, discard the candidate for release and revise it from the recorded evidence. Shared development is outside the rehearsal.

**GO for approval to create and rehearse on the isolated Free-plan branch only. NO-GO for shared development or any provider deletion.** A real rehearsal and a separately reviewed backfill and application rollout remain required.
