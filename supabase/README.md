# Supabase project files

Database schema and seed data will be added in the identity and tenancy phase.

Rules:
- Every schema change must be a numbered SQL migration under migrations/.
- Review migrations before applying them to any shared or production database.
- Enable and test Row Level Security for restaurant-owned tables.
- Never commit project secrets, service-role keys, production data, or private exports.
- Keep local seed data synthetic and free of personal information.

The Supabase project itself has not been provisioned or connected yet.
