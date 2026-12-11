// Several computers on one panel: the editor's "computer" option and the panel's note when that computer is away.
// Loads after locale-zz-night.js and uses its deep merge (check-release.py parses the literal below).
window.PhoneBoxLocaleData = Object.assign(pbNightMerge(window.PhoneBoxLocaleData || {}, {
  "en": {
    "catalog": {
      "Computer": "Computer",
      "Computer name": "Computer name",
      "The computer the phone is connected to": "The computer the phone is connected to",
      "{name} (this computer)": "{name} (this computer)",
      "Other name…": "Other name…",
      "Pick a computer by name to keep the widget on it when the phone moves to another computer. Another computer must be paired with the phone over Wi-Fi.": "Pick a computer by name to keep the widget on it when the phone moves to another computer. Another computer must be paired with the phone over Wi-Fi."
    }
  },
  "de": {
    "catalog": {
      "Computer": "Rechner",
      "Computer name": "Name des Rechners",
      "The computer the phone is connected to": "Der Rechner, mit dem das Gerät verbunden ist",
      "{name} (this computer)": "{name} (dieser Rechner)",
      "Other name…": "Anderer Name…",
      "Pick a computer by name to keep the widget on it when the phone moves to another computer. Another computer must be paired with the phone over Wi-Fi.": "Wähle einen Rechner mit Namen, dann bleibt das Widget bei ihm, auch wenn das Gerät später an einem anderen Rechner hängt. Ein anderer Rechner muss mit dem Gerät über WLAN gekoppelt sein."
    },
    "panel": {
      "{name} not reachable": "{name} nicht erreichbar"
    }
  },
  "tr": {
    "panel": {
      "{name} not reachable": "{name} erişilemiyor"
    }
  },
  "fr": {
    "panel": {
      "{name} not reachable": "{name} injoignable"
    }
  },
  "es": {
    "panel": {
      "{name} not reachable": "{name} no está disponible"
    }
  },
  "it": {
    "panel": {
      "{name} not reachable": "{name} non raggiungibile"
    }
  },
  "pt": {
    "panel": {
      "{name} not reachable": "{name} inacessível"
    }
  },
  "pt-BR": {
    "panel": {
      "{name} not reachable": "{name} inacessível"
    }
  },
  "ro": {
    "panel": {
      "{name} not reachable": "{name} nu poate fi accesat"
    }
  },
  "nl": {
    "panel": {
      "{name} not reachable": "{name} niet bereikbaar"
    }
  },
  "pl": {
    "panel": {
      "{name} not reachable": "{name} jest nieosiągalny"
    }
  },
  "ru": {
    "panel": {
      "{name} not reachable": "{name} недоступен"
    }
  },
  "el": {
    "panel": {
      "{name} not reachable": "{name} μη προσβάσιμος"
    }
  },
  "vi": {
    "panel": {
      "{name} not reachable": "Không kết nối được {name}"
    }
  },
  "zh": {
    "panel": {
      "{name} not reachable": "无法连接 {name}"
    }
  },
  "ja": {
    "panel": {
      "{name} not reachable": "{name} に接続できません"
    }
  },
  "ko": {
    "panel": {
      "{name} not reachable": "{name}에 연결할 수 없음"
    }
  },
  "id": {
    "panel": {
      "{name} not reachable": "{name} tidak dapat dijangkau"
    }
  },
  "th": {
    "panel": {
      "{name} not reachable": "เชื่อมต่อ {name} ไม่ได้"
    }
  },
  "uk": {
    "panel": {
      "{name} not reachable": "{name} недоступний"
    }
  },
  "hi": {
    "panel": {
      "{name} not reachable": "{name} उपलब्ध नहीं है"
    }
  },
  "cs": {
    "panel": {
      "{name} not reachable": "{name} je nedostupný"
    }
  },
  "ar": {
    "panel": {
      "{name} not reachable": "{name} غير متاح"
    }
  },
  "zh-Hant": {
    "panel": {
      "{name} not reachable": "無法連線至 {name}"
    }
  }
}));
