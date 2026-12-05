# QuantumTrust — Auth, OAuth (GitHub & Google) & Resend SMTP Setup

## 1. Enable GitHub OAuth (Zero Confirmation Emails Needed)

GitHub already verifies the user’s email, so signing up with GitHub **never** counts against Supabase’s 2 emails/hour limit.

1. In GitHub: **Settings → Developer settings → OAuth Apps → New OAuth App**
   - **Application name:** `QuantumTrust`
   - **Homepage URL:** `https://quantumtrust.vercel.app`
   - **Authorization callback URL:** `https://wyozftviuykecfhkmhcy.supabase.co/auth/v1/callback`
2. Copy the **Client ID** and generate a **Client Secret**.
3. In **Supabase → Authentication → Providers → GitHub**:
   - Toggle **Enable Sign in with GitHub** ON
   - Paste **Client ID** and **Client Secret**, then click **Save**.

---

## 2. Enable Google OAuth (Zero Confirmation Emails Needed)

Like GitHub, Google OAuth verifies emails automatically — zero Supabase confirmation emails are sent.

1. In **Google Cloud Console → APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - **Application type:** Web application
   - **Authorized JavaScript origins:** `https://quantumtrust.vercel.app`
   - **Authorized redirect URIs:** `https://wyozftviuykecfhkmhcy.supabase.co/auth/v1/callback`
2. Copy the **Client ID** and **Client Secret**.
3. In **Supabase → Authentication → Providers → Google**:
   - Toggle **Enable Sign in with Google** ON
   - Paste **Client ID** and **Client Secret**, then click **Save**.

---

## 3. Replace Supabase’s 2 Emails/Hour Limit with Resend Custom SMTP

For **email + password** signups and password resets, configure Resend as Supabase’s Custom SMTP provider (**3,000 emails/month free**):

> **Important Resend Requirement:** Resend’s sandbox sender (`onboarding@resend.dev`) only delivers to your own Resend account email. To send confirmation emails to *any* user, add & verify a custom domain in **Resend → Domains** first (takes 2 DNS records).

1. In **Supabase → Authentication → Emails → SMTP Settings**, enable **Custom SMTP**:
   - **Sender email:** `noreply@<your-verified-domain>`
   - **Sender name:** `QuantumTrust`
   - **Host:** `smtp.resend.com`
   - **Port number:** `465`
   - **Minimum interval per user:** `60` seconds
   - **Username:** `resend`
   - **Password:** *(your Resend `re_...` API key with Sending access)*
2. Click **Save** and send a test confirmation email.

*(Until you connect a custom domain to Resend, OAuth sign-ins via GitHub/Google work immediately for unlimited users, and you can optionally toggle **Confirm email** OFF in Supabase → Authentication → Providers → Email for frictionless email/password testing.)*
