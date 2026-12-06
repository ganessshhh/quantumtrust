# Pyss — Razorpay Payment Setup (UPI, Google Pay, Cards, Net Banking)

Pyss uses **Razorpay Orders + Checkout** (`INR`) so Indian and global customers can pay via **UPI (Google Pay, PhonePe, Paytm, QR)**, **Credit/Debit Cards (Visa, Mastercard, RuPay, Amex)**, **Net Banking**, and **Wallets**, with automatic instant plan activation.

## 1. Get Your Razorpay API Keys
1. Sign in to the **Razorpay Dashboard**: https://dashboard.razorpay.com
2. Start in **Test Mode** (or switch to **Live Mode** once KYC is approved).
3. Go to **Account & Settings → API Keys → Generate Key**:
   - Copy **Key ID** (`rzp_test_...` or `rzp_live_...`)
   - Copy **Key Secret**

## 2. Create Your Webhook (So Closed-Tab UPI Payments Still Upgrade Automatically)
1. In **Razorpay Dashboard → Account & Settings → Webhooks → + Add New Webhook**:
   - **Webhook URL:** `https://www.pyss.site/api/webhooks/razorpay`
   - **Secret:** generate any random 32+ character string (e.g., `pyss_whsec_...`)
   - **Active Events:** check **`payment.captured`**, **`order.paid`**, and **`refund.processed`** *(so full refunds issued in Razorpay automatically downgrade the workspace back to Free)*
2. Click **Create Webhook**.

## 3. Add 3 Environment Variables in Vercel
In **Vercel → Settings → Environment Variables** (All Environments):
- `RAZORPAY_KEY_ID` = `rzp_test_...` *(or `rzp_live_...`)*
- `RAZORPAY_KEY_SECRET` = *(your Razorpay Key Secret)*
- `RAZORPAY_WEBHOOK_SECRET` = *(your Webhook Secret from Step 2)*

*(Optional price overrides in paise: `RAZORPAY_PRO_AMOUNT_PAISE=829900`, `RAZORPAY_ENTERPRISE_AMOUNT_PAISE=2929900`, `RAZORPAY_SPRINT_AMOUNT_PAISE=8199900`.)*

## 4. Test Instant Checkout
1. Redeploy once in Vercel after adding the 3 env vars.
2. Open https://www.pyss.site/dashboard → click **Upgrade to Pro** → **Pay with UPI / Card / Net Banking**.
3. In Test Mode, use Razorpay's test UPI ID `success@razorpay` — your workspace upgrades to **Pro** instantly!
