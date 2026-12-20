# Putting AI mode online (about 10 minutes)

The GitHub Pages link runs the offline engine only, because AI mode needs the server route
`/api/analyze`. This puts the full app, AI included, on a free Vercel link. You do every step
yourself: it needs your own Vercel account and your own Gemini key, and the key never leaves
Vercel's settings.

## 1. Get a Gemini API key (free tier)
1. Open <https://aistudio.google.com/apikey> and sign in with your Google account.
2. **Create API key** → copy it. Do not paste it into chat, code, issues or commits.

## 2. Deploy on Vercel
1. Open <https://vercel.com/new> and sign in with GitHub.
2. Import the repository `Dhakshin16/briefready`. Vercel detects Next.js; keep the defaults.
3. Before pressing **Deploy**, open **Environment Variables** and add:
   | Name | Value |
   |---|---|
   | `GEMINI_API_KEY` | the key from step 1 |
   Leave `GEMINI_TIER` unset: `max` routes to a paid model.
4. **Deploy**. When it finishes, open the `….vercel.app` link.

## 3. Check it
- The header shows **AI + code verification** instead of “Offline rule engine”.
- Load the *Bakery (WhatsApp)* sample with **Use AI extraction** on and press **Review request**.
  The review's mode label reads “AI (model name) + code check”; any AI claim whose quote is not in the
  request appears under *Assumption firewall*.
- Open **Show exactly what the AI receives**: phone numbers and names are placeholders.

## 4. Put it in the submission
Add the Vercel link next to the GitHub Pages link (“AI mode: …”). Keep the Pages link as the
main one: it works without any key or quota.

## Limits and safety
- The server allows 30 AI requests per hour per IP address and caches identical requests for an hour.
- If the free quota runs out, the app falls back to the next model, then to the offline engine,
  and says so on screen.
- To turn AI off, delete the variable in Vercel → Settings → Environment Variables and redeploy.
