-- LOCAL CI ONLY: a synthetic Auth identity used to exercise staging.sql.
-- No phone is inserted or confirmed. This file must never be applied to a hosted project.
insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data
)
values (
  '10000000-0000-4000-8000-000000000099',
  '00000000-0000-0000-0000-000000000000',
  'authenticated',
  'authenticated',
  'foodly-staging-owner@example.com',
  'not-a-real-password-hash',
  now(),
  now(),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Foodly Staging Manager"}'::jsonb
);
