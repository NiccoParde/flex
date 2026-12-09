package app.flex.fitness;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.OpenableColumns;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;

/**
 * File CSV condivisi con Flex ("Condividi" da un'altra app) o aperti con Flex dai file del telefono.
 * Si legge solo il file indicato dall'intento, senza permessi: Android ne concede la lettura a Flex.
 * Il testo passa alla parte web, che mostra l'anteprima dell'importazione.
 */
@CapacitorPlugin(name = "FlexIncoming")
public class FlexIncomingPlugin extends Plugin {

    /** oltre questa dimensione non è un diario o un allenamento */
    private static final int MAX_BYTES = 25 * 1024 * 1024;

    /** file con cui è stata avviata l'app; una volta consegnato non si ripresenta */
    @PluginMethod
    public void take(PluginCall call) {
        Activity a = getActivity();
        JSObject out = a == null ? null : read(a.getIntent());
        if (out != null) a.setIntent(new Intent());
        call.resolve(out == null ? new JSObject() : out);
    }

    /** app già aperta: arriva un nuovo file */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        JSObject out = read(intent);
        if (out != null) notifyListeners("file", out, true);
    }

    /** vero se l'intento porta un file: serve a MainActivity per non trattarlo come un normale avvio */
    static boolean isIncoming(Intent i) {
        return uriOf(i) != null || textOf(i) != null;
    }

    @SuppressWarnings("deprecation")
    private static Uri uriOf(Intent i) {
        if (i == null) return null;
        String action = i.getAction();
        if (Intent.ACTION_SEND.equals(action)) {
            return Build.VERSION.SDK_INT >= 33
                ? i.getParcelableExtra(Intent.EXTRA_STREAM, Uri.class)
                : (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        if (Intent.ACTION_VIEW.equals(action) && i.getData() != null && "content".equals(i.getData().getScheme())) return i.getData();
        return null;
    }

    /** alcune app condividono il CSV come testo, senza file */
    private static String textOf(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction()) || i.hasExtra(Intent.EXTRA_STREAM)) return null;
        CharSequence t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
        String type = i.getType();
        return t != null && type != null && type.contains("csv") ? t.toString() : null;
    }

    private JSObject read(Intent i) {
        Uri uri = uriOf(i);
        String text = textOf(i);
        if (uri == null && text == null) return null;
        JSObject out = new JSObject();
        try {
            if (uri != null) {
                Context c = getContext();
                try (InputStream in = c.getContentResolver().openInputStream(uri)) {
                    if (in == null) throw new IllegalStateException("file non leggibile");
                    ByteArrayOutputStream buf = new ByteArrayOutputStream();
                    byte[] chunk = new byte[16 * 1024];
                    int n;
                    while ((n = in.read(chunk)) > 0) {
                        if (buf.size() + n > MAX_BYTES) {
                            out.put("error", "Il file è troppo grande per essere importato.");
                            return out;
                        }
                        buf.write(chunk, 0, n);
                    }
                    text = decode(buf.toByteArray());
                }
                out.put("name", displayName(c, uri));
            } else {
                out.put("name", "testo condiviso.csv");
            }
            out.put("text", text);
        } catch (Exception e) {
            out.put("error", "Il file condiviso non si può leggere.");
        }
        return out;
    }

    /** UTF-8; se non lo è (CSV di Excel in italiano) Windows-1252 */
    private static String decode(byte[] bytes) {
        try {
            return StandardCharsets.UTF_8.newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(bytes))
                .toString();
        } catch (CharacterCodingException e) {
            return new String(bytes, Charset.forName("windows-1252"));
        }
    }

    private static String displayName(Context c, Uri uri) {
        try (Cursor q = c.getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (q != null && q.moveToFirst()) {
                String n = q.getString(0);
                if (n != null && !n.isEmpty()) return n;
            }
        } catch (Exception ignored) {
            // il nome serve solo a riconoscere l'app di origine
        }
        String last = uri.getLastPathSegment();
        return last == null ? "file.csv" : last;
    }
}
