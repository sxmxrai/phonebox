// PhoneBox interface translations for the Moonlight widget. Merged deeply into the other packs.
function pbMoonlightMerge(prev, extra) {
  const next = { ...prev };
  for (const [lang, pack] of Object.entries(extra)) {
    const old = next[lang] || {};
    next[lang] = {
      ...old,
      ...(pack.strings && { strings: { ...old.strings, ...pack.strings } }),
      ...(pack.catalog && { catalog: { ...old.catalog, ...pack.catalog } }),
      ...(pack.panel && { panel: { ...old.panel, ...pack.panel } }),
    };
  }
  return next;
}
window.PhoneBoxLocaleData = Object.assign(pbMoonlightMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "strings": {
      "moonlight.needsApp": "Open this page in the PhoneBox app to start a stream",
      "moonlight.install": "Moonlight is not installed: get it from the Play Store",
      "moonlight.failed": "Could not open Moonlight"
    }
  },
  "de": {
    "strings": {
      "moonlight.needsApp": "Öffne diese Seite in der PhoneBox-App, um zu streamen",
      "moonlight.install": "Moonlight ist nicht installiert: hol es dir im Play Store",
      "moonlight.failed": "Moonlight konnte nicht geöffnet werden"
    },
    "panel": {
      "Tap again to stream": "Nochmal tippen zum Streamen",
      "Choose a computer": "Rechner wählen",
      "App list": "App-Liste"
    },
    "catalog": {
      "Moonlight (stream a computer)": "Moonlight (Rechner streamen)",
      "One button that opens Moonlight on this device and streams a computer running Sunshine. Empty computer name = the computer this panel is connected to.": "Ein Knopf, der Moonlight auf diesem Gerät öffnet und einen Rechner mit Sunshine streamt. Leerer Rechnername = der Rechner, mit dem das Panel gerade verbunden ist.",
      "Computer name in Moonlight (empty = the computer this panel is connected to)": "Rechnername in Moonlight (leer = der Rechner, mit dem das Panel verbunden ist)",
      "App to start (Desktop = the whole screen; empty = show the app list)": "Zu startende App (Desktop = ganzer Bildschirm; leer = App-Liste zeigen)",
      "Ask before streaming (tap twice)": "Vor dem Streamen fragen (zweimal tippen)"
    }
  }
}));
