# Shadow Ronin ProGuard Rules

# Keep Gson serialization for SaveData
-keepattributes Signature
-keepattributes *Annotation*
-dontwarn sun.misc.**
-keep class com.google.gson.** { *; }
-keep class * implements com.google.gson.TypeAdapterFactory
-keep class * implements com.google.gson.JsonSerializer
-keep class * implements com.google.gson.JsonDeserializer
-keepclassmembers,allowobfuscation class * {
  @com.google.gson.annotations.SerializedName <fields>;
}

# Keep all game classes
-keep class com.shadowronin.game.** { *; }
-keep class com.shadowronin.game.core.** { *; }
-keep class com.shadowronin.game.data.** { *; }
-keep class com.shadowronin.game.fighter.** { *; }
-keep class com.shadowronin.game.scenes.** { *; }

# Google Play Games
-keep class com.google.android.gms.games.** { *; }

# Google Play Billing
-keep class com.android.billingclient.** { *; }

# AdMob
-keep public class com.google.android.gms.ads.** { public *; }

# Keep line numbers for crash reporting
-keepattributes SourceFile,LineNumberTable

# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile
