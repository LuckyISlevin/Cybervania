# Cybervania

2D-Metroidvania im erweiterten 16-Bit-Stil. Yoru, letzte Kunoichi ihres Clans, klettert aus dem Unterwerk des Turms Hagane nach oben zum Oni-Kernel. Eigene Welt, Figuren, Gegner, Grafik und Musik.

Stand: Abschnitt 1, von Anfang bis Ende spielbar (18 Räume, 3 Fähigkeiten, 7 versteckte Upgrades, 2 Bosse).

## Windows-Version ohne Installation

`Cybervania.exe` doppelklicken, fertig. Die Datei liegt nicht im Repo, sondern entsteht im Workflow [Windows-Version](https://github.com/LuckyISlevin/Cybervania/actions/workflows/windows.yml) (Artefakt `Cybervania-Windows`). Die Datei ist nicht signiert, deshalb kann beim ersten Start „Der Computer wurde durch Windows geschützt“ erscheinen: „Weitere Informationen“, dann „Trotzdem ausführen“. Spielstände liegen unter `%APPDATA%\Cybervania` und bleiben beim Austausch der Datei erhalten.

Selbst bauen: `cd desktop && npm ci && npm run build`, Ergebnis in `desktop/dist/`. Ein Tag `v*` baut und testet die Datei auf Windows und legt ein Release an.

## Aus dem Quellcode starten

Voraussetzung: [Node.js](https://nodejs.org) ab Version 20. Keine Abhängigkeiten, kein Build.

```bash
git clone https://github.com/LuckyISlevin/Cybervania.git
cd Cybervania
npm start
```

Dann <http://localhost:8080> öffnen. Direkt per Doppelklick auf `index.html` geht es nicht, weil Browser ES-Module nicht über `file://` laden. Anderer Port: Umgebungsvariable `PORT`.

## Steuerung

| Aktion | Tastatur | Gamepad (Xbox-Belegung) |
| --- | --- | --- |
| Laufen, zielen | WASD oder Pfeile | Stick oder Steuerkreuz |
| Springen | Leertaste | A |
| Wurfstern | J oder X | X oder Y |
| Impulsstern (später) | Stern-Taste halten, loslassen | ebenso |
| Schattenschritt (später) | K, C oder Shift | B, RB oder RT |
| Durch Plattform fallen | Runter + Springen | ebenso |
| Menü zurück | Esc | B |
| Karte / Pause / Vollbild | M / Esc / F | Ansicht / Menü / – |

Touch-Tasten erscheinen auf Geräten ohne Maus automatisch. Im Pausenmenü gibt es Lautstärke, Bildwackeln und einen Schonmodus (halber Schaden).

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `src/rooms.js` | Welt: Räume, Durchgänge, Gegner, Items |
| `src/level.js`, `src/player.js` | Kollision und Bewegung, ohne DOM |
| `src/enemies.js`, `src/game.js` | Gegner, Bosse, Regeln, ohne DOM |
| `src/sprites.js`, `src/scenery.js`, `src/pix.js`, `src/font.js` | Pixelgrafik, im Code gezeichnet |
| `src/render.js` | Bildausgabe, HUD, Karte, Menüs |
| `src/audio.js` | Musik und Effekte per WebAudio |
| `src/input.js`, `src/main.js` | Eingabe, Spielschleife, Speichern (localStorage) |
| `docs/DESIGN.md` | Spieldesign und nächste Abschnitte |

## Tests

`npm test` prüft Weltstruktur, Spielregeln samt Bosskämpfen und die Durchspielbarkeit: Der letzte Test sucht mit der echten Spielphysik Wege durch jeden Raum und stellt sicher, dass Fähigkeitssperren halten und keine Sackgassen entstehen (etwa 1,5 Minuten auf 4 Kernen).
