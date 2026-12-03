# CreaTShop engineering

## UI/UX and frontend design

- For CreaTShop UI/UX, read [PRODUCT.md](PRODUCT.md) before proposing or evaluating changes. Use Impeccable when available and apply the guidance for the target audience (Customer or Admin) and the requested surface.
- During a redesign, preserve existing workflows, API contracts, permissions, business rules, live data and metric definitions. Verify UI changes against the responsive and accessibility requirements in `PRODUCT.md`.

## Architecture

- CreaTShop-Client is a React 18 / Vite 7 frontend using Axios, Redux and browser routing.
- CreaTShop-server/creatshop is a Java 17 / Spring Boot 3.3.3 backend using Spring Security/JWT, JPA/JDBC and MySQL. Cloudinary handles media. Redis provides an optional category cache with database fallback.
- CreaTShop-ai/server.py provides GET /health and POST /embed using the pinned multilingual-e5-small model and 384-dimensional vectors. Java DiscoveryService performs search, ranking and recommendations.
- Frontend API suffixes depend on the deployment's VITE_API_URL base. Confirm complete /api/v1 contracts in Endpoint and controller mappings.
- Scheduling includes PaymentExpirationJob. Confirm configuration and source before describing deployed behavior.

## Source navigation and graph freshness

- If a local `graphify-out/graph.json` is available, use it for orientation and verify its findings in source. Use source inspection directly on a fresh clone.
- Check built_at_commit, manifest hashes and relevant added/deleted files before relying on graph results. Compare the relevant scope with tracked source and source directories, including untracked additions.
- Verify inferred edges, unresolved calls, HTTP contracts, Spring DI and SQL migrations directly in source. Check the manifest for coverage gaps, including HTML, SCSS, SQL and defense documents.
- Preserve the safety intent of impact analysis by checking callers, contracts, tests and data dependencies before editing. Treat unresolved/unknown impact as an open question requiring source confirmation.
- Use IDE/language-aware rename tooling where available and verify affected references and public contracts.
- READ-ONLY graph work uses JSON reads and traversal in memory. Authorized CLI queries may write a query stamp. Set GRAPHIFY_NO_AUTO_REFRESH=1 and GRAPHIFY_QUERY_LOG_DISABLE=1.
- Prefer local code-only updates after authorized source changes. Guidance-only updates reuse the source graph after freshness checks.
- Use existing test commands from scripts, package.json and CI, selecting checks appropriate to the affected scope.

## Business and security invariants

- Preserve existing business validation, public contracts, money representation, authorization and security checks unless the task explicitly changes them.
- Verify authentication, roles and resource ownership at backend entry points. Confirm public callback routes and their validation independently from authenticated user routes.
- Examine transaction boundaries, rollback behavior, row locks, conditional database updates, lock ordering and concurrent retries for state-changing operations.
- Check idempotency across client retries, lost responses, duplicate callbacks, cancellation and scheduled expiration.
- Compute authoritative order totals from stored prices. Preserve amount validation, purchase/recipient snapshots and stock consistency.
- Reserve stock with positive-quantity/sufficient-stock constraints. Release stock once on the applicable state transition and preserve atomicity with order/payment changes.

## VNPay

- Trace CheckOut.jsx, customerCheckout.js, PaymentReturn.jsx, VNPayController, VNPayService, PaymentLifecycleService and PaymentExpirationJob.
- Both /api/v1/vnpay/return and /api/v1/vnpay/ipn can apply payment results. Validate merchant, signature, amount, provider, order and result fields before state changes.
- URL creation checks payment ownership and pending state, uses the authoritative amount, HMAC-SHA512 and payment ID as vnp_TxnRef.
- Current URL expiry is payment creation plus 15 minutes. Stock expiration includes a five-minute callback grace, with a default 60-second job interval.
- Preserve locked/idempotent transitions for completion, cancellation and stock release. Late success after cancellation/failure becomes REFUND_REQUIRED for reconciliation.
- When changing payment behavior, check relevant existing regression cases for races, retries, invalid callbacks, rollback, expiry and late success.

## Defense documents and task boundaries

- Preserve all BAO_VE_* documents, defense materials, experiment evidence and backups. Edit them only under an explicit request covering that material.
- Configuration/guidance tasks preserve business source and dependency manifests.
- Keep credentials local and inspect only field names and presence. Follow [the repository's Git Flow](docs/GIT_FLOW.md) for branches, pull requests and releases.
