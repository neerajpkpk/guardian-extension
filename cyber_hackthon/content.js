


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
    if (digitsOnly.length == 12) {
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
   8. FINAL RISK ENGINE
================================= */
function finalRiskEngine(signals) {
  let score = 0;
  const reasons = [];

  /* ---- STEP 5 : DATA RISK ---- */
  if (signals.data?.risk === "high") {
    score += 3;
    reasons.push("Highly sensitive data detected");
  } else if (signals.data?.risk === "medium") {
    score += 2;
    reasons.push("Sensitive data detected");
  }

  /* ---- STEP 6 : ENTROPY ---- */
  if (signals.entropy === "high") {
    score += 2;
    reasons.push("High-entropy secret detected");
  }

  /* ---- STEP 7 : ML JUDGEMENT ---- */
  if (signals.ml?.risk === "high") {
    score += 3;
    reasons.push("AI flagged high-risk intent");
  } else if (signals.ml?.risk === "medium") {
    score += 2;
    reasons.push("AI flagged suspicious intent");
  }

  /* ---- FINAL LEVEL ---- */
  let level = "low";
  if (score >= 6) level = "high";
  else if (score >= 3) level = "medium";

  return {
    score,
    level,
    reasons
  };
}




/* ================================
   6. FINAL DECISION (WARN-ONLY)
================================= */
function decide(rule, ml) {
  const final = finalRiskEngine({
    data: rule,
    entropy: rule.risk !== "low" ? "high" : "low",
    ml: ml
  });

  console.log("🧠 Final Risk Engine:", final);

  if (final.level !== "low") {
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







(() => {
  console.log("🧠 Step 2: Psychological Detector Active");

  function detectPsychologicalAttack(pageText) {
    if (!pageText || pageText.length < 50) return null;

    const text = pageText.toLowerCase();
    let score = 0;
    const reasons = [];

    const RULES = {
      fear: [
        "account suspended",
        "account blocked",
        "security alert",
        "unusual activity",
        "legal action",
        "compromised",
        "account band",
        "khata band",
        "case darj"
      ],
      urgency: [
        "act now",
        "immediately",
        "within 24 hours",
        "urgent",
        "expires today",
        "last chance",
        "verify now",
        "abhi verify karo",
        "turant",
        "jaldi karein"
      ],
      authority: [
        "bank",
        "government",
        "official",
        "support team",
        "security department",
        "admin",
        "income tax",
        "police"
      ]
    };

    // 🔹 Keyword + repetition detection
    for (const [type, keywords] of Object.entries(RULES)) {
      for (const k of keywords) {
        if (text.includes(k)) {
          score += (type === "fear" ? 3 : 2);
          reasons.push(`${type}: "${k}"`);

          // repetition = extra pressure
          const count = text.split(k).length - 1;
          if (count > 1) {
            score += 1;
            reasons.push(`repeated pressure: "${k}"`);
          }
        }
      }
    }

    // 🔹 False-positive reduction (blogs, news, guides)
    const SAFE_CONTEXT = [
      "news",
      "blog",
      "article",
      "awareness",
      "how to",
      "guide",
      "example"
    ];

    for (const safeWord of SAFE_CONTEXT) {
      if (text.includes(safeWord)) {
        score -= 2;
      }
    }

    if (score <= 1) return null;

    // 🔹 Normalize risk level
    const level =
      score >= 6 ? "high" :
      score >= 3 ? "medium" :
      "low";

    return {
      layer: "psychological",
      score,
      level,
      reasons,
      explain:
        "Language uses fear, urgency, or authority to pressure the user"
    };
  }

  // 🔹 Run detector
  const pageText = document.body.innerText;
  const result = detectPsychologicalAttack(pageText);

  if (result && result.level !== "low") {
  alert(
    "⚠️ Possible Scam Detected\n\n" +
    result.reasons.join("\n") +
    "\n\nThis page may be using fear or urgency tactics."
  );
}

})();













(() => {
  console.log("🔐 Step 3: Password & Domain Context Detector Active");

  function detectPasswordContext() {
    const passwordFields = Array.from(
      document.querySelectorAll('input[type="password"]')
    ).filter(el => el.offsetParent !== null); // visible only

    if (passwordFields.length === 0) return null;

    const domain = window.location.hostname;
    let risk = "low";
    const reasons = [];

    // 🔹 Domain checks
    const suspiciousTLDs = [".xyz", ".top", ".tk", ".zip", ".review"];
    if (suspiciousTLDs.some(tld => domain.endsWith(tld))) {
      risk = "medium";
      reasons.push("Suspicious top-level domain");
    }

    // IP-based domain
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) {
      risk = "high";
      reasons.push("IP-based domain used for login");
    }

    // Very long domain
    if (domain.length > 35) {
      risk = "medium";
      reasons.push("Unusually long domain name");
    }

    // Too many subdomains
    const subdomainCount = domain.split(".").length - 2;
    if (subdomainCount >= 3) {
      risk = "medium";
      reasons.push("Excessive subdomains (possible spoofing)");
    }

    return {
      layer: "context",
      passwordFields: passwordFields.length,
      domain,
      risk,
      reasons
    };
  }

  const contextResult = detectPasswordContext();

  if (contextResult && contextResult.risk !== "low") {

  const message =
    "🔐 PASSWORD SAFETY WARNING\n\n" +
    "A password field was detected on this website.\n\n" +
    "Domain: " + contextResult.domain + "\n" +
    "Risk level: " + contextResult.risk.toUpperCase() + "\n\n" +
    "Reasons:\n• " + contextResult.reasons.join("\n• ") +
    "\n\nDo you want to continue?";

  const ok = confirm(message);

  if (!ok) {
    // user ne mana kiya → kuch mat karo
    console.log("❌ User cancelled due to password risk");
  }
}

})();
















(() => {
  console.log("🕶️ Step 4: Dark Pattern Detector Active");

  function detectDarkPatterns() {
    const patterns = [];
    let risk = "low";

    // 🔹 1. Fullscreen overlay detection
    const overlays = Array.from(document.querySelectorAll("*")).filter(el => {
      const style = window.getComputedStyle(el);
      return (
        style.position === "fixed" &&
        parseInt(style.zIndex) >= 999 &&
        (style.width === "100vw" || style.width === window.innerWidth + "px") &&
        (style.height === "100vh" || style.height === window.innerHeight + "px")
      );
    });

    if (overlays.length > 0) {
      patterns.push("fullscreen_overlay");
      risk = "medium";
    }

    // 🔹 2. Scroll lock detection
    const bodyStyle = window.getComputedStyle(document.body);
    if (bodyStyle.overflow === "hidden") {
      patterns.push("scroll_locked");
      risk = "medium";
    }

    // 🔹 3. Missing / disabled close button
    if (overlays.length > 0) {
      const hasCloseButton = overlays.some(overlay =>
        overlay.querySelector('button, [role="button"], .close, .cancel')
      );

      if (!hasCloseButton) {
        patterns.push("no_clear_exit");
        risk = "high";
      }
    }

    // 🔹 4. Fake countdown timer detection
    const timerText = document.body.innerText.toLowerCase();
    const timerPatterns = [
      "expires in",
      "time left",
      "minutes remaining",
      "seconds remaining",
      "offer ends"
    ];

    if (timerPatterns.some(t => timerText.includes(t))) {
      patterns.push("countdown_pressure");
      risk = risk === "high" ? "high" : "medium";
    }

    if (patterns.length === 0) return null;

    return {
      layer: "dark_pattern",
      patterns,
      risk
    };
  }

  const darkResult = detectDarkPatterns();
  if (darkResult && darkResult.risk !== "low") {

  const message =
    "🕶️ DARK PATTERN WARNING\n\n" +
    "This website may be using manipulative design tricks.\n\n" +
    "Risk level: " + darkResult.risk.toUpperCase() + "\n\n" +
    "Detected patterns:\n• " + darkResult.patterns.join("\n• ") +
    "\n\nDo you want to continue?";

  const ok = confirm(message);

  if (!ok) {
    console.log("❌ User cancelled due to dark pattern risk");
  }
}
})();
