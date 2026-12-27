# Push notifications setup

How to connect Swippe to Google (Android) and Apple (iPhone) so price-drop alerts can reach phones.

- **Part 1: Firebase (Android).** Do this now.
- **Part 2: Apple (iPhone).** Do this later. It does not depend on Part 1.

You do not need to change any app code. The app and the API already contain it.

## How it works

```
Swippe API  →  Expo push service  →  Google (Firebase)  →  Android phones
                                  →  Apple (APNs)       →  iPhones
```

The API sends every alert to Expo. Expo passes it to Google or Apple, and each of them needs a key that proves the alert comes from us.

## Values you will need

| What | Value |
| --- | --- |
| Android package name | `com.theswippe.app` |
| iOS bundle ID | `com.theswippe.app` |
| Expo project | `@cliqflyer/flip` |

---

# Part 1: Firebase (Android)

You will download two files. They look alike but do different jobs:

| File | Job | Secret? | Where it goes |
| --- | --- | --- | --- |
| `google-services.json` | Tells the app which Firebase project it belongs to | No, but keep it out of git | EAS environment variable |
| Service account key (`…firebase-adminsdk….json`) | Lets Expo send alerts for us | **Yes. Treat it like a password** | EAS credentials |

> **Keep both files outside the project folder**, for example in Downloads. This repository is public, so a key committed here is visible to everyone.

## Step 1: Create the Firebase project

1. Open <https://console.firebase.google.com> and sign in with the company Google account.
2. Click to create a new project.
3. Name it `Swippe`, accept the terms and continue.
4. Google Analytics is optional. Turn it **off**, because push does not need it.
5. Click **Create project** and wait until it is ready.

## Step 2: Add the Android app

1. On the project's home page, click the **Android** icon (or **Add app**, then Android).
2. Android package name: `com.theswippe.app`. Copy it exactly, because it cannot be changed later.
3. App nickname: `Swippe Android` (optional).
4. If it asks for a SHA-1 certificate, leave it empty. Push does not need it.
5. Click **Register app**.
6. Click **Download google-services.json**.
7. Skip the remaining screens about adding the Firebase SDK. Expo does that for us.

Check that the file is named exactly `google-services.json`, not `google-services (1).json`.

## Step 3: Download the service account key

1. In Firebase, open **Settings** (the gear icon), then **Service accounts**.
2. Click **Generate new private key**, then **Generate key**.
3. A second JSON file downloads. Do not share it, email it or paste it into a chat.

## Step 4: Give `google-services.json` to EAS

In a terminal, go to the `mobileapp` folder and check that you are signed in:

```bash
eas whoami
```

If you are not, run `eas login`. Then upload the file (change the path if yours is not in Downloads):

```bash
eas env:set --name GOOGLE_SERVICES_JSON --type file --value ~/Downloads/google-services.json --visibility sensitive --scope project --environment preview --environment production
```

Check that it is there:

```bash
eas env:list --environment preview
```

You should see `GOOGLE_SERVICES_JSON`. `app.config.js` picks it up during the build.

## Step 5: Give the service account key to EAS

1. Run:

   ```bash
   eas credentials -p android
   ```

2. Choose the `production` profile. The key belongs to the app, so preview builds use it too.
3. Choose **Google Service Account**.
4. Choose **Manage your Google Service Account Key for Push Notifications (FCM V1)**.
5. Choose **Set up a Google Service Account Key for Push Notifications (FCM V1)**.
6. Choose **Upload a new service account key** and enter the path to the file from Step 3.

You can also do this on <https://expo.dev>: open the project, then **Project settings → Credentials → Android → `com.theswippe.app` → FCM V1 service account key → Add a service account key**.

After the upload works, move the key to a password manager and delete it from Downloads.

## Step 6: Build a new Android app

Apps that are already installed cannot receive push. They need a new build:

```bash
eas build -p android --profile preview
```

If EAS asks to generate a new Android Keystore, answer **Yes**. The app ID is new, so it needs its own signing key.

When it finishes, open the link on an Android phone and install the APK. It installs next to any older Swippe (`com.cliq.flip`), so uninstall the old one first. Expo Go will not work for this test.

## Step 7: Check that the phone can register

1. Open the new app and **sign in**.
2. Open a product on a flyer, pull its details up and tap **Add to watch list**.
3. Go to your list, open the watch list and tap the **bell** on that product.
4. Tap **Allow** when Android asks about notifications.

**The bell stays on:** the phone is registered, and Steps 1, 2, 4 and 6 are correct.
**"Alerts couldn't be turned on for this phone":** see the problems table below.

This does not test the key from Step 5. Only a real alert arriving on the phone does.

## Step 8: Send a test alert

1. Get the phone's push token. It looks like `ExponentPushToken[…]`. The app does not show it, so a developer has to read it from the `push_devices` table.
2. Open <https://expo.dev/notifications>.
3. Paste the token, write a title and a message, and click **Send a Notification**.
4. Test with the app open, in the background and closed.

The **Price drop alerts** switch in Account stops alerts on that phone only. Bells keep their setting, and turning a bell on switches the phone's alerts on again.

## Android checklist

- [ ] Firebase project created
- [ ] Android app `com.theswippe.app` added
- [ ] `google-services.json` uploaded to EAS (preview and production)
- [ ] Service account key uploaded to EAS
- [ ] New preview build installed on a real phone
- [ ] Bell turns on and stays on
- [ ] Test alert received
- [ ] Service account key deleted from Downloads

## If something goes wrong

| Problem | What to do |
| --- | --- |
| "Alerts couldn't be turned on for this phone" | Check the internet connection. Then check Step 4 and make a **new** build, because builds made before Step 4 do not contain the file. |
| Build says no matching client for package name | The Firebase app has a different package name. Add an Android app with `com.theswippe.app` and repeat Step 4. |
| Bell works, but the test alert never arrives | Repeat Step 5 and make sure the key comes from the **same** Firebase project as `google-services.json`. |
| Error `MismatchSenderId` | The two files come from different Firebase projects. |
| Error `403` or `PERMISSION_DENIED` when turning the bell on | The API key in Google Cloud is restricted. Allow **FCM Registration API** and **Firebase Installations API**. |
| Firebase refuses to create a private key | Your Google organization blocks service account keys. Its administrator must allow them for this project. |
| "App not installed" when opening the APK | An older Swippe with a different signature is on the phone. Uninstall it, then install again. |
| Android never asks for permission | It was denied before. Open the phone's Settings → Apps → Swippe → Notifications and turn it on. |

---

# Part 2: Apple (iPhone), for later

This is shorter, because EAS creates the push key for you.

## What you need first

- A paid **Apple Developer Program** membership: <https://developer.apple.com/programs/enroll/>. The free account cannot create push keys.
- The login of the **Account Holder** or an **Admin** of that membership.
- A real iPhone.

Enrol early, because Apple can take some days to approve it. Enrolling as a company also needs a D-U-N-S number, which is a free business ID.

## Step 1: Register your iPhone

In the `mobileapp` folder, run:

```bash
eas device:create
```

Sign in with the Apple account, choose the website option, then open the link on the iPhone and follow the instructions. Test builds only install on registered iPhones.

## Step 2: Build the app and create the push key

```bash
eas build -p ios --profile preview
```

Answer the questions like this:

| Question | Answer |
| --- | --- |
| Log in to your Apple account? | Yes |
| Create a distribution certificate and provisioning profile? | Yes |
| Which devices? | Choose your iPhone |
| Would you like to set up Push Notifications for your project? | Yes |
| Generate a new Apple Push Notifications service key? | Yes |

The wording can differ a little between EAS versions.

If the push question does not appear, set it up by hand and then build again:

```bash
eas credentials -p ios
```

Choose the `preview` profile, then **Push Notifications: Manage your Apple Push Notifications Key**.

> Apple allows only **2 push keys** per account. If you already have one, reuse it. Never revoke a key that another app uses, because that app's alerts stop working.

## Step 3: Install and test

1. Open the build link on the registered iPhone and install the app.
2. If iOS asks, turn on **Settings → Privacy & Security → Developer Mode** and restart the phone.
3. Repeat Part 1, Steps 7 and 8, on the iPhone.

## Step 4: Copy the Team ID

On <https://developer.apple.com/account>, open **Membership details** and copy the 10-character **Team ID**. Push does not need it, but shared deal links do: it goes on the server as `APPLE_TEAM_ID`, so those links open the app.

## Apple checklist

- [ ] Apple Developer membership active
- [ ] iPhone registered with EAS
- [ ] Push key created or reused
- [ ] New preview build installed on the iPhone
- [ ] Bell turns on and stays on
- [ ] Test alert received
- [ ] Team ID saved for shared deal links

---

# Last step: turn real alerts on

This is already set on the server (checked 2026-12-27). Alerts go out between 9:00 and 20:00 Toronto time, for prices in the shopper's own city, as one notification per phone. To set it up again:

1. Set `PRICE_ALERTS_ENABLED=true` in `/etc/flip/override.env` on the server.
2. Restart the API: `sudo systemctl restart flip-api`.
3. Watch the API logs for `price alerts processed`.

To stop alerts, remove the setting and restart the API.

## Official guides

- Expo push setup: <https://docs.expo.dev/push-notifications/push-notifications-setup/>
- Firebase keys for Expo: <https://docs.expo.dev/push-notifications/fcm-credentials/>
- EAS environment variables: <https://docs.expo.dev/eas/environment-variables/>
- Firebase Android setup: <https://firebase.google.com/docs/android/setup>
