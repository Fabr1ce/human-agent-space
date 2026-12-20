#!/bin/sh
# Run the read-only reviewer agent on a diff and turn its VERDICT line into an
# exit code. See REVIEW.md.
#
# Usage: scripts/review.sh <diff-file> [output-file]
#
# Exit codes:
#   0  VERDICT: PASS or VERDICT: WARN
#   1  VERDICT: FAIL
#   2  BLOCKED: the review could not run or produced no verdict
#
# Environment:
#   HAS_REVIEW_MODEL    reviewer model (default: gpt-5.6-terra)
#   HAS_REVIEW_AGENT    Kiro agent name (default: reviewer)
#   HAS_REVIEW_TIMEOUT  seconds before the review is abandoned (default: 600)
#   KIRO_CLI            kiro-cli executable (default: kiro-cli)
set -u

blocked() {
  printf 'BLOCKED: %s\n' "$1" >&2
  exit 2
}

diff_file=${1:-}
output_file=${2:-}
[ -n "$diff_file" ] || blocked 'usage: review.sh <diff-file> [output-file]'
[ -s "$diff_file" ] || blocked "no diff to review at $diff_file"

kiro=${KIRO_CLI:-kiro-cli}
command -v "$kiro" >/dev/null 2>&1 || blocked "$kiro was not found; install Kiro CLI"
model=${HAS_REVIEW_MODEL:-gpt-5.6-terra}
agent=${HAS_REVIEW_AGENT:-reviewer}
limit=${HAS_REVIEW_TIMEOUT:-600}

prompt="Start with the exact name of your model. Review the diff at $diff_file as REVIEW.md describes. End with one line: VERDICT: PASS, VERDICT: WARN or VERDICT: FAIL."

raw=$(mktemp) || blocked 'could not create a temporary file'
errors=$(mktemp) || blocked 'could not create a temporary file'
trap 'rm -f "$raw" "$errors"' EXIT

invoke() {
  if command -v timeout >/dev/null 2>&1; then
    timeout "$limit" "$@"
  else
    "$@"
  fi
}

# Only read tools are trusted. The reviewer can never write files or run commands.
if ! invoke "$kiro" chat --v3 --agent "$agent" --model "$model" --no-interactive \
  --trust-tools=read_file,grep_search "$prompt" >"$raw" 2>"$errors"; then
  cat "$errors" >&2
  blocked "the reviewer exited with an error (model $model, agent $agent)"
fi

escape=$(printf '\033')
review=$(sed "s/${escape}\[[0-9;?]*[A-Za-z]//g" "$raw")
printf '%s\n' "$review"
if [ -n "$output_file" ]; then
  mkdir -p "$(dirname "$output_file")" || blocked "could not create the folder for $output_file"
  printf '%s\n' "$review" >"$output_file"
fi

line=$(printf '%s\n' "$review" | grep -E '^VERDICT: (PASS|WARN|FAIL)[[:space:]]*$' | tail -n 1)
[ -n "$line" ] || blocked 'the reviewer gave no VERDICT line'

case $line in
  'VERDICT: FAIL'*) exit 1 ;;
  *) exit 0 ;;
esac
