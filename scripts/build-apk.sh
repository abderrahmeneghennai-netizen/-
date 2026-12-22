#!/usr/bin/env bash
# Compile l'APK sans Gradle : aapt + javac + dx + apksigner.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_KEYSTORE_PATH:?Clé de signature privée absente : configurez le secret GitHub ANDROID_SIGNING_CONFIG}"
: "${ANDROID_STORE_PASSWORD:?Mot de passe du keystore absent}"
: "${ANDROID_KEY_ALIAS:?Alias de signature absent}"
: "${ANDROID_KEY_PASSWORD:?Mot de passe de la clé absent}"
[ -f "$ANDROID_KEYSTORE_PATH" ] || { echo "Keystore introuvable."; exit 1; }
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
B=build; rm -rf "$B"; mkdir -p "$B/gen" "$B/classes" "$B/assets"
cp -r web "$B/assets/web"
# Keep the complete approved artwork inside a safe area so Android launchers do not crop it.
for spec in "mipmap-mdpi 48" "mipmap-hdpi 72" "mipmap-xhdpi 96" "mipmap-xxhdpi 144" "mipmap-xxxhdpi 192"; do
  set -- $spec
  mkdir -p "android/res/$1"
  inner=$(( $2 * 82 / 100 ))
  convert web/icon.jpg -resize "${inner}x${inner}" -gravity center \
    -background "#064b50" -extent "${2}x${2}" \
    "android/res/$1/ic_launcher.png"
done
aapt package -f -m -J "$B/gen" -M android/AndroidManifest.xml -S android/res -A "$B/assets" -I "$JAR" -F "$B/unsigned.apk"
javac -source 8 -target 8 -Xlint:-options -bootclasspath "$JAR" -d "$B/classes" $(find android/src "$B/gen" -name '*.java')
dalvik-exchange --dex --output="$B/classes.dex" "$B/classes"
(cd "$B" && aapt add unsigned.apk classes.dex >/dev/null)
zipalign -f 4 "$B/unsigned.apk" "$B/aligned.apk"
# Passwords are supplied through temporary files, never committed to the repository.
umask 077
printf '%s' "$ANDROID_STORE_PASSWORD" > "$B/store-password.txt"
printf '%s' "$ANDROID_KEY_PASSWORD" > "$B/key-password.txt"
apksigner sign --ks "$ANDROID_KEYSTORE_PATH" --ks-key-alias "$ANDROID_KEY_ALIAS" \
  --ks-pass "file:$B/store-password.txt" --key-pass "file:$B/key-password.txt" \
  --out "$B/rafiq-al-haramain-test.apk" "$B/aligned.apk"
rm -f "$B/store-password.txt" "$B/key-password.txt"
apksigner verify --verbose "$B/rafiq-al-haramain-test.apk" | head -3
ls -la "$B/rafiq-al-haramain-test.apk"
