# Google OAuth setup for the Student Management Portal

Follow this guide to create a Google OAuth web client and save its credentials in `backend/.env`. You need a Google account, permission to create a Cloud project, and a local copy of the portal.

## 1. Create a Google Cloud project

1. Sign in to the [Google Cloud Console](https://console.cloud.google.com/).
2. Open the project selector in the top bar and click **New Project**. You can also open **Manage resources** and click **Create project**.
3. Enter a name such as `Student Portal Dev`. Keep the generated project ID. For a personal account, choose **No organization** if available.
4. Click **Create**. When creation finishes, select the project and check its name in the top bar before continuing.

## 2. Configure the OAuth consent screen

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview) and click **Get started**. If setup is already complete, review the settings under **Branding** and **Audience**.
2. Under **App information**, enter `Student Management Portal` as the app name and select your account as the support email.
3. Choose **External** for the audience. Enter an email you monitor under **Contact information**.
4. Review the policy, accept the terms if you agree, and click **Create**.
5. Open **Audience** and leave the publishing status set to **Testing**.
6. Under **Test users**, click **Add users**, enter the Google account email you will use for testing, and click **Save**. Check that your account appears in the list.

In **Testing** mode, only listed test users can normally sign in. [Google makes an exception for basic identity scopes](https://support.google.com/cloud/answer/15549945?hl=en). When the portal requests only the three scopes below, Google can allow an unlisted account to sign in. Add yourself for the development walkthrough anyway.

## 3. Select the identity scopes

Open **Data Access** and click **Add or remove scopes**. Select the following entries, click **Update**, then **Save** if prompted.

| Scope | Console entry | Purpose |
| --- | --- | --- |
| `openid` | `openid` | Identify the Google account signing in. |
| `email` | `https://www.googleapis.com/auth/userinfo.email` | Read the email address and its verification status. |
| `profile` | `https://www.googleapis.com/auth/userinfo.profile` | Read basic profile details such as the display name, when available. |

If an entry is missing, use **Manually add scopes** with the value in the middle column. Check that all three appear under **Data Access**.

## 4. Create the web client

1. Open [Google Auth Platform → Clients](https://console.cloud.google.com/auth/clients) and click **Create client**.
2. Set **Application type** to **Web application**. Name it `Student Portal Local`.
3. Leave **Authorized JavaScript origins** empty for this server-side flow.
4. Under **Authorized redirect URIs**, click **Add URI** and paste this exact value, with no trailing slash.

   ```text
   http://localhost:5173/api/auth/google/callback
   ```

5. Click **Create**. Before closing the dialog, copy the **Client ID** and **Client secret** into the local file described below. [Google shows the full secret only when it is created](https://support.google.com/cloud/answer/15549257). If you download the credentials as JSON, keep that file outside the repository.

Google sends the browser back to the registered redirect URI after sign-in. Port `5173` is the local Vite address. The [Vite proxy](../frontend/vite.config.ts) forwards requests starting with `/api` to the backend on port `4000`. AUTH-04 implements the callback route and the sign-in flow.

## 5. Save the credentials locally

Open `backend/.env` in your editor. If it does not exist, copy `backend/.env.example` to `backend/.env` first. Keep the existing backend settings. Add or update these four entries, using the following placeholders as a guide.

```dotenv
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback
# Comma-separated email domains, without the @ sign
ALLOWED_EMAIL_DOMAINS=example.edu
```

Replace `GOOGLE_CLIENT_ID` with the **Client ID** and `GOOGLE_CLIENT_SECRET` with the **Client secret** from the same web client. Keep `GOOGLE_REDIRECT_URI` identical to the registered URI. For multiple domains, use a value such as `example.edu,other.edu`. AUTH-05 implements domain restrictions.

Keep real credentials in your private `backend/.env` only. Never include real IDs or secrets in Git, examples, tests, screenshots, issues, or pull requests. If a secret is exposed, disable and delete it in **Clients**, create a replacement, and update your local file.

## 6. Check the setup

1. Reopen **Clients → Student Portal Local**. Confirm the type is **Web application** and compare the saved redirect URI with `GOOGLE_REDIRECT_URI` character by character.
2. From the repository root, run `git check-ignore backend/.env`. It should print `backend/.env`. If it prints nothing, check the ignore rules before staging files.
3. With dependencies installed, run `npm run dev` from the repository root. Confirm Vite reports `http://localhost:5173` and open [the health endpoint](http://localhost:5173/api/health). A successful response confirms the proxy reaches the backend.
4. To check startup without OAuth settings, stop the servers, temporarily comment out the four entries in `backend/.env`, and run `npm run dev` again. The backend should still start. Restore the entries and restart.

The health check does not validate Google credentials. End-to-end sign-in can be tested once AUTH-04 is available. Opening the callback URL directly does not start a sign-in session.

## Troubleshooting

- **`redirect_uri_mismatch`** — Compare the registered URI and the one sent by the app. Check the scheme, hostname, port, path, capitalization, and trailing slash. If Vite chose another port, free port `5173` and restart it.
- **Client missing** — Check the selected Cloud project and Google account, then reopen **Clients**.
- **Secret no longer visible** — Open the client, select **Add secret**, save the replacement immediately, and retire the unused secret.
- **Callback returns 404** — Check whether AUTH-04 is present in your checkout. Until that route exists, a 404 is expected.

## Production configuration

The [deployment workflow](../.github/workflows/deploy.yml) writes `backend/.env` from the `API_ENV` repository secret. The maintainer must register the production HTTPS callback under **Authorized redirect URIs** in Google Cloud Console and set the identical value in `GOOGLE_REDIRECT_URI` in `API_ENV`, alongside the matching production credentials and allowed domains. For example, a portal hosted at `portal.example.edu` would use `https://portal.example.edu/api/auth/google/callback`.
