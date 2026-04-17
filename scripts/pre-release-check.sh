#!/bin/bash
# Shadow Ronin — Pre-Release Check Script
# Run this before every production build to catch common submission blockers.
# Usage: bash scripts/pre-release-check.sh

set -e
PASS=0
FAIL=0

check() {
  local label="$1"
  local result="$2"   # "pass" or "fail"
  local detail="$3"
  if [ "$result" = "pass" ]; then
    echo "  ✅ PASS  $label"
    PASS=$((PASS+1))
  else
    echo "  ❌ FAIL  $label — $detail"
    FAIL=$((FAIL+1))
  fi
}

echo ""
echo "═══════════════════════════════════════════"
echo "  Shadow Ronin — Pre-Release Check"
echo "═══════════════════════════════════════════"
echo ""

# ── 1. Placeholder achievement IDs ────────────────────────────────
echo "[ 1 ] Checking for placeholder achievement IDs..."
COUNT=$(grep -r "CgkI_REPLACE" src/ 2>/dev/null | wc -l | tr -d ' ')
if [ "$COUNT" -eq 0 ]; then
  check "No CgkI_REPLACE_* placeholders" "pass" ""
else
  check "No CgkI_REPLACE_* placeholders" "fail" "$COUNT placeholder(s) found — replace in PlayServices.ts and set PLACEHOLDER_MODE=false"
fi

# ── 2. PLACEHOLDER_MODE off ────────────────────────────────────────
echo "[ 2 ] Checking PLACEHOLDER_MODE..."
if grep -q "^const PLACEHOLDER_MODE = false" src/core/PlayServices.ts 2>/dev/null; then
  check "PLACEHOLDER_MODE = false" "pass" ""
else
  check "PLACEHOLDER_MODE = false" "fail" "Still true — replace CgkI_REPLACE_* IDs then set PLACEHOLDER_MODE = false"
fi

# ── 3. Bare console.log count (unwrapped dev logs) ────────────────
echo "[ 3 ] Counting unguarded console.log statements..."
# Only count lines where console.log is NOT wrapped in import.meta.env?.DEV
LOG_COUNT=$(grep -r "console\.log" src/ 2>/dev/null | grep -v "meta\.env" | wc -l | tr -d ' ')
if [ "$LOG_COUNT" -eq 0 ]; then
  check "No bare console.log (all guarded by import.meta.env?.DEV)" "pass" ""
elif [ "$LOG_COUNT" -lt 5 ]; then
  check "Bare console.log count < 5" "pass" "($LOG_COUNT found — acceptable)"
else
  check "Bare console.log count < 5" "fail" "$LOG_COUNT unguarded console.log found — wrap in import.meta.env?.DEV guard"
fi

# ── 4. TypeScript compilation ─────────────────────────────────────
echo "[ 4 ] TypeScript compilation..."
TS_OUT=$(npx tsc --noEmit 2>&1)
if [ -z "$TS_OUT" ]; then
  check "tsc --noEmit (zero errors)" "pass" ""
else
  check "tsc --noEmit (zero errors)" "fail" "$(echo "$TS_OUT" | head -3)"
fi

# ── 5. Privacy policy exists ──────────────────────────────────────
echo "[ 5 ] Checking privacy policy..."
if [ -f "public/privacy.html" ]; then
  check "public/privacy.html exists" "pass" ""
else
  check "public/privacy.html exists" "fail" "File missing"
fi

# ── 6. Icon exists ────────────────────────────────────────────────
echo "[ 6 ] Checking app icon..."
if [ -f "public/icon.png" ] || [ -f "public/icon.svg" ]; then
  check "App icon file exists" "pass" ""
else
  check "App icon file exists" "fail" "public/icon.png (512×512) required for Play Console"
fi

# ── 7. versionCode / versionName ─────────────────────────────────
echo "[ 7 ] Checking Android version fields..."
if grep -q "versionCode" android/app/build.gradle 2>/dev/null; then
  check "versionCode set in build.gradle" "pass" ""
else
  check "versionCode set in build.gradle" "fail" "Add versionCode to android/app/build.gradle"
fi
if grep -q "versionName" android/app/build.gradle 2>/dev/null; then
  check "versionName set in build.gradle" "pass" ""
else
  check "versionName set in build.gradle" "fail" "Add versionName to android/app/build.gradle"
fi

# ── 8. minSdkVersion ─────────────────────────────────────────────
echo "[ 8 ] Checking minSdkVersion..."
if grep -q "minSdkVersion = 24" android/variables.gradle 2>/dev/null; then
  check "minSdkVersion = 24" "pass" ""
else
  check "minSdkVersion = 24" "fail" "Must be 24+ for Capacitor + PixiJS 8"
fi

# ── 9. Bundle size (dist/) ────────────────────────────────────────
echo "[ 9 ] Checking bundle size..."
if [ -d "dist" ]; then
  SIZE_KB=$(du -sk dist/ 2>/dev/null | awk '{print $1}')
  SIZE_MB=$((SIZE_KB / 1024))
  if [ "$SIZE_MB" -lt 150 ]; then
    check "dist/ under 150 MB" "pass" "(${SIZE_MB} MB)"
  else
    check "dist/ under 150 MB" "fail" "${SIZE_MB} MB — optimize assets"
  fi
else
  echo "  ⚠️  SKIP  dist/ not built — run 'npm run build' first"
fi

# ── 10. No stray .env files ────────────────────────────────────────
echo "[ 10 ] Checking for committed secrets..."
if find . -name ".env" -not -path "*/node_modules/*" 2>/dev/null | grep -q .; then
  check "No .env files in repo" "fail" ".env file found — ensure it is in .gitignore"
else
  check "No .env files in repo" "pass" ""
fi

# ── Summary ───────────────────────────────────────────────────────
echo ""
echo "═══════════════════════════════════════════"
echo "  Results: $PASS passed, $FAIL failed"
echo "═══════════════════════════════════════════"
echo ""
if [ "$FAIL" -eq 0 ]; then
  echo "  🎉 All checks passed — safe to build release APK/AAB"
else
  echo "  ⚠️  Fix the $FAIL failing check(s) before submitting to Play Store"
fi
echo ""
