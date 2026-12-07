#!/usr/bin/env python3
"""
Genera le risorse Android delle icone alternative (disegno × colore), le scorciatoie
dell'icona e i relativi <activity-alias> nel manifest. Tracciati: Lucide (licenza ISC).

Uso: python scripts/build-android-icons.py
Le liste GLYPHS e COLORS devono restare uguali a quelle di src/lib/appIcon.ts.
"""
import os
import re

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'android', 'app', 'src', 'main')
RES = os.path.join(ROOT, 'res')

PATHS = {
    'braccio': [
        'M12.409 13.017A5 5 0 0 1 22 15c0 3.866-4 7-9 7-4.077 0-8.153-.82-10.371-2.462-.426-.316-.631-.832-.62-1.362C2.118 12.723 2.627 2 10 2a3 3 0 0 1 3 3 2 2 0 0 1-2 2c-1.105 0-1.64-.444-2-1',
        'M15 14a5 5 0 0 0-7.584 2',
        'M9.964 6.825C8.019 7.977 9.5 13 8 15',
    ],
    'manubrio': [
        'M17.596 12.768a2 2 0 1 0 2.829-2.829l-1.768-1.767a2 2 0 0 0 2.828-2.829l-2.828-2.828a2 2 0 0 0-2.829 2.828l-1.767-1.768a2 2 0 1 0-2.829 2.829z',
        'M2.5 21.5l1.4-1.4',
        'M20.1 3.9l1.4-1.4',
        'M5.343 21.485a2 2 0 1 0 2.829-2.828l1.767 1.768a2 2 0 1 0 2.829-2.829l-6.364-6.364a2 2 0 1 0-2.829 2.829l1.768 1.767a2 2 0 0 0-2.828 2.829z',
        'M9.6 14.4l4.8-4.8',
    ],
    'fiamma': ['M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4'],
    'fulmine': ['M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z'],
    'cuore': ['M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5'],
}
GLYPHS = list(PATHS)
# colore di sfondo e colore del disegno
COLORS = {
    'nero': ('#000000', '#FFFFFF'),
    'bianco': ('#FFFFFF', '#000000'),
    'viola': ('#6D4AFF', '#FFFFFF'),
    'blu': ('#1F6FEB', '#FFFFFF'),
    'verde': ('#12A150', '#FFFFFF'),
    'rosso': ('#E5484D', '#FFFFFF'),
    'arancio': ('#F08C00', '#FFFFFF'),
}
DEFAULT = ('braccio', 'nero')

UTENSILS = ['M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2', 'M7 2v20', 'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7']
SCALE = ['M12 3v18', 'M19 8l3 8a5 5 0 0 1-6 0zV7', 'M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1', 'M5 8l3 8a5 5 0 0 1-6 0zV7', 'M7 21h10']
SHORTCUTS = [
    # id, etichetta breve, etichetta lunga, tracciati
    ('meal', 'Registra pasto', 'Registra un pasto', UTENSILS),
    ('workout', 'Avvia allenamento', 'Avvia un allenamento', PATHS['manubrio']),
    ('weight', 'Peso', 'Registra il peso', SCALE),
]


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)


def path_xml(d, color, width='2'):
    return (
        f'        <path android:pathData="{d}" android:strokeWidth="{width}" android:strokeColor="{color}"\n'
        '            android:strokeLineCap="round" android:strokeLineJoin="round" android:fillColor="#00000000" />\n'
    )


def foreground(paths, color):
    return (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
        '    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n'
        '    <group android:scaleX="2.2" android:scaleY="2.2" android:translateX="27.6" android:translateY="27.6">\n'
        + ''.join(path_xml(d, color) for d in paths)
        + '    </group>\n</vector>\n'
    )


def shortcut_icon(paths):
    # cerchio scuro con il disegno bianco, come i pulsanti dell'app
    return (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
        '    android:width="48dp" android:height="48dp" android:viewportWidth="48" android:viewportHeight="48">\n'
        '    <path android:fillColor="#151515" android:pathData="M24 0a24 24 0 1 1 0 48a24 24 0 1 1 0-48z" />\n'
        '    <group android:translateX="12" android:translateY="12">\n'
        + ''.join(path_xml(d, '#FFFFFF') for d in paths)
        + '    </group>\n</vector>\n'
    )


def widget_icon(paths):
    return (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
        '    android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">\n'
        '    <group>\n'
        + ''.join(path_xml(d, '#FFFFFF') for d in paths)
        + '    </group>\n</vector>\n'
    )


def main():
    write(
        os.path.join(RES, 'values', 'icon_colors.xml'),
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
        + ''.join(f'    <color name="icon_{name}">{bg}</color>\n' for name, (bg, _) in COLORS.items())
        + '</resources>\n',
    )
    inks = {'#FFFFFF': '', '#000000': '_b'}
    for glyph, paths in PATHS.items():
        for ink, suffix in inks.items():
            write(os.path.join(RES, 'drawable', f'ic_fg_{glyph}{suffix}.xml'), foreground(paths, ink))
        for color, (_, ink) in COLORS.items():
            fg = f'@drawable/ic_fg_{glyph}{inks[ink]}'
            write(
                os.path.join(RES, 'mipmap-anydpi-v26', f'ic_{glyph}_{color}.xml'),
                '<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                f'    <background android:drawable="@color/icon_{color}"/>\n'
                f'    <foreground android:drawable="{fg}"/>\n'
                f'    <monochrome android:drawable="@drawable/ic_fg_{glyph}"/>\n'
                '</adaptive-icon>\n',
            )

    for sid, _, _, paths in SHORTCUTS:
        write(os.path.join(RES, 'drawable', f'ic_sc_{sid}.xml'), shortcut_icon(paths))
        # stessa figura senza cerchio, per il widget "Azioni rapide"
        write(os.path.join(RES, 'drawable', f'ic_w_{sid}.xml'), widget_icon(paths))
    write(
        os.path.join(RES, 'values', 'shortcut_strings.xml'),
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
        + ''.join(f'    <string name="sc_{sid}">{short}</string>\n    <string name="sc_{sid}_long">{long}</string>\n' for sid, short, long, _ in SHORTCUTS)
        + '</resources>\n',
    )
    write(
        os.path.join(RES, 'xml', 'shortcuts.xml'),
        '<?xml version="1.0" encoding="utf-8"?>\n<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">\n'
        + ''.join(
            f'    <shortcut android:shortcutId="{sid}" android:enabled="true" android:icon="@drawable/ic_sc_{sid}"\n'
            f'        android:shortcutShortLabel="@string/sc_{sid}" android:shortcutLongLabel="@string/sc_{sid}_long">\n'
            '        <intent android:action="android.intent.action.VIEW" android:targetPackage="app.forma.fitness"\n'
            f'            android:targetClass="app.forma.fitness.MainActivity" android:data="app.forma.fitness://open/{sid}" />\n'
            '    </shortcut>\n'
            for sid, _, _, _ in SHORTCUTS
        )
        + '</shortcuts>\n',
    )

    # alias nel manifest: uno per icona, attivo solo quello predefinito
    manifest = os.path.join(ROOT, 'AndroidManifest.xml')
    with open(manifest, encoding='utf-8', newline='') as f:
        raw = f.read()
    crlf = '\r\n' in raw
    text = raw.replace('\r\n', '\n')
    aliases = ''.join(
        f'        <activity-alias android:name=".Icon_{g}_{c}" android:targetActivity=".MainActivity" android:exported="true"\n'
        f'            android:enabled="{"true" if (g, c) == DEFAULT else "false"}" android:icon="@mipmap/ic_{g}_{c}" android:roundIcon="@mipmap/ic_{g}_{c}" android:label="@string/title_activity_main">\n'
        '            <intent-filter>\n'
        '                <action android:name="android.intent.action.MAIN" />\n'
        '                <category android:name="android.intent.category.LAUNCHER" />\n'
        '            </intent-filter>\n'
        '            <meta-data android:name="android.app.shortcuts" android:resource="@xml/shortcuts" />\n'
        '        </activity-alias>\n'
        for g in GLYPHS
        for c in COLORS
    )
    block = f'        <!-- icone: inizio (scripts/build-android-icons.py) -->\n{aliases}        <!-- icone: fine -->\n'
    if '<!-- icone: inizio' in text:
        text = re.sub(r' *<!-- icone: inizio.*?<!-- icone: fine -->\n', lambda _: block, text, flags=re.S)
    else:
        assert '        <receiver' in text
        text = text.replace('        <receiver', block + '\n        <receiver', 1)
    with open(manifest, 'w', encoding='utf-8', newline='') as f:
        f.write(text.replace('\n', '\r\n') if crlf else text)
    print(f'{len(GLYPHS) * len(COLORS)} icone, {len(SHORTCUTS)} scorciatoie')


if __name__ == '__main__':
    main()
