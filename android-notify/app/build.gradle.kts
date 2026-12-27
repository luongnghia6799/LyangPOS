plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.lyangpos.notify"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.lyangpos.notify"
        minSdk = 24
        targetSdk = 34
        val runNumber = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1
        versionCode = 10 + runNumber
        versionName = "1.0.${runNumber + 1}"
    }

    signingConfigs {
        create("fixed") {
            storeFile = file("lyangnotify-signing.p12")
            storePassword = System.getenv("KEYSTORE_PASSWORD") ?: "lyangnotify2026"
            keyAlias = System.getenv("KEY_ALIAS") ?: "lyangnotify"
            keyPassword = System.getenv("KEY_PASSWORD") ?: "lyangnotify2026"
            storeType = "PKCS12"
        }
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("fixed")
        }
        release {
            signingConfig = signingConfigs.getByName("fixed")
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    implementation("com.journeyapps:zxing-android-embedded:4.3.0")
}
