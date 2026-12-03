# BuildMate AI — Firebase setup

This project uses Firebase Authentication (email/password) and Cloud Firestore. The Firebase browser SDK is loaded as ES modules from Google's CDN; Express and the OpenRouter routes remain unchanged.

## 1. Create a Firebase project and web app

1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Create a project (or choose an existing project).
3. In Project Overview, add a **Web app**.
4. Copy the web app configuration object shown by Firebase.

## 2. Add the web configuration

Copy the example file, then put your project's six public config values in the local copy:

```bash
cp public/firebase-config.example.js public/firebase-config.js
```

Edit `public/firebase-config.js` and paste the six values from the Firebase Web App config. The real file is ignored by Git; commit only `firebase-config.example.js`.

- `apiKey`
- `authDomain`
- `projectId`
- `storageBucket`
- `messagingSenderId`
- `appId`

These are web-app identifiers, not service-account credentials. Do **not** put a service-account JSON file, private key, or Admin SDK credentials in the `public` folder or GitHub.

## 3. Enable email/password Authentication

In Firebase Console:

1. Go to **Authentication**.
2. Open **Sign-in method**.
3. Enable **Email/Password** and save.

The app includes account creation, email/password sign-in, password-reset email, email verification on registration, and sign-out.

## 4. Create Cloud Firestore

1. Open **Firestore Database** in Firebase Console.
2. Create the database.
3. Open the **Rules** tab.
4. Replace the starter rules with the contents of the repository's `firestore.rules`.
5. Publish the rules.

The rules allow a signed-in user to access only documents under their own `users/{uid}/conversations` path. Other paths are denied.

## 5. Add authorized domains

In Authentication settings, make sure the host you use is listed under **Authorized domains**. For local development, use `localhost`. Add your actual deployed domain when you publish the app.

## 6. Run BuildMate

From the project folder:

```bash
npm install
npm start
```

Open `http://localhost:3000`. If the Firebase config is still blank, BuildMate remains in guest mode and stores chats locally with LocalForage. Once the config is filled and the Firebase services/rules are enabled, the profile menu can create/sign into accounts and chat history will sync to Firestore.

## Data layout

```
users
  └── {uid}
      └── conversations
          └── {conversationId}
              ├── title
              ├── messages
              ├── createdAt
              └── updatedAt
```

Guest conversations are kept in the existing LocalForage store. When a guest signs in, local guest conversations are merged with the account's local cache and cloud conversations, then uploaded to that account. Signed-in conversations are cached locally under that user's UID and synced to Firestore. Signing out returns to the separate guest-local chat list.

## Important

- Never share your account password with anyone.
- Do not download or commit a Firebase service-account private key for this browser integration.
- Firestore Security Rules are essential; Firebase web config alone does not protect user data.
- This first integration stores each conversation as one Firestore document with its message list. Firestore documents have a 1 MiB size limit; exceptionally long conversations may remain available in that device's LocalForage cache but fail to sync. A future scale-up can move individual messages into a subcollection.
