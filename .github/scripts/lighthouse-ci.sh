#!/usr/bin/env bash
set -uo pipefail

npx --yes @lhci/cli@0.18.0 collect
collect_status=$?

assert_status=0
if [ "$collect_status" -eq 0 ]; then
  npx --yes @lhci/cli@0.18.0 assert
  assert_status=$?
fi

npx --yes @lhci/cli@0.18.0 upload
upload_status=$?

if [ "$collect_status" -ne 0 ]; then
  exit "$collect_status"
fi
if [ "$assert_status" -ne 0 ]; then
  exit "$assert_status"
fi
exit "$upload_status"
