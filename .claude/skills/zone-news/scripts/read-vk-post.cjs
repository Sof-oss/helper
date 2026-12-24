/* global console, document, process */
/* Текст, полные ссылки (промокод!) и крупные картинки поста ВК без входа в аккаунт. Из корня репозитория:
   node .claude/skills/zone-news/scripts/read-vk-post.cjs https://vk.ru/wall-239092289_312 */
const { openBrowser } = require(process.cwd() + "/build-chrome.js");
(async () => {
  const { browser, why } = await openBrowser();
  if (!browser) throw new Error(why);
  const p = await browser.newPage({ locale: "ru-RU" });
  await p.goto(process.argv[2], { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
  console.log(await p.evaluate(() => document.body.innerText));
  const links = await p.evaluate(() =>
    [...document.querySelectorAll("a[href]")]
      .map(a => decodeURIComponent(a.href))
      .filter(h => /promo=|away\.php|app\d/.test(h))
  );
  console.log([...new Set(links)].join("\n")); // полные ссылки: в тексте промокод обрезан «promo=AG...»
  const imgs = await p.evaluate(() =>
    [...document.images].filter(i => i.naturalWidth >= 300 && /vkuserphoto|userapi/.test(i.src)).map(i => i.src)
  );
  for (const u of new Set(imgs)) {
    const as = (/[?&]as=([^&]+)/.exec(u) || [])[1]; // самый крупный размер из as=
    console.log(as ? u.replace(/([?&]cs=)[^&]+/, "$1" + as.split(",").pop().replace(/x\d+$/, "x0")) : u);
  }
  await browser.close();
})();
