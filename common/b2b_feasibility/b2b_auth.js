/**
 * RealRankus B2B 이메일 + 접속코드 인증 게이트 (b2b_auth.js)
 * - 테넌트별 접속코드(SHA-256 해시) 검증 + 업무용 이메일 기록 + 세션 유지
 */
(function (root) {
  "use strict";

  // Pure JS SHA-256 fallback (file:// 및 비-HTTPS 환경에서도 동일하게 동작)
  function sha256Fallback(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = "length";
    var i, j, result = "";
    var words = [];
    var asciiBitLength = ascii[lengthProperty] * 8;
    var hash = sha256Fallback.h = sha256Fallback.h || [];
    var k = sha256Fallback.k = sha256Fallback.k || [];
    var primeCounter = k[lengthProperty];
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += "\x80";
    while (ascii[lengthProperty] % 64 - 56) ascii += "\x00";
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return "";
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words[lengthProperty]] = ((asciiBitLength / maxWord) | 0);
    words[words[lengthProperty]] = (asciiBitLength);
    for (j = 0; j < words[lengthProperty];) {
      var w = words.slice(j, j += 16);
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : "") + b.toString(16);
      }
    }
    return result;
  }

  function hashText(str) {
    var normalized = String(str || "").trim();
    if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
      try {
        var buf = new TextEncoder().encode(normalized);
        return crypto.subtle.digest("SHA-256", buf).then(function (digest) {
          return Array.from(new Uint8Array(digest)).map(function (b) {
            return b.toString(16).padStart(2, "0");
          }).join("");
        }).catch(function () {
          return sha256Fallback(normalized);
        });
      } catch (e) {
        return Promise.resolve(sha256Fallback(normalized));
      }
    }
    return Promise.resolve(sha256Fallback(normalized));
  }

  var SESSION_DAYS = 7;

  var B2BAuth = {
    currentUser: null,

    getStorageKey: function (brand) {
      return "rr_b2b_auth_" + (brand && brand.tenantId ? brand.tenantId : "default");
    },

    getSession: function (brand) {
      try {
        var raw = localStorage.getItem(this.getStorageKey(brand));
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        if (!parsed || !parsed.email || !parsed.expiresAt) return null;
        if (Date.now() > parsed.expiresAt) {
          localStorage.removeItem(this.getStorageKey(brand));
          return null;
        }
        return parsed;
      } catch (e) {
        return null;
      }
    },

    saveSession: function (brand, email) {
      var session = {
        email: email,
        tenantId: brand.tenantId,
        loginAt: new Date().toISOString(),
        expiresAt: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
      };
      this.currentUser = session;
      try {
        localStorage.setItem(this.getStorageKey(brand), JSON.stringify(session));
      } catch (e) {}
      return session;
    },

    logout: function (brand) {
      this.currentUser = null;
      try {
        localStorage.removeItem(this.getStorageKey(brand));
      } catch (e) {}
      window.location.reload();
    },

    isValidEmail: function (email) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
    },

    verifyCode: function (brand, codeInput) {
      var clean = String(codeInput || "").trim();
      if (!clean) return Promise.resolve(false);
      var hashes = Array.isArray(brand.accessCodeHashes) ? brand.accessCodeHashes : [];
      var plains = Array.isArray(brand.accessCodesPlain) ? brand.accessCodesPlain : [];
      if (plains.indexOf(clean) !== -1) return Promise.resolve(true);

      return hashText(clean).then(function (h) {
        return hashes.indexOf(h) !== -1;
      });
    },

    logAccess: function (brand, email) {
      try {
        if (typeof firebase !== "undefined" && firebase.apps && firebase.apps.length && firebase.firestore) {
          firebase.firestore().collection("b2b_access_logs").add({
            tenantId: brand.tenantId,
            email: email,
            timestamp: new Date().toISOString(),
            userAgent: navigator.userAgent.slice(0, 180)
          }).catch(function () {});
        }
      } catch (e) {}
    },

    ensureAuthenticated: function (brand, onSuccess) {
      var self = this;
      var existing = this.getSession(brand);
      if (existing) {
        this.currentUser = existing;
        this.renderUserBadge(brand, existing);
        if (root.B2BTelemetry) root.B2BTelemetry.startSession(brand, existing.email, true);
        if (typeof onSuccess === "function") onSuccess(existing);
        return;
      }

      var overlay = document.getElementById("b2bAuthGate");
      if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "b2bAuthGate";
        overlay.className = "b2b-auth-overlay";
        document.body.appendChild(overlay);
      }

      var logoHtml = brand.logoHtml || ("<div class='b2b-auth-brand-text'>" + brand.companyName + "</div>");
      var domainHint = (brand.allowedDomains && brand.allowedDomains.length)
        ? ("허용 도메인: " + brand.allowedDomains.join(", "))
        : "업무용 이메일 주소와 발급받은 접속코드를 입력해 주세요.";

      overlay.innerHTML =
        "<div class='b2b-auth-card'>" +
          "<div class='b2b-auth-header'>" +
            logoHtml +
            "<div class='b2b-auth-sub'>" + brand.serviceTitle + " / 전용 인증</div>" +
          "</div>" +
          "<form id='b2bAuthForm' class='b2b-auth-form' autocomplete='on'>" +
            "<div class='b2b-auth-field'>" +
              "<label for='b2bAuthEmail'>업무용 이메일</label>" +
              "<input type='email' id='b2bAuthEmail' placeholder='name@company.com' required autofocus />" +
            "</div>" +
            "<div class='b2b-auth-field'>" +
              "<label for='b2bAuthCode'>접속 코드</label>" +
              "<div class='b2b-auth-code-wrap'>" +
                "<input type='password' id='b2bAuthCode' placeholder='발급받은 접속코드 입력' required />" +
                "<button type='button' id='b2bAuthCodeToggle' class='b2b-auth-eye-btn' aria-label='접속 코드 보기' title='접속 코드 보기'><i class='fa-regular fa-eye'></i></button>" +
              "</div>" +
            "</div>" +
            "<div id='b2bAuthError' class='b2b-auth-error'></div>" +
            "<button type='submit' class='b2b-auth-submit'>인증하기</button>" +
          "</form>" +
          "<div class='b2b-auth-footer'>" +
            "<div>" + domainHint + "</div>" +
            "<div class='b2b-auth-powered'>Powered by <strong>REALRANKUS</strong> / 무단 배포 및 화면 캡처 금지</div>" +
          "</div>" +
        "</div>";

      overlay.style.display = "flex";
      document.body.classList.add("b2b-locked");

      var form = document.getElementById("b2bAuthForm");
      var errEl = document.getElementById("b2bAuthError");
      var codeInput = document.getElementById("b2bAuthCode");
      var codeToggle = document.getElementById("b2bAuthCodeToggle");
      if (codeToggle && codeInput) {
        codeToggle.onclick = function () {
          var isHidden = codeInput.type === "password";
          codeInput.type = isHidden ? "text" : "password";
          codeToggle.innerHTML = isHidden ? "<i class='fa-regular fa-eye-slash'></i>" : "<i class='fa-regular fa-eye'></i>";
          codeToggle.setAttribute("aria-label", isHidden ? "접속 코드 숨기기" : "접속 코드 보기");
          codeToggle.setAttribute("title", isHidden ? "접속 코드 숨기기" : "접속 코드 보기");
          codeInput.focus();
        };
      }

      form.onsubmit = function (e) {
        e.preventDefault();
        errEl.textContent = "";
        var email = (document.getElementById("b2bAuthEmail").value || "").trim().toLowerCase();
        var code = (document.getElementById("b2bAuthCode").value || "").trim();

        if (!self.isValidEmail(email)) {
          errEl.textContent = "올바른 이메일 형식을 입력해 주세요.";
          return;
        }
        if (brand.allowedDomains && brand.allowedDomains.length) {
          var domain = email.split("@")[1] || "";
          if (brand.allowedDomains.indexOf(domain) === -1) {
            errEl.textContent = "허용된 사내 이메일 도메인(" + brand.allowedDomains.join(", ") + ")만 접속 가능합니다.";
            return;
          }
        }

        self.verifyCode(brand, code).then(function (ok) {
          if (!ok) {
            errEl.textContent = "접속 코드가 일치하지 않습니다. 담당자에게 코드를 확인해 주세요.";
            return;
          }
          var session = self.saveSession(brand, email);
          self.logAccess(brand, email);
          if (root.B2BTelemetry) root.B2BTelemetry.startSession(brand, email, false);
          overlay.style.display = "none";
          document.body.classList.remove("b2b-locked");
          self.renderUserBadge(brand, session);
          if (typeof onSuccess === "function") onSuccess(session);
        });
      };
    },

    renderUserBadge: function (brand, session) {
      var slot = document.getElementById("b2bUserBadge");
      if (!slot || !session) return;
      var shortEmail = session.email.length > 22 ? session.email.slice(0, 19) + "..." : session.email;
      slot.innerHTML =
        "<span class='b2b-user-email' title='" + session.email + "'><i class='fa-solid fa-user-shield'></i> " + shortEmail + "</span>" +
        "<button type='button' class='b2b-logout-btn' title='로그아웃'><i class='fa-solid fa-right-from-bracket'></i></button>";
      var btn = slot.querySelector(".b2b-logout-btn");
      if (btn) {
        btn.onclick = function () { B2BAuth.logout(brand); };
      }
    },

    hashText: hashText
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = B2BAuth;
  } else {
    root.B2BAuth = B2BAuth;
  }
})(typeof window !== "undefined" ? window : globalThis);
