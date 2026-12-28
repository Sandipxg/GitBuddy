#!/usr/bin/env bash
set -uo pipefail

npx lhci collect
collect_status=$?
if [ "$collect_status" -ne 0 ]; then
  exit "$collect_status"
fi

npx lhci assert
assert_status=$?
npx lhci upload
upload_status=$?

if [ "$assert_status" -ne 0 ]; then
  exit "$assert_status"
fi
exit "$upload_status"
