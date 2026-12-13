package app.samee3.quran;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * The adhkar of Hisn al-Muslim, bundled inside the APK so they open with no network.
 * Only plain strings are kept in memory; the parsed JSON tree is released after loading.
 */
public final class AdhkarData {
    public static final class Item {
        public final String text;
        public final int count;
        Item(String text, int count) { this.text = text; this.count = count; }
    }

    public static final class Category {
        public final int id;
        public final String title;
        public final List<Item> items = new ArrayList<>();
        Category(int id, String title) { this.id = id; this.title = title; }
    }

    private static List<Category> CACHE;

    private AdhkarData() {}

    public static synchronized List<Category> load(Context context) throws Exception {
        if (CACHE != null) return CACHE;
        JSONArray root = new JSONArray(QuranData.read(context.getAssets().open("adhkar.json")));
        List<Category> out = new ArrayList<>();
        for (int i = 0; i < root.length(); i++) {
            JSONObject row = root.optJSONObject(i);
            if (row == null) continue;
            String title = row.optString("category").trim();
            if (title.isEmpty()) continue;
            Category category = new Category(row.optInt("id"), title);
            JSONArray array = row.optJSONArray("array");
            if (array != null) {
                for (int j = 0; j < array.length(); j++) {
                    JSONObject entry = array.optJSONObject(j);
                    if (entry == null) continue;
                    String text = entry.optString("text").trim();
                    if (text.isEmpty()) continue;
                    int count = entry.optInt("count", 1);
                    if (count < 1) count = 1;
                    if (count > 1000) count = 1000;
                    category.items.add(new Item(text, count));
                }
            }
            if (!category.items.isEmpty()) out.add(category);
        }
        if (out.size() < 20) throw new Exception("Incomplete adhkar source");
        CACHE = out;
        return out;
    }
}
