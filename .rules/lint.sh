#!/bin/bash
# Composite lint runner.
# The code checks below are executed exactly as they were in package.json's
# original `lint` script -- same commands, same order, same arguments.
# This wrapper only observes them and prints a summary plus a final
# SUCCESS / ERROR marker. All steps always run; none is skipped on failure.

FAILED=""
SUMMARY=""

record() {
    local name="$1" ok="$2"
    if [ "$ok" -eq 0 ]; then
        SUMMARY="$SUMMARY$name: OK
"
    else
        SUMMARY="$SUMMARY$name: FAIL
"
        FAILED="$FAILED $name"
    fi
}

tsgo -p tsconfig.check.json
record "tsgo" $?

npx biome lint
record "biome" $?

# check.sh exits 0 even when ast-grep reports violations, so its status is
# derived from whether it produced any output rather than from its exit code.
CHECK_OUTPUT=$(.rules/check.sh 2>&1)
[ -n "$CHECK_OUTPUT" ] && echo "$CHECK_OUTPUT"
[ -z "$CHECK_OUTPUT" ]
record "check.sh" $?

CSS_ERRORS=$(npx tailwindcss -i ./src/index.css -o /dev/null 2>&1 | grep -E '^(CssSyntaxError|Error):.*')
[ -n "$CSS_ERRORS" ] && echo "$CSS_ERRORS"
[ -z "$CSS_ERRORS" ]
record "tailwind" $?

.rules/testBuild.sh
record "testBuild" $?

# Package size guard: tracked + untracked-but-not-ignored files <= 100 MB.
PKG_LIMIT_KB=$((100 * 1024))

if stat -c %s . >/dev/null 2>&1; then
    PKG_STAT=(stat -c %s)          # GNU coreutils
else
    PKG_STAT=(stat -f %z)          # BSD/macOS
fi

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    # Every path git sees: tracked files plus untracked files that are not
    # excluded by .gitignore. Measured on disk, so unstaged edits count too.
    DISK_BYTES=$(git ls-files -co --exclude-standard -z 2>/dev/null \
        | xargs -0 "${PKG_STAT[@]}" 2>/dev/null \
        | awk '{s+=$1} END{printf "%d", s+0}')
    # Tracked files already deleted from disk still live in .git; count them.
    if [ -n "$(git ls-files -d 2>/dev/null)" ]; then
        DELETED_BYTES=$(git ls-files -d -z 2>/dev/null \
            | xargs -0 git ls-files -s -z -- 2>/dev/null \
            | tr '\0' '\n' \
            | awk 'NF {print $2}' \
            | git cat-file --batch-check='%(objectsize)' 2>/dev/null \
            | awk '$1 ~ /^[0-9]+$/ {s+=$1} END{printf "%d", s+0}')
    else
        DELETED_BYTES=0
    fi
    PKG_BYTES=$(( ${DISK_BYTES:-0} + ${DELETED_BYTES:-0} ))
    PKG_KB=$(( (PKG_BYTES + 1023) / 1024 ))
    [ "$PKG_KB" -le "$PKG_LIMIT_KB" ]
    PKG_OK=$?
else
    PKG_KB=0
    PKG_OK=1
    echo "packageSize: FAIL - not a git repository, cannot measure tracked files"
fi

echo "packageSize: tracked+untracked (non-ignored) $(awk -v k="$PKG_KB" 'BEGIN{printf "%.1f", k/1024}')MB / 100MB"
if [ "$PKG_OK" -ne 0 ]; then
    echo "packageSize: FAIL - tracked + untracked (non-ignored) files exceed 100MB. Remediation (ask the user for confirmation before deleting anything):"
    echo "  1. Large files under public/: upload them to a Supabase Storage bucket first, then delete the local copies and commit. Ask the user for explicit confirmation before deleting."
    echo "  2. Files already deleted but still held in .git history: locate the large files and their commits with git rev-list --objects --all, then use git filter-repo to remove only those large-file paths, followed by git reflog expire --expire=now --all and git gc --prune=now. Ask the user for explicit confirmation before executing."
    echo "  3. Oversized non-code files: move files needed at runtime to a Supabase Storage bucket; add files unrelated to the build/runtime environment to .gitignore."
fi
record "packageSize" "$PKG_OK"

echo ""
echo "--------- LINT SUMMARY ---------"
printf '%s' "$SUMMARY"
echo "-------------------------------"
echo ""

if [ -n "$FAILED" ]; then
    echo "ERROR: lint failed ->$FAILED"
    exit 1
fi

echo "SUCCESS"
