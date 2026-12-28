# Turn on the forms: Cloudflare + Brevo

The website sends each form to a small Cloudflare Worker. The Worker keeps your Brevo key private and passes the message on.

## 1. Brevo
1. Under senders and domains, add dadcybertips.com and finish the DNS records it gives you. This helps keep your emails out of spam.
2. Make a contact list and note its number.
3. Add three contact attributes, all as text except the last: `TOPICS`, `SOURCE`, `QUIZ_SCORE` (number).
4. Make a double opt-in template with a confirm button that links to `{{ params.DOIurl }}`. Save it, activate it and note its number.
5. Create an API key and keep it somewhere safe. Never put it in GitHub.
6. In Brevo's security settings, check the authorized IPs page. A Worker has no fixed IP address, so turn off blocking of unknown IPs for API keys.

## 2. Cloudflare
You need Node.js installed. In this folder:
1. Edit the list and template numbers in `wrangler.toml`.
2. Run `npx wrangler login`
3. Run `npx wrangler deploy` and copy the address it prints.
4. Run `npx wrangler secret put BREVO_API_KEY` and paste the key when asked.

## 3. Website
In `js/site.js`, paste the Worker address between the quotes on the `FORMS_URL` line, then upload the file.

Testing on another address, such as a github.io test site? Add it to `ALLOWED_ORIGINS` (for example `https://dadcybertips.github.io`) and deploy again. Remove it when you finish.

## 4. Test
Send yourself one signup, one contact message and one adult phishing game result. If something fails, run `npx wrangler tail` and try again to see the reason.

## 5. Finish the move
- Turn off the old scenarios and delete their webhooks. Their addresses are still in your GitHub history.
- Bring over only people who agreed to get emails.
