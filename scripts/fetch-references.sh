#!/usr/bin/env bash
# Shallow-clones every reference project listed in references/manifest.tsv into
# references/repos/<owner>__<repo>. The clones are gitignored on purpose: they
# are third-party code under their own licenses (several are GPL/AGPL) and must
# not be committed into this repository.
#
# Usage:
#   scripts/fetch-references.sh              # clone anything missing
#   scripts/fetch-references.sh --tier A     # only one tier (A, B or C)
#   scripts/fetch-references.sh --update     # also fast-forward existing clones
#   scripts/fetch-references.sh --pinned     # check out the commit recorded in the manifest
set -u

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
manifest="$root/references/manifest.tsv"
dest="$root/references/repos"
tier=""
update=0
pinned=0

while [ $# -gt 0 ]; do
  case "$1" in
    --tier) tier="$2"; shift 2 ;;
    --update) update=1; shift ;;
    --pinned) pinned=1; shift ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

mkdir -p "$dest"
ok=0; skipped=0; failed=0

# Manifest columns: tier, repo (owner/name), license, commit
while IFS=$'\t' read -r m_tier repo license commit; do
  case "$m_tier" in ''|tier|\#*) continue ;; esac
  if [ -n "$tier" ] && [ "$m_tier" != "$tier" ]; then continue; fi

  dir="$dest/${repo//\//__}"
  if [ -d "$dir/.git" ]; then
    if [ "$update" -eq 1 ]; then
      git -C "$dir" pull --ff-only --depth 1 -q || echo "update failed: $repo" >&2
    fi
    skipped=$((skipped + 1))
    continue
  fi

  cloned=0
  for attempt in 1 2 3; do
    if git clone --depth 1 --single-branch -q "https://github.com/$repo.git" "$dir" 2>/dev/null; then
      cloned=1
      break
    fi
    rm -rf "$dir"
    sleep $((attempt * 3))
  done

  if [ "$cloned" -eq 0 ]; then
    echo "FAILED: $repo" >&2
    failed=$((failed + 1))
    continue
  fi

  if [ "$pinned" -eq 1 ] && [ -n "${commit:-}" ]; then
    git -C "$dir" fetch --depth 1 -q origin "$commit" && git -C "$dir" checkout -q "$commit" \
      || echo "could not pin $repo to $commit" >&2
  fi
  ok=$((ok + 1))
  echo "cloned [$m_tier] $repo ($license)"
done < "$manifest"

echo "done: $ok cloned, $skipped already present, $failed failed"
[ "$failed" -eq 0 ]
