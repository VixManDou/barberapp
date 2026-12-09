// Diagnóstico de la app publicada con Chrome sin interfaz.
import puppeteer from 'puppeteer-core';
const URL = process.env.SITE_URL;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('[consola]', m.type(), m.text()));
page.on('pageerror', (e) => console.log('[error de página]', e.message));
page.on('requestfailed', (r) => console.log('[solicitud fallida]', r.url(), r.failure()?.errorText));
page.on('response', (r) => { if (r.url().includes('supabase')) console.log('[supabase]', r.status(), r.request().method(), r.url().split('?')[0]); });
page.on('dialog', async (d) => { console.log('[diálogo]', JSON.stringify(d.message())); await d.dismiss(); });
await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 });
await new Promise((r) => setTimeout(r, 3000));
console.log('[url final]', page.url());
console.log('[texto]', (await page.evaluate(() => document.body.innerText)).slice(0, 400).replace(/\n/g, ' | '));
const inputs = await page.$$('input');
console.log('[inputs]', inputs.length);
if (inputs.length >= 2) {
  await inputs[0].type('diagnostico.barberapp@example.com');
  await inputs[1].type('contrasena-incorrecta');
  const [btn] = await page.$$('xpath/.//div[text()="Entrar"]');
  if (btn) await btn.click(); else console.log('[sin botón Entrar]');
  await new Promise((r) => setTimeout(r, 6000));
  console.log('[url tras login]', page.url());
}
await browser.close();
