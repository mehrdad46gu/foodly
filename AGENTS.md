# Foodly contributor instructions

## Product boundaries
- Foodly is a Persian, right-to-left web product for in-restaurant QR ordering.
- Do not add delivery, takeaway, customer accounts, food-order payments, or unapproved feature scope.
- Keep the restaurant manager and cashier operationally independent; stations only access their own station's work.

## Engineering rules
- Use the existing Next.js App Router, TypeScript strict mode, and Tailwind CSS setup.
- Keep business rules out of visual components. Put domain logic in the relevant feature or server-side module.
- Do not create placeholder files or empty modules merely to reserve a future folder.
- Use server-side validation for every sensitive operation. Never trust a restaurant ID, role, price, inventory value, or order status supplied by the browser.
- Every restaurant-owned database query must be scoped and protected by PostgreSQL Row Level Security.
- Never expose a Supabase service-role or secret key in browser code, public environment variables, or Git.
- Verify protected server-side identity with Supabase's validated claims; do not authorize using an unverified cookie or a client-only role.
- Keep migrations versioned and reviewable. Never mutate production schema manually without a migration.
- Monetary values must use integer minor units and an explicit currency unit.
- Keep order creation, daily numbering, payment callbacks, and inventory changes transaction-safe and idempotent.

## Quality gate
Before considering a change complete, run:
1. npm run lint
2. npm run typecheck
3. npm run build

Add focused tests for new business rules as the test structure is introduced. Do not claim a check passed unless it was actually executed successfully.
