// Рендерит PNG-иконки из public/icon.svg. Запуск: node scripts/make-icons.cjs
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const pub = path.join(__dirname, '..', 'public')
const svg = fs.readFileSync(path.join(pub, 'icon.svg'), 'utf8')

async function render(page, size, file, maskable) {
  // У maskable-иконки фон на весь квадрат, а рисунок ужат в безопасную зону.
  const inner = maskable
    ? `<div style="width:100%;height:100%;background:#14161a;display:grid;place-items:center"><div style="width:74%;height:74%">${svg}</div></div>`
    : svg
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0;width:${size}px;height:${size}px;background:transparent">${inner}</body>`)
  await page.screenshot({ path: path.join(pub, file), omitBackground: true })
}

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  await render(page, 64, 'icon-64.png', false)
  await render(page, 192, 'icon-192.png', false)
  await render(page, 512, 'icon-512.png', false)
  await render(page, 512, 'icon-maskable-512.png', true)
  await browser.close()
})()
