package net.oxog.phonebox.deskpanel

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri

/**
 * The Moonlight widget: starts a game stream from a Sunshine (or GeForce Experience) computer in the Moonlight app.
 *
 * Moonlight's own launcher shortcuts go through its exported ShortcutTrampoline activity, which takes the computer by
 * its name in Moonlight ("Name") and, optionally, the app to start by its name ("AppName", "Desktop" by default in
 * Sunshine). The page passes only those two names; the intent is built here and aimed at Moonlight alone.
 */
object Moonlight {
    /** Moonlight from the Play Store / F-Droid first, then its debug build. */
    val PACKAGES = listOf("com.limelight", "com.limelight.debug")
    private const val TRAMPOLINE = "com.limelight.ShortcutTrampoline"
    private const val MAX_NAME = 100

    /** The installed Moonlight package, or null. */
    fun installed(context: Context): String? = PACKAGES.firstOrNull {
        try { context.packageManager.getPackageInfo(it, 0); true } catch (_: PackageManager.NameNotFoundException) { false }
    }

    /** A computer or app name as Moonlight shows it: short, one line, no control characters. */
    fun validName(s: String): Boolean = s.length <= MAX_NAME && s.none { it.isISOControl() }

    /**
     * The intent for [pc] (empty: Moonlight's computer list) and [app] (empty: the computer's app list), or null when
     * a name is not valid.
     */
    fun intent(pkg: String, pc: String, app: String): Intent? {
        val name = pc.trim()
        val appName = app.trim()
        if (!validName(name) || !validName(appName)) return null
        val intent = if (name.isEmpty()) {
            Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(pkg)
        } else {
            Intent().setComponent(ComponentName(pkg, TRAMPOLINE)).putExtra("Name", name).apply {
                if (appName.isNotEmpty()) putExtra("AppName", appName)
            }
        }
        return intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    /**
     * Starts the stream: "ok", "missing" (Moonlight is not installed; its store page was opened instead) or "error".
     */
    fun open(context: Context, pc: String, app: String): String {
        val pkg = installed(context)
        if (pkg == null) {
            openStore(context)
            return "missing"
        }
        val intent = intent(pkg, pc, app) ?: return "error"
        return try {
            context.startActivity(intent)
            "ok"
        } catch (_: ActivityNotFoundException) {
            // an old Moonlight without the trampoline: at least open the app
            try { context.startActivity(intent(pkg, "", "")); "ok" } catch (_: Exception) { "error" }
        } catch (_: SecurityException) {
            "error" // screen pinning refusing to leave the panel
        }
    }

    private fun openStore(context: Context) {
        val id = PACKAGES.first()
        for (uri in listOf("market://details?id=$id", "https://play.google.com/store/apps/details?id=$id")) {
            try {
                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(uri)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return
            } catch (_: Exception) { }
        }
    }
}
