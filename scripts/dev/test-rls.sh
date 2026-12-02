#!/usr/bin/env bash
# Black-box security test of a Supabase project's RLS, triggers and storage policies, through the
# real REST, Auth and Storage APIs (complements the pgTAP tests in supabase/tests, which run in SQL).
#
#   Local stack (pnpm db:start; seed account from supabase/seed.sql):
#     NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key from pnpm db:status> \
#     TEST_EMAIL=owner@certify.local TEST_PASSWORD=certify-local-dev pnpm test:rls
#   Hosted TEST project:
#     TEST_EMAIL=owner@example.com TEST_PASSWORD='...' pnpm test:rls
#
# Reads NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY from the environment or from
# .env.development.local. Use ONLY against the local stack or a TEST project: it creates and deletes a
# few rows, and if a protection is broken the privilege-escalation checks WILL change that account.
# The account must be an owner with a tenant (local: the seed; hosted: scripts/sql/seed-test-owner.sql).
set -u
cd "$(dirname "$0")/../.."
[ -f .env.development.local ] && { set -a; . ./.env.development.local; set +a; }
URL="${NEXT_PUBLIC_SUPABASE_URL:-}"; ANON="${NEXT_PUBLIC_SUPABASE_ANON_KEY:-}"
EMAIL="${TEST_EMAIL:-}"; PASS="${TEST_PASSWORD:-}"
[ -z "$URL$ANON$EMAIL$PASS" ] || [ -z "$URL" ] || [ -z "$ANON" ] || [ -z "$EMAIL" ] || [ -z "$PASS" ] && { echo "Set TEST_EMAIL and TEST_PASSWORD (and Supabase URL/anon key)."; exit 2; }
case "$URL" in *sizkerfuugstymsxxehs*|http://127.0.0.1:54321*|http://localhost:54321*) ;; *) [ "${ALLOW_ANY_PROJECT:-}" = "1" ] || { echo "Refusing: $URL is not the known test project. Set ALLOW_ANY_PROJECT=1 if you are sure."; exit 2; } ;; esac

pass=0; fail=0
check() { # name, expected-substring, actual
  if printf '%s' "$3" | grep -qF -- "$2"; then pass=$((pass+1)); printf "  PASS  %s\n" "$1"; else fail=$((fail+1)); printf "  FAIL  %s\n        expected to contain: %s\n        got: %s\n" "$1" "$2" "$(printf '%s' "$3" | cut -c1-200)"; fi
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
TOKEN=$(curl -s "$URL/auth/v1/token?grant_type=password" -H "apikey: $ANON" -H "Content-Type: application/json" -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}" | python3 -c "import sys,json;print(json.load(sys.stdin).get('access_token',''))")
[ -z "$TOKEN" ] && { echo "Login failed"; exit 2; }
A=(-H "apikey: $ANON" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json"); N=(-H "apikey: $ANON" -H "Content-Type: application/json")
R=(-H 'Prefer: return=representation')
TID=$(curl -s "$URL/rest/v1/tenants?select=id&limit=1" "${A[@]}" | python3 -c "import sys,json;d=json.load(sys.stdin);print(d[0]['id'] if d else '')")
echo "== owner"
check "own profile has role owner" '"role":"owner"' "$(curl -s "$URL/rest/v1/profiles?select=role" "${A[@]}")"
check "user sees only their own profile" 'exactly-one' "$(curl -s "$URL/rest/v1/profiles?select=id" "${A[@]}" | python3 -c "import sys,json;n=len(json.load(sys.stdin));print('exactly-one' if n==1 else f'{n}-profiles')")"
check "owner sees own tenant" '"id"' "$(curl -s "$URL/rest/v1/tenants?select=id" "${A[@]}")"
check "owner inserts member in own tenant (201)" 201 "$(code -X POST "$URL/rest/v1/members" "${A[@]}" -d "{\"tenant_id\":\"$TID\",\"name\":\"RLS Test\",\"email\":\"rls.test@example.com\"}")"
check "owner inserts template in own tenant" '"status":"draft"' "$(curl -s -X POST "$URL/rest/v1/templates" "${A[@]}" "${R[@]}" -d "{\"tenant_id\":\"$TID\",\"name\":\"RLS Test\",\"category\":\"x\",\"orientation\":\"landscape\"}")"
check "owner cannot create a tenant owned by someone else" 403 "$(code -X POST "$URL/rest/v1/tenants" "${A[@]}" -d '{"name":"Evil","owner_user_id":"00000000-0000-0000-0000-000000000001"}')"
echo "== privilege escalation (must be refused)"
for body in '{"role":"staff"}' '{"subscription":false}' '{"is_active":false}' '{"email":"other@example.com"}' '{"full_name":"Changed"}'; do
  check "profile update $body refused (writes are server-only)" 'permission denied' "$(curl -s -X PATCH "$URL/rest/v1/profiles?email=eq.$EMAIL" "${A[@]}" "${R[@]}" -d "$body")"
done
check "inserting a profile for another account refused" 'permission denied' "$(curl -s -X POST "$URL/rest/v1/profiles" "${A[@]}" -d '{"id":"00000000-0000-0000-0000-000000000001","email":"victim@example.com","role":"owner"}')"
check "deleting a profile refused" 'permission denied' "$(curl -s -X DELETE "$URL/rest/v1/profiles?email=eq.$EMAIL" "${A[@]}")"
echo "== anonymous"
check "anon reads members(name, organization)" '"name"' "$(curl -s "$URL/rest/v1/members?select=name,organization" "${N[@]}")"
check "anon cannot read members.email" 'permission denied' "$(curl -s "$URL/rest/v1/members?select=email" "${N[@]}")"
for t in profiles tenants tenant_members tenant_invites certificate_render_data; do
  out="$(curl -s "$URL/rest/v1/$t?select=*" "${N[@]}")"
  # either no rows (RLS) or no table privilege at all; both mean anon sees nothing
  case "$out" in "[]"|*"permission denied"*) check "anon sees no rows in $t" "$out" "$out" ;; *) check "anon sees no rows in $t" "[]" "$out" ;; esac
done
check "anon cannot insert certificates (401)" 401 "$(code -X POST "$URL/rest/v1/certificates" "${N[@]}" -d '{"certificate_no":"X","name":"X","issue_date":"2026-01-01","public_id":"x"}')"
echo "== storage"
python3 -c "import base64;open('/tmp/rls-test.png','wb').write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='))"
check "owner uploads to templates bucket (200)" 200 "$(code -X POST "$URL/storage/v1/object/templates/rls-test/t.png" "${A[@]:0:4}" -H 'Content-Type: image/png' --data-binary @/tmp/rls-test.png)"
check "public URL readable without login (200)" 200 "$(code "$URL/storage/v1/object/public/templates/rls-test/t.png")"
check "anon upload to templates refused" '"statusCode"' "$(curl -s -X POST "$URL/storage/v1/object/templates/rls-test/anon.png" -H "apikey: $ANON" -H 'Content-Type: image/png' --data-binary @/tmp/rls-test.png)"
check "owner upload to certificates refused (server only)" '"statusCode"' "$(curl -s -X POST "$URL/storage/v1/object/certificates/rls-test/t.png" "${A[@]:0:4}" -H 'Content-Type: image/png' --data-binary @/tmp/rls-test.png)"
check "non-image upload refused" '"statusCode"' "$(curl -s -X POST "$URL/storage/v1/object/profile/rls-test/x.txt" "${A[@]:0:4}" -H 'Content-Type: text/plain' --data-binary hello)"
echo "== cleanup"
code -X DELETE "$URL/rest/v1/members?email=eq.rls.test@example.com" "${A[@]}" >/dev/null
code -X DELETE "$URL/rest/v1/templates?name=eq.RLS%20Test" "${A[@]}" >/dev/null
curl -s -X DELETE "$URL/storage/v1/object/templates" "${A[@]}" -d '{"prefixes":["rls-test/t.png"]}' >/dev/null
rm -f /tmp/rls-test.png
echo; echo "passed: $pass   failed: $fail"; [ "$fail" -eq 0 ]
