#!/usr/bin/env bash
# builds an unsigned OllieOS ipa (for Sideloadly / AltStore / SideStore / LiveContainer to sign)
#
# works on macOS (uses Xcode's toolchain and SDK) and Linux (clang + ld64.lld + an iPhoneOS SDK, see SDK_PATH)
#
# environment:
#   BUNDLE_ID     app bundle identifier (default: codes.ollieg.ollieos)
#   SITE_DIR      use a site that is already built, instead of building it (e.g. the dist folder)
#   SDK_PATH      linux only, path to iPhoneOS.sdk (default: ~/sdk/sdks/iPhoneOS16.5.sdk)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
BUILD_DIR="$SCRIPT_DIR/build"
WWW_STAGING_DIR="$BUILD_DIR/www"

BUNDLE_ID="${BUNDLE_ID:-codes.ollieg.ollieos}"
APP_NAME="OllieOS"
MIN_IOS="15.0"

FRAMEWORKS=(
    Foundation UIKit WebKit SafariServices CoreGraphics
    AVFoundation Contacts CoreLocation CoreMotion EventKit GameController LocalAuthentication
    Network PhotosUI Security UniformTypeIdentifiers UserNotifications
)

mkdir -p "$BUILD_DIR"

VERSION="$(node -p "require('$ROOT_DIR/package.json').version")"

if [ -n "${SITE_DIR:-}" ]; then
    SITE_DIR="$(cd "$SITE_DIR" && pwd)"
    echo "==> using the site in $SITE_DIR (v$VERSION)"
else
    SITE_DIR="$ROOT_DIR/dist"
    echo "==> building the site (v$VERSION)"
    (cd "$ROOT_DIR" && pnpm run build)
fi

echo "==> type checking app code"
(cd "$SCRIPT_DIR" && pnpm run typecheck)

echo "==> bundling app boot entry"
rm -rf "$WWW_STAGING_DIR"
mkdir -p "$WWW_STAGING_DIR"
for path in index.html 404.html privacy.html LICENSE public recover_fs; do
    cp -r "$SITE_DIR/$path" "$WWW_STAGING_DIR/"
done

# replace the site's scripts with the app's own build
rm -rf "$WWW_STAGING_DIR/public/script"
node "$SCRIPT_DIR/web/build.mjs" "$WWW_STAGING_DIR"
cp "$SITE_DIR/public/script/3rdpartylicenses.txt" "$WWW_STAGING_DIR/public/script/"
find "$WWW_STAGING_DIR" -name '*.map' -delete

echo "==> compiling native code"
APP_DIR="$BUILD_DIR/Payload/$APP_NAME.app"
rm -rf "$BUILD_DIR/Payload" "$BUILD_DIR/obj"
mkdir -p "$APP_DIR" "$BUILD_DIR/obj"

if [ "$(uname)" = "Darwin" ]; then
    SDK_PATH="$(xcrun --sdk iphoneos --show-sdk-path)"
    CLANG=(xcrun --sdk iphoneos clang)
else
    SDK_PATH="${SDK_PATH:-$HOME/sdk/sdks/iPhoneOS16.5.sdk}"
    CLANG=(clang)
fi

OBJECT_FILES=()
for SOURCE_FILE in "$SCRIPT_DIR"/native/*.m; do
    OBJECT_FILE="$BUILD_DIR/obj/$(basename "${SOURCE_FILE%.m}").o"
    "${CLANG[@]}" -target "arm64-apple-ios$MIN_IOS" -isysroot "$SDK_PATH" \
        -fobjc-arc -fmodules -O2 -Wall -Wno-deprecated-declarations \
        -c "$SOURCE_FILE" -o "$OBJECT_FILE"
    OBJECT_FILES+=("$OBJECT_FILE")
done

FRAMEWORK_FLAGS=()
for FRAMEWORK in "${FRAMEWORKS[@]}"; do
    FRAMEWORK_FLAGS+=(-framework "$FRAMEWORK")
done

if [ "$(uname)" = "Darwin" ]; then
    "${CLANG[@]}" -target "arm64-apple-ios$MIN_IOS" -isysroot "$SDK_PATH" -dead_strip \
        "${OBJECT_FILES[@]}" "${FRAMEWORK_FLAGS[@]}" -o "$APP_DIR/$APP_NAME"
else
    LINKER="$(command -v ld64.lld-18 || command -v ld64.lld)"
    SDK_VERSION="$(basename "$SDK_PATH" | sed -E 's/[^0-9.]//g; s/\.$//')"
    "$LINKER" -arch arm64 -platform_version ios "$MIN_IOS" "${SDK_VERSION:-16.5}" \
        -syslibroot "$SDK_PATH" -dead_strip -lSystem -lobjc \
        "${OBJECT_FILES[@]}" "${FRAMEWORK_FLAGS[@]}" -o "$APP_DIR/$APP_NAME"
fi

echo "==> assembling app"
cp -r "$WWW_STAGING_DIR" "$APP_DIR/www"
cp "$SCRIPT_DIR/native/keyboard_accessory.js" "$APP_DIR/"
python3 "$SCRIPT_DIR/scripts/make_icons.py" "$ROOT_DIR/apps/web/public/logo.png" "$APP_DIR"
sed -e "s/__BUNDLE_ID__/$BUNDLE_ID/" -e "s/__VERSION__/$VERSION/g" -e "s/__MIN_IOS__/$MIN_IOS/" \
    "$SCRIPT_DIR/Info.plist" > "$APP_DIR/Info.plist"
printf 'APPL????' > "$APP_DIR/PkgInfo"

echo "==> packaging"
IPA_PATH="$BUILD_DIR/$APP_NAME-ios-$VERSION.ipa"
rm -f "$IPA_PATH"
(cd "$BUILD_DIR" && zip -qr "$IPA_PATH" Payload)
echo "built $IPA_PATH"
