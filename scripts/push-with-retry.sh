#!/usr/bin/env bash
# Used by the scheduled workflows. Another run (or a manual change) can reach
# GitHub while this one is working, which makes a plain "git push" fail.
# So: bring in the newer changes first, then push, and try a few times.
set -u

for attempt in 1 2 3 4 5; do
  if git pull --rebase --autostash && git push; then
    exit 0
  fi
  git rebase --abort 2>/dev/null || true
  echo "Push attempt $attempt did not succeed."
  sleep "${PUSH_RETRY_SECONDS:-15}"
done

echo "Could not publish after 5 attempts."
exit 1
