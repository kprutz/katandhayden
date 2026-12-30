// Receives the RSVP form and passes it to your Google Sheet.
// Needs two Vercel environment variables: RSVP_SCRIPT_URL and RSVP_SECRET.
export async function POST(request) {
  const { RSVP_SCRIPT_URL, RSVP_SECRET } = process.env;
  if (!RSVP_SCRIPT_URL || !RSVP_SECRET) return Response.json({ ok: false }, { status: 500 });

  const body = await request.json().catch(() => null);
  const text = (v, max) => String(v ?? '').trim().slice(0, max);
  const name = text(body?.name, 100);
  const attending = text(body?.attending, 3);
  if (!name || !['yes', 'no'].includes(attending)) return Response.json({ ok: false }, { status: 400 });

  const res = await fetch(RSVP_SCRIPT_URL, {
    method: 'POST',
    body: JSON.stringify({
      secret: RSVP_SECRET,
      name,
      attending,
      party: attending === 'yes' ? Math.min(Math.max(parseInt(body.party, 10) || 1, 1), 10) : 0,
      guests: text(body.guests, 300),
      diet: text(body.diet, 300),
      note: text(body.note, 1000)
    })
  });
  const reply = await res.text();
  let saved = false;
  try { saved = JSON.parse(reply).ok === true; } catch (e) {}
  // Shows up in Vercel's logs, to explain a failed save
  if (!saved) console.error('RSVP not saved. Google replied', res.status, reply.replace(/\s+/g, ' ').slice(0, 600));
  return Response.json({ ok: saved }, { status: saved ? 200 : 502 });
}
