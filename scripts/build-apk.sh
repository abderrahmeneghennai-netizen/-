#!/usr/bin/env bash
# Compile l'APK sans Gradle : aapt + javac + dx + apksigner (paquets Ubuntu android-sdk-*).
set -euo pipefail
cd "$(dirname "$0")/.."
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
[ -f android/debug.keystore ] || keytool -genkeypair -keystore android/debug.keystore -storepass android -keypass android -alias rafiq -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Rafiq test build" >/dev/null 2>&1
apksigner sign --ks android/debug.keystore --ks-pass pass:android --key-pass pass:android --out "$B/rafiq-al-haramain-test.apk" "$B/aligned.apk"
apksigner verify --verbose "$B/rafiq-al-haramain-test.apk" | head -3
ls -la "$B/rafiq-al-haramain-test.apk"
