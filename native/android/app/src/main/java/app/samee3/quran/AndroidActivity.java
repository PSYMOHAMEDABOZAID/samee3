package app.samee3.quran;

import android.content.Intent;
import android.os.Bundle;

/**
 * Launcher for the original SAMEE3 website design; the native reader remains available offline.
 * On a low-memory TV or an old WebView the launcher goes straight to the bundled reader,
 * because the website cannot be drawn there.
 */
public final class AndroidActivity extends WebActivity {
    @Override protected boolean originalDesign() { return true; }

    @Override public void onCreate(Bundle saved) {
        if (LiteMode.lite(this)) {
            startActivity(new Intent(this, MainActivity.class));
            finish();
            return;
        }
        super.onCreate(saved);
    }
}
