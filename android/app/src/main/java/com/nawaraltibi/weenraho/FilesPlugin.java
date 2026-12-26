package com.nawaraltibi.weenraho;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/** Downloads do nothing inside an app, so src/native.ts hands its files over here. */
@CapacitorPlugin(name = "Files")
public class FilesPlugin extends Plugin {

    /** Android's own «save as». */
    @PluginMethod
    public void save(PluginCall call) {
        Intent as = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(call.getString("type")).putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        startActivityForResult(call, as, "saveTo");
    }

    @ActivityCallback
    private void saveTo(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri to = result.getResultCode() == Activity.RESULT_OK && result.getData() != null ? result.getData().getData() : null;
        if (to == null) {
            call.resolve(new JSObject().put("done", false));
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(to, "wt")) {
            out.write(bytes(call));
            call.resolve(new JSObject().put("done", true));
        } catch (Exception e) {
            call.reject("could not write the file", e);
        }
    }

    /** Opens the file in the app that reads its kind. */
    @PluginMethod
    public void open(PluginCall call) {
        File file = new File(getContext().getCacheDir(), new File(call.getString("name")).getName());
        try (OutputStream out = new FileOutputStream(file)) {
            out.write(bytes(call));
        } catch (Exception e) {
            call.reject("could not write the file", e);
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri, call.getString("type")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            call.resolve(new JSObject().put("done", true));
        } catch (ActivityNotFoundException e) {
            call.reject("no app opens this file", e);
        }
    }

    private static byte[] bytes(PluginCall call) {
        return Base64.decode(call.getString("data"), Base64.DEFAULT);
    }
}
