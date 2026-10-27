// Notify IndexNow (Bing, Yandex, Seznam, Naver) about the URLs in sitemap.xml.
// Run after a deploy is live: node scripts/indexnow.mjs
import { readFileSync } from 'fs'

const HOST = 'm-advokatur.li'
const KEY = '03c0eb74fd51c04907f83c94ffe87a36'

const sitemap = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8')
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
})
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urlList.length} URLs`)
