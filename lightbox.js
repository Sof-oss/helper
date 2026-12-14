/* Окно просмотра картинки: скриншоты и баннеры в «Новостях Зоны» (news.js) и картинки в гайдах.
   ZoneLightbox.open([{ src, alt }], k) - открыть группу с k-й картинки: стрелки листают, Esc, крестик или
   нажатие мимо картинки закрывают. Стили - lightbox.css. */
(function () {
  if (!document.createElement || !document.addEventListener) return;
  let box = null,
    group = [],
    at = 0;
  const still = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const stopVideo = () => {
    const vid = box && box.querySelector("video");
    if (!vid) return;
    vid.pause();
    if (vid.hasAttribute("src")) {
      vid.removeAttribute("src");
      vid.load();
    }
  };
  const showImage = (img, vid, b) => {
    stopVideo();
    vid.hidden = true;
    img.hidden = false;
    img.src = b.src;
    img.alt = b.alt || "";
  };
  const show = k => {
    at = (k + group.length) % group.length;
    const b = group[at],
      img = box.querySelector("img"),
      vid = box.querySelector("video"),
      cap = box.querySelector(".zn-lb-cap");
    if (b.video && !still()) {
      stopVideo();
      img.hidden = true;
      img.src = b.src;
      img.alt = b.alt || "";
      vid.hidden = false;
      vid.poster = b.src || "";
      vid.setAttribute("aria-label", b.alt || "");
      vid.src = b.video;
      vid.load();
      const p = vid.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      showImage(img, vid, b);
    }
    const num = group.length > 1 ? at + 1 + " / " + group.length : "";
    cap.textContent = b.alt && num ? b.alt + "  ·  " + num : b.alt || num;
    cap.hidden = !cap.textContent;
    box.classList.toggle("zn-lb-single", group.length < 2);
  };
  const make = () => {
    box = document.createElement("dialog");
    box.className = "zn-lightbox";
    box.setAttribute("aria-label", "Просмотр картинки");
    box.innerHTML =
      '<div class="zn-lb-shell"><figure><img alt=""><video class="zn-lb-video" muted loop playsinline disablepictureinpicture preload="none" hidden></video><figcaption class="zn-lb-cap"></figcaption></figure>' +
      '<button type="button" class="zn-lb-btn zn-lb-close" aria-label="Закрыть"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>' +
      '<button type="button" class="zn-lb-btn zn-lb-prev" aria-label="Предыдущая картинка"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button>' +
      '<button type="button" class="zn-lb-btn zn-lb-next" aria-label="Следующая картинка"><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg></button></div>';
    document.body.appendChild(box);
    const vid = box.querySelector("video");
    vid.addEventListener("error", () => {
      const b = group[at];
      if (b && b.src && !vid.hidden) showImage(box.querySelector("img"), vid, b);
    });
    box.addEventListener("close", stopVideo);
    box.addEventListener("click", e => {
      if (e.target.closest(".zn-lb-prev")) show(at - 1);
      else if (e.target.closest(".zn-lb-next")) show(at + 1);
      else if (e.target.closest(".zn-lb-close") || !e.target.closest("img, video")) box.close();
    });
    box.addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") show(at - 1);
      if (e.key === "ArrowRight") show(at + 1);
    });
  };
  const open = (items, k) => {
    group = items.filter(x => x && x.src);
    if (!group.length) return;
    if (!box) make();
    show(Math.max(0, k || 0));
    if (box.open) return;
    if (box.showModal) box.showModal();
    else box.setAttribute("open", "");
  };
  /* у картинки с srcset берём самый крупный вариант */
  const big = img => {
    let best = img.currentSrc || img.src,
      max = 0;
    for (const part of (img.getAttribute("srcset") || "").split(",")) {
      const [url, w] = part.trim().split(/\s+/);
      const n = parseInt(w, 10) || 0;
      if (url && n >= max) {
        best = url;
        max = n;
      }
    }
    return best;
  };
  window.ZoneLightbox = { open, big };

  /* картинки гайдов: на странице гайда и в предпросмотре формы «Отправить гайд» (оба - .guide-body) */
  const GUIDE_IMG = ".guide-body figure img";
  const guideImg = e => (e.target.closest ? e.target.closest(GUIDE_IMG) : null);
  const openGuide = img => {
    const all = [...img.closest(".guide-body").querySelectorAll(GUIDE_IMG)];
    open(
      all.map(i => ({ src: big(i), alt: i.alt })),
      all.indexOf(img)
    );
  };
  document.addEventListener("click", e => {
    const img = guideImg(e);
    if (img) openGuide(img);
  });
  /* с клавиатуры: картинка - кнопка (Tab, затем Enter или пробел) */
  document.addEventListener("keydown", e => {
    const img = (e.key === "Enter" || e.key === " ") && guideImg(e);
    if (!img) return;
    e.preventDefault();
    openGuide(img);
  });
  const enhance = scope => {
    scope.querySelectorAll(GUIDE_IMG).forEach(img => {
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", "Открыть крупно" + (img.alt ? ": " + img.alt : ""));
    });
  };
  enhance(document);
  /* предпросмотр в форме «Отправить гайд» перерисовывается на каждый ввод: наблюдаем только форму, а не весь body */
  const formRoot = document.getElementById("guideForm");
  if (formRoot && typeof MutationObserver === "function")
    new MutationObserver(mrs => {
      mrs.forEach(m => {
        const body = m.target.closest && m.target.closest(".guide-body");
        if (body) enhance(body);
      });
    }).observe(formRoot, { childList: true, subtree: true });
})();
