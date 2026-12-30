// Password gate. Runs on Vercel's server before any file is sent.
// Set SITE_PASSWORD in Vercel: Settings > Environment Variables.
import { next } from '@vercel/functions';

export const config = { runtime: 'nodejs' };

const COOKIE = 'wedding_guest';

// The cookie holds a signature made from the password, never the password itself
async function token(password) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode('wedding-guest'));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function page(message, status) {
  return new Response(`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kat &amp; Hayden</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Great+Vibes&display=swap">
<style>
  body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;
    background:radial-gradient(ellipse at 50% 40%, #1d4632, #0f271c 55%, #081710); font:500 1.2rem "Cormorant Garamond", Georgia, serif; color:#2f2a26; }
  form { background:#fbf8f3; text-align:center; padding:48px 32px; width:100%; max-width:380px; border-radius:50% / 22%;
    box-shadow:inset 0 0 0 7px #fbf8f3, inset 0 0 0 8px #d8bd7e, 0 24px 70px rgba(0,0,0,.5); }
  h1 { font:400 3rem "Great Vibes", cursive; color:#6e1e2c; margin:0 0 8px; }
  input, button { font:inherit; padding:10px 18px; border-radius:999px; border:1px solid #1f4d36; width:80%; box-sizing:border-box; margin:6px 0; text-align:center; }
  button { background:#1f4d36; color:#fbf8f3; cursor:pointer; }
  p[role=alert] { color:#6e1e2c; margin:4px 0; }
</style></head><body>
<form method="post" action="/login">
  <h1>Kat &amp; Hayden</h1>
  <label for="pw">Enter the password from your invitation</label>
  <input id="pw" name="password" type="password" required autofocus autocomplete="current-password">
  <button>Come on in</button>
  <p role="alert">${message}</p>
</form></body></html>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

export default async function middleware(request) {
  const password = (process.env.SITE_PASSWORD || '').trim().toLowerCase();
  if (!password) return page('The site password has not been set up yet.', 500);

  const url = new URL(request.url);
  const expected = await token(password);

  if (url.pathname === '/login' && request.method === 'POST') {
    const guess = String((await request.formData()).get('password') || '').trim().toLowerCase();
    if (guess !== password) {
      await new Promise(r => setTimeout(r, 800)); // slows down repeated guessing
      return page('That password didn’t work. Please try again.', 401);
    }
    const headers = new Headers({ location: '/' });
    headers.append('set-cookie', `${COOKIE}=${expected}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`);
    headers.append('set-cookie', 'lumos=1; Path=/; Secure; SameSite=Lax; Max-Age=60'); // tells the page to play the light-up
    return new Response(null, { status: 303, headers });
  }

  const cookies = (request.headers.get('cookie') || '').split(/;\s*/);
  if (cookies.includes(`${COOKIE}=${expected}`)) return next();
  return page('', 401);
}
