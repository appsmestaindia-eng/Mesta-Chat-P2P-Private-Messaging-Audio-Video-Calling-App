plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    // Reads app/google-services.json. Without this the SDK has no project.
    id("com.google.gms.google-services")
}

android {
    namespace = "com.mesta.chat"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.mesta.chat"
        minSdk = 23
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }
}

dependencies {
    implementation(platform("com.google.firebase:firebase-bom:33.5.1"))
    implementation("com.google.firebase:firebase-messaging")
    implementation("androidx.webkit:webkit:1.11.0")
}
