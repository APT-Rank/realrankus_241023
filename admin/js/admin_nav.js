/*
 * [RealRankus Admin 공용 상단 네비게이션 모듈]
 * - 2026-12-22: 모든 어드민 페이지(dashboard, growth, push, member, comment)의
 *   상단 메뉴 링크를 단일 소스에서 렌더링해 메뉴 추가/수정 시 전 페이지에 일괄 반영합니다.
 */
(function () {
  "use strict";

  var ADMIN_NAV_ITEMS = [
    { file: "dashboard.html", icon: "fa-chart-line", label: "모니터링 대시보드" },
    { file: "growth_admin.html", icon: "fa-mobile-screen-button", label: "앱 유입 분석" },
    { file: "push_admin.html", icon: "fa-bell", label: "푸시 발송" },
    { file: "automation_admin.html", icon: "fa-gears", label: "자동화 실행" },
    { file: "b2b_admin.html", icon: "fa-building", label: "B2B 현황" },
    { file: "blog_admin.html", icon: "fa-newspaper", label: "블로그 현황" },
    { file: "member_admin.html", icon: "fa-users-gear", label: "회원 관리" },
    { file: "comment_admin.html", icon: "fa-comments", label: "댓글 관리" }
  ];

  function detectCurrentFile() {
    var path = (window.location && window.location.pathname) ? window.location.pathname : "";
    var name = path.split("/").pop() || "dashboard.html";
    return name.toLowerCase();
  }

  function renderSharedAdminNav() {
    var nav = document.getElementById("adminNavLinks");
    if (!nav) return;

    // 기존 링크(a.nav-pill)만 제거하고 페이지별 액션 버튼(button.nav-pill)은 그대로 유지
    var actionButtons = Array.prototype.slice.call(nav.querySelectorAll("button.nav-pill"));
    var currentFile = detectCurrentFile();

    var frag = document.createDocumentFragment();
    ADMIN_NAV_ITEMS.forEach(function (item) {
      var a = document.createElement("a");
      a.href = "./" + item.file;
      a.className = "nav-pill" + (currentFile === item.file.toLowerCase() ? " active" : "");
      a.innerHTML = '<i class="fa-solid ' + item.icon + '"></i> ' + item.label;
      frag.appendChild(a);
    });
    actionButtons.forEach(function (btn) {
      frag.appendChild(btn);
    });

    nav.innerHTML = "";
    nav.appendChild(frag);
  }

  function syncLayoutVarsIfNeeded() {
    var topbar = document.querySelector(".topbar");
    if (topbar) {
      var th = Math.ceil(topbar.getBoundingClientRect().height || topbar.offsetHeight || 54);
      document.documentElement.style.setProperty("--topbar-height", th + "px");
    }
    var sidebar = document.querySelector(".dashboard-sidebar");
    if (sidebar && window.innerWidth <= 1024) {
      var sh = Math.ceil(sidebar.getBoundingClientRect().height || sidebar.offsetHeight || 48);
      document.documentElement.style.setProperty("--mobile-sidebar-height", sh + "px");
    } else if (!sidebar && window.innerWidth <= 1024) {
      document.documentElement.style.setProperty("--mobile-sidebar-height", "0px");
    }
  }

  function bindFallbackHamburger() {
    var btn = document.getElementById("btnMobileNavMenu");
    var nav = document.getElementById("adminNavLinks");
    if (!btn || !nav || btn.dataset.adminNavBound === "1") return;
    // 페이지 자체 JS가 이미 바인딩하지 않는 페이지(push_admin 등)에서만 공용 바인딩 적용
    if (btn.dataset.sharedHamburger !== "1") return;
    btn.dataset.adminNavBound = "1";

    var setOpen = function (open) {
      nav.classList.toggle("is-menu-open", !!open);
      btn.classList.toggle("is-open", !!open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      var icon = btn.querySelector("i");
      if (icon) icon.className = open ? "fa-solid fa-xmark" : "fa-solid fa-bars";
    };

    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      setOpen(!nav.classList.contains("is-menu-open"));
    });
    nav.addEventListener("click", function (ev) {
      if (ev.target.closest(".nav-pill")) setOpen(false);
    });
    document.addEventListener("click", function (ev) {
      if (!nav.classList.contains("is-menu-open")) return;
      if (!nav.contains(ev.target) && !btn.contains(ev.target)) setOpen(false);
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") setOpen(false);
    });
  }

  function initSharedAdminNav() {
    renderSharedAdminNav();
    bindFallbackHamburger();
    syncLayoutVarsIfNeeded();
    window.addEventListener("resize", syncLayoutVarsIfNeeded);
  }

  window.RRAdminNav = {
    render: renderSharedAdminNav,
    syncLayoutVars: syncLayoutVarsIfNeeded
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSharedAdminNav);
  } else {
    initSharedAdminNav();
  }
})();
