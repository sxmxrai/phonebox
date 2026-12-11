// PhoneBox interface translations for the Govee widget. Merged deeply into the other packs.
function pbGoveeMerge(prev, extra) {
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
window.PhoneBoxLocaleData = Object.assign(pbGoveeMerge(window.PhoneBoxLocaleData || {}, {
  "de": {
    "panel": {
      "Govee lights": "Govee-Lichter",
      "No Govee light found": "Kein Govee-Licht gefunden",
      "No Govee light found: switch on LAN Control in the Govee app": "Kein Govee-Licht gefunden: In der Govee-App „LAN Control“ einschalten",
      "This light does not answer: is LAN Control on in the Govee app?": "Dieses Licht antwortet nicht: Ist „LAN Control“ in der Govee-App an?",
      "Warm white": "Warmweiß",
      "Cold white": "Kaltweiß"
    },
    "catalog": {
      "Govee lights": "Govee-Lichter",
      "Switch Govee lights on the local network: on / off, brightness, colours and white, or just an on / off button (fits 1x1). Needs \"LAN Control\" switched on for the light in the Govee app; no account or cloud.": "Govee-Lichter im Heimnetz schalten: an/aus, Helligkeit, Farben und Weiß, oder nur ein An/Aus-Knopf (passt in 1x1). In der Govee-App muss beim Licht „LAN Control“ an sein; kein Konto, keine Cloud.",
      "Look": "Aussehen",
      "Brightness and colours": "Helligkeit und Farben",
      "On / off button only": "Nur An/Aus-Knopf",
      "All lights": "Alle Lichter",
      "Light's IP address (empty = every Govee light found)": "IP-Adresse des Lichts (leer = alle gefundenen Govee-Lichter)",
      "Colour buttons (hex colours, separated by spaces)": "Farbknöpfe (Hex-Farben, mit Leerzeichen getrennt)",
      "White buttons (warm and cold)": "Weiß-Knöpfe (warm und kalt)"
    }
  }
}));
