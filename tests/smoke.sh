#!/usr/bin/env bash
# Smoke test: lint every PHP file, start the site, check pages in both languages and one booking.
# Run from the project root:  bash tests/smoke.sh
set -euo pipefail

PORT=${PORT:-8099}
BASE="http://127.0.0.1:$PORT"
fail() { echo "FAIL: $*"; exit 1; }

echo "1/4 PHP syntax"
find app config lang public -name '*.php' -print0 | xargs -0 -n1 php -l > /dev/null

echo "2/4 Translation keys (lang/en.php and lang/fr.php must match)"
php -r '
  $flat = function ($a, $p = "") use (&$flat) { $o = []; foreach ($a as $k => $v) { if (is_array($v) && !array_is_list($v) && $k !== "groups") $o += $flat($v, "$p$k."); else $o["$p$k"] = 1; } return $o; };
  $en = $flat(require "lang/en.php"); $fr = $flat(require "lang/fr.php");
  $d = array_merge(array_keys(array_diff_key($en, $fr)), array_keys(array_diff_key($fr, $en)));
  if ($d) { fwrite(STDERR, "Missing in one language: " . implode(", ", $d) . "\n"); exit(1); }'

echo "3/4 Pages"
STORAGE_BACKUP=$(mktemp -d)
cp -a storage/. "$STORAGE_BACKUP"/ 2>/dev/null || true
php -S 127.0.0.1:$PORT -t public public/index.php > /dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; rm -rf storage/*.jsonl storage/ratelimit.json; cp -a "$STORAGE_BACKUP"/. storage/ 2>/dev/null; rm -rf "$STORAGE_BACKUP"' EXIT
sleep 1

check() { # path expected-status text-that-must-appear
  local body status
  body=$(curl -s -w '\n%{http_code}' "$BASE$1"); status=${body##*$'\n'}; body=${body%$'\n'*}
  [ "$status" = "$2" ] || fail "$1 returned $status, expected $2"
  [ -z "${3:-}" ] || grep -q "$3" <<< "$body" || fail "$1 does not contain: $3"
  echo "  ok $1"
}
check /                     200 '<html lang="en"'
check /fr/                  200 '<html lang="fr"'
check /legal                200 'Legal notice'
check /fr/mentions-legales  200 'Mentions légales'
check /privacy              200 ''
check /fr/confidentialite   200 ''
check /terms                200 ''
check /fr/conditions        200 ''
for page in /legal /fr/mentions-legales /privacy /fr/confidentialite /terms /fr/conditions; do
  ! curl -s "$BASE$page" | grep -qE '\[\[|\{site:' || fail "$page shows an unfilled detail"
done
check /does-not-exist       404 'href="/#fleet"'
check /sitemap.xml          200 'hreflang="fr"'
check /api/pricing.php      200 '"locations"'

echo "4/4 Booking API"
DATE=$(php -r 'echo date("Y-m-d", strtotime("+3 days"));')
BOOKING="{\"lang\":\"fr\",\"from\":\"nce\",\"to\":\"cannes\",\"cls\":\"business\",\"date\":\"$DATE\",\"time\":\"12:00\",\"pax\":2,\"bags\":1,\"name\":\"Test\",\"phone\":\"+33600000000\",\"email\":\"test@example.com\",\"terms\":true}"
RES=$(curl -s -X POST "$BASE/api/book.php" -H 'Content-Type: application/json' \
  -d "$BOOKING")
grep -q '"ok":true' <<< "$RES" || fail "booking: $RES"
grep -q '"total":120' <<< "$RES" || fail "booking price changed: $RES"
RES=$(curl -s -X POST "$BASE/api/book.php" -H 'Content-Type: application/json' -d '{"lang":"fr","from":"nce","to":"nce"}')
grep -q 'destination' <<< "$RES" || fail "French validation message: $RES"
RES=$(curl -s -X POST "$BASE/api/book.php" -H 'Content-Type: application/json' -d "${BOOKING/{/{\"mode\":\"hourly\",}")
grep -q '"ok":false' <<< "$RES" || fail "hourly booking should be refused: $RES"
echo "  ok booking + French error"

echo "All checks passed."
