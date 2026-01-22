(() => {
  console.log("🛡️ Guardian V7.3 Active | Warn-only | UX Safe");

  /* ================================
     1. VERHOEFF (AADHAAR)
  ================================= */
  const d = [
    [0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],
    [2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],
    [4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],
    [6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],
    [8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]
  ];
  const p = [
    [0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],
    [5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],
    [9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],
    [2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]
  ];
  function isVerhoeff(num) {
    let c = 0;
    num.split("").map(Number).reverse()
      .forEach((n, i) => c = d[c][p[i % 8][n]]);
    return c === 0;
  }

  /* ================================
     2. LUHN (CARD)
  ================================= */
  function isLuhn(num) {
    let sum = 0, dbl = false;
    for (let i = num.length - 1; i >= 0; i--) {
      let d = parseInt(num[i], 10);
      if (dbl && (d *= 2) > 9) d -= 9;
      sum += d;
      dbl = !dbl;
    }
    return sum % 10 === 0;
  }

  /* ================================
     3. ENTROPY (SECRET)
  ================================= */
  function entropy(str) {
    const f = {};
    for (const c of str) f[c] = (f[c] || 0) + 1;
    return Object.values(f).reduce(
      (e, v) => e - (v / str.length) * Math.log2(v / str.length), 0
    );
  }

  /* ================================
     4. RULE ENGINE
  ================================= */
  function ruleEngine(text) {
    const reasons = [];
    let risk = "low";

    const digitsOnly = text.replace(/\D/g, "");

    // Aadhaar
    if (digitsOnly.length >= 12) {
      const m = digitsOnly.match(/\d{12}/g);
      if (m) {
        for (const n of m) {
          if (isVerhoeff(n)) {
            reasons.push("Valid Aadhaar detected");
            risk = "high";
            break;
          }
        }
      }
    }

    // Card
    const cards = text.replace(/\s|-/g, "").match(/\d{13,19}/g);
    if (cards && risk !== "high") {
      for (const n of cards) {
        if (isLuhn(n)) {
          reasons.push("Valid card number detected");
          risk = "medium";
          break;
        }
      }
    }

    // Password / secret
    const secret = text.match(
      /(password|passwd|pwd|token|secret|api_key|access_key)\s*[:=]\s*(\S+)/i
    );
    if (secret && risk !== "high") {
      const v = secret[2];
      if (v.length > 8 && entropy(v) > 3.5) {
        reasons.push("Hardcoded password / secret");
        risk = "medium";
      }
    }

    // Cloud keys
    if (/AKIA[0-9A-Z]{16}/.test(text) || /AIza[0-9A-Za-z\-_]{20,}/.test(text)) {
      reasons.push("Cloud API key detected");
      risk = "high";
    }

    return { risk, reasons };
  }

  /* ================================
     5. ML ENGINE (FAIL-OPEN)
  ================================= */
  async function mlEngine(text) {
    try {
      const r = await fetch("http://127.0.0.1:5000/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      const d = await r.json();

      if (d.label === "CRITICAL" && d.confidence >= 0.8) {
        return { risk: "high", confidence: d.confidence };
      }
      if (d.label !== "SAFE") {
        return { risk: "medium", confidence: d.confidence };
      }
      return { risk: "low", confidence: d.confidence };

    } catch {
      // 🔥 ML down ≠ user risky
      return { risk: "low", confidence: 0 };
    }
  }

  /* ================================
     6. FINAL DECISION (WARN-ONLY)
  ================================= */
  function decide(rule, ml) {
    if (rule.risk !== "low" || ml.risk !== "low") {
      return "warn";
    }
    return "allow";
  }

  /* ================================
     7. PASTE HANDLER
  ================================= */
  let last = 0;

  document.addEventListener("paste", async (e) => {
    const text = (e.clipboardData || window.clipboardData)
      ?.getData("text")?.trim();
    if (!text) return;

    if (text.startsWith("data:") || text.length > 10000) return;

    const now = Date.now();
    if (now - last < 2500) return;
    last = now;

    const rule = ruleEngine(text);
    const ml   = await mlEngine(text);
    const act  = decide(rule, ml);

    console.log("🛡️ Guardian:", { act, rule, ml });

    if (act === "warn") {
      const critical = rule.risk === "high" && ml.risk === "high";
      const msg = critical
        ? "🚨 HIGH-RISK DATA DETECTED\n\n• "
        : "⚠️ Sensitive data detected\n\n• ";

      const ok = confirm(
        msg + rule.reasons.join("\n• ") +
        "\n\nDo you want to continue?"
      );
      if (!ok) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
  }, true);

})();
